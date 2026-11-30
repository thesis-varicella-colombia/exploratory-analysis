"""Generate age-specific hospitalization and death series from Sivigila records.

The integrated weekly Parquet has outcome and age marginals but no age-by-outcome
cross-tabulation. This script reconstructs both from the local individual CSVs
and validates them against the integrated totals.
"""

from pathlib import Path

import numpy as np
import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data/sivigila/csv"
DIVIPOLA = ROOT / "data/sivigila/DIVIPOLA-_Códigos_municipios_20261007.csv"
INTEGRATED = ROOT / "data/sivigila_integrado_notification_semanal_municipal.parquet"
POPULATION = ROOT / "data/population_municipal_2007_2025.csv"
OUTPUT = ROOT / "docs/data_processed/analisis_secundarios/secondary_hospital_age_2008_2025.csv"
YEARS = range(2008, 2026)
SOURCE_YEARS = range(2007, 2026)
ALIASES = {"27086": "27493", "94663": "94343", "88000": "88001"}
AGE_GROUPS = {
    "under_1": ("casos_menor_1", "poblacion_menor_1"),
    "1_4": ("casos_1_4", "poblacion_1_4"),
    "5_14": ("casos_5_14", "poblacion_5_14"),
    "15_49": ("casos_15_49", "poblacion_15_49"),
    "50_plus": ("casos_50_mas", "poblacion_50_mas"),
    "unknown": ("casos_edad_desconocida", None),
}
RAW_COLUMNS = ["ANO", "COD_EVE", "COD_DPTO_R", "COD_MUN_R", "AJUSTE",
               "FEC_NOT", "EDAD", "UNI_MED", "PAC_HOS", "CON_FIN"]


def epidemiological_year(dates):
    """Week one starts on the Sunday of the week containing January 4."""
    calendar_year = dates.dt.year
    first = pd.to_datetime(calendar_year.astype(str) + "-01-04")
    first -= pd.to_timedelta((first.dt.weekday + 1) % 7, unit="D")
    following = pd.to_datetime((calendar_year + 1).astype(str) + "-01-04")
    following -= pd.to_timedelta((following.dt.weekday + 1) % 7, unit="D")
    return calendar_year.where(dates.ge(first), calendar_year - 1).where(
        dates.lt(following), calendar_year + 1
    ).astype("int64")


def age_group(age, unit):
    """Match the age-unit conversion of calculate_weekly_sivigila.py."""
    age = pd.to_numeric(age.str.strip(), errors="coerce")
    unit = pd.to_numeric(unit.str.strip(), errors="coerce")
    years = pd.Series(np.nan, index=age.index)
    for code, divisor in [(1, 1), (2, 12), (3, 365.25),
                          (4, 365.25 * 24), (5, 365.25 * 24 * 60)]:
        mask = unit.eq(code)
        years.loc[mask] = age.loc[mask] / divisor
    categories = pd.cut(years, [0, 1, 5, 15, 50, np.inf], right=False,
                        labels=list(AGE_GROUPS)[:-1])
    if (years.notna() & categories.isna()).any():
        raise ValueError("Age outside the nonnegative age groups")
    return categories.astype("object").fillna("unknown")


def read_raw_counts():
    codes = set(pd.read_csv(DIVIPOLA, dtype=str, encoding="utf-8-sig")["Código Municipio"])
    if not set(ALIASES.values()).issubset(codes):
        raise ValueError("Geographic alias targets missing from DIVIPOLA")
    pieces = []
    for source_year in SOURCE_YEARS:
        path = RAW / f"Datos_{source_year}_831.csv"
        for chunk in pd.read_csv(path, dtype=str, keep_default_na=False,
                                 encoding="utf-8-sig", usecols=RAW_COLUMNS,
                                 chunksize=50_000):
            if not chunk.ANO.eq(str(source_year)).all() or not chunk.COD_EVE.eq("831").all():
                raise ValueError(f"Unexpected year or event in {path}")
            code = (chunk.COD_DPTO_R.str.strip().str.zfill(2)
                    + chunk.COD_MUN_R.str.strip().str.zfill(3)).replace(ALIASES)
            included = code.isin(codes) & ~chunk.AJUSTE.str.strip().str.upper().isin(["6", "D"])
            chunk = chunk.loc[included]
            if chunk.empty:
                continue
            date_text = chunk.FEC_NOT.str.extract(r"^(\d{1,2}/\d{1,2}/\d{4})", expand=False)
            notified = pd.to_datetime(date_text, format="%d/%m/%Y", errors="coerce")
            if notified.isna().any():
                raise ValueError(f"Missing notification date in {path}")
            frame = pd.DataFrame({
                "year": epidemiological_year(notified),
                "age_group": age_group(chunk.EDAD, chunk.UNI_MED),
                "cases": 1,
                "hospitalizations": chunk.PAC_HOS.eq("1").astype("int64"),
                "deaths": pd.to_numeric(chunk.CON_FIN.str.strip(), errors="coerce")
                .eq(2).astype("int64"),
            })
            pieces.append(frame.groupby(["year", "age_group"], as_index=False).sum())
    counts = pd.concat(pieces, ignore_index=True).groupby(
        ["year", "age_group"], as_index=False
    )[["cases", "hospitalizations", "deaths"]].sum()
    return counts.loc[counts.year.isin(YEARS)].reset_index(drop=True)


def read_integrated_counts():
    columns = ["ano_epidemiologico", "casos_total", "casos_hospitalizados",
               "casos_fallecidos",
               *(case for case, _ in AGE_GROUPS.values())]
    data = pd.read_parquet(INTEGRATED, columns=columns)
    annual = data.loc[data.ano_epidemiologico.isin(YEARS)].groupby(
        "ano_epidemiologico", as_index=False
    ).sum(numeric_only=True).rename(columns={"ano_epidemiologico": "year"})
    annual[columns[1:]] = annual[columns[1:]].astype("int64")
    return annual


def build_panel(raw, integrated, population):
    expected = set(YEARS)
    if set(raw.year) != expected or set(integrated.year) != expected:
        raise ValueError("Missing year in raw or integrated cases")
    if raw.duplicated(["year", "age_group"]).any():
        raise ValueError("Duplicate age-year in raw counts")
    if not set(raw.age_group).issubset(AGE_GROUPS):
        raise ValueError("Unexpected age group")
    expected_grid = pd.MultiIndex.from_product([YEARS, AGE_GROUPS], names=["year", "age_group"])
    panel = raw.set_index(["year", "age_group"]).reindex(expected_grid, fill_value=0).reset_index()
    for age_key, (case_column, _) in AGE_GROUPS.items():
        selected = panel.loc[panel.age_group.eq(age_key), ["year", "cases"]]
        check = selected.merge(integrated[["year", case_column]], on="year", validate="one_to_one")
        if not check.cases.eq(check[case_column]).all():
            raise ValueError(f"Raw age cases disagree with integrated {case_column}")
    total = panel.groupby("year")[["cases", "hospitalizations", "deaths"]].sum().reset_index()
    check = total.merge(integrated[["year", "casos_total", "casos_hospitalizados",
                                    "casos_fallecidos"]],
                        on="year", validate="one_to_one")
    if not (check.cases.eq(check.casos_total).all()
            and check.hospitalizations.eq(check.casos_hospitalizados).all()
            and check.deaths.eq(check.casos_fallecidos).all()):
        raise ValueError("Raw annual outcomes disagree with integrated notifications")
    if population.duplicated(["codigo_municipio", "ano_epidemiologico"]).any():
        raise ValueError("Duplicate municipality-year population")
    group_population = population.groupby("ano_epidemiologico", as_index=False).sum(numeric_only=True)
    group_population = group_population.rename(columns={"ano_epidemiologico": "year"})
    population_rows = []
    for age_key, (_, population_column) in AGE_GROUPS.items():
        if population_column is None:
            continue
        population_rows.append(pd.DataFrame({
            "year": group_population.year,
            "age_group": age_key,
            "population": group_population[population_column],
        }))
    panel = panel.merge(pd.concat(population_rows, ignore_index=True),
                        on=["year", "age_group"], how="left", validate="one_to_one")
    panel["hospitalizations_per_100k"] = 100_000 * panel.hospitalizations / panel.population
    panel["hospitalizations_per_100_cases"] = 100 * panel.hospitalizations / panel.cases.replace(0, np.nan)
    panel["deaths_per_100k"] = 100_000 * panel.deaths / panel.population
    panel["deaths_per_100_cases"] = 100 * panel.deaths / panel.cases.replace(0, np.nan)
    all_rows = integrated[["year", "casos_total", "casos_hospitalizados",
                           "casos_fallecidos"]].merge(
        group_population[["year", "poblacion_total"]], on="year", validate="one_to_one"
    ).rename(columns={"casos_total": "cases", "casos_hospitalizados": "hospitalizations",
                      "casos_fallecidos": "deaths",
                      "poblacion_total": "population"})
    all_rows["age_group"] = "all"
    all_rows["hospitalizations_per_100k"] = (
        100_000 * all_rows.hospitalizations / all_rows.population
    )
    all_rows["hospitalizations_per_100_cases"] = (
        100 * all_rows.hospitalizations / all_rows.cases
    )
    all_rows["deaths_per_100k"] = 100_000 * all_rows.deaths / all_rows.population
    all_rows["deaths_per_100_cases"] = 100 * all_rows.deaths / all_rows.cases
    columns = ["year", "age_group", "cases", "hospitalizations", "deaths", "population",
               "hospitalizations_per_100k", "hospitalizations_per_100_cases",
               "deaths_per_100k", "deaths_per_100_cases"]
    return pd.concat([all_rows[columns], panel[columns]], ignore_index=True).sort_values(
        ["year", "age_group"]
    ).reset_index(drop=True)


def main():
    raw = read_raw_counts()
    integrated = read_integrated_counts()
    population = pd.read_csv(POPULATION, dtype={"codigo_municipio": str})
    population = population.loc[population.ano_epidemiologico.isin(YEARS)]
    panel = build_panel(raw, integrated, population)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    panel.to_csv(OUTPUT, index=False, float_format="%.6f")
    print(f"{OUTPUT.relative_to(ROOT)}: {len(panel)} rows")


if __name__ == "__main__":
    main()
