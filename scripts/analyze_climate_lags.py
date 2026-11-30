"""Compare weekly climate sources and correlate climate with notification anomalies.

Uses the complete municipal climate calendar, including weeks without cases.
Run: .venv/bin/python scripts/analyze_climate_lags.py --source-root ../data-processing/data/processed
"""

import argparse
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import pearsonr, spearmanr


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/data_processed/clima_rezagos"
YEARS = range(2008, 2026)
MIN_COVERAGE = 0.95
MIN_REGION_POP_COVERAGE = 0.90
MIN_PAIRS = 30
MIN_BASELINE_TEMP_WEEKS = 208  # 80% of 2015–2019's 260 weeks
KEY = ["codigo_municipio", "ano_epidemiologico", "semana_epidemiologica"]
CLIMATE = {
    "chirps": ("chirps_precipitation/chirps_precipitation_weekly_municipal_sat_{year}.parquet", "precipitacion_total_mm", "fraccion_area_con_datos"),
    "era5": ("climate/precipitation/precipitation_weekly_municipal_{year}.parquet", "precipitacion_total_mm", "fraccion_area_con_datos"),
    "humidity_relative": ("climate/humidity/humidity_weekly_municipal_{year}.parquet", "humedad_relativa_media_pct", "fraccion_area_con_datos_humedad_relativa_media_pct"),
    "humidity_specific": ("climate/humidity/humidity_weekly_municipal_{year}.parquet", "humedad_especifica_media_g_kg", "fraccion_area_con_datos_humedad_especifica_media_g_kg"),
    "temperature": ("climate/temperature/temperature_weekly_municipal_{year}.parquet", "temperatura_media_c", "fraccion_area_con_datos"),
}
PERIODS = {
    "2008-2014": range(2008, 2015),
    "2015-2019": range(2015, 2020),
    "2020-2021": range(2020, 2022),
    "2022-2025": range(2022, 2026),
}


def read_climate(source_root):
    frames = []
    for year in YEARS:
        result = None
        for name, (pattern, value, coverage) in CLIMATE.items():
            path = source_root / pattern.format(year=year)
            data = pd.read_parquet(path, columns=KEY + ["inicio_semana", value, coverage])
            if data.duplicated(KEY).any() or not data.ano_epidemiologico.eq(year).all():
                raise ValueError(f"Invalid municipality-week keys: {path}")
            if not data[coverage].dropna().between(0, 1).all():
                raise ValueError(f"Invalid coverage: {path}")
            data = data.rename(columns={value: name, coverage: name + "_coverage"})
            data[name] = data[name].where(data[name + "_coverage"].ge(MIN_COVERAGE))
            if result is None:
                result = data
            else:
                result = result.merge(data, on=KEY, how="outer", validate="one_to_one",
                                      suffixes=("", "_check"))
                shared = result.inicio_semana.notna() & result.inicio_semana_check.notna()
                if not result.loc[shared, "inicio_semana"].eq(
                        result.loc[shared, "inicio_semana_check"]).all():
                    raise ValueError(f"Climate week dates disagree: {path}")
                result["inicio_semana"] = result.inicio_semana.fillna(result.inicio_semana_check)
                result = result.drop(columns="inicio_semana_check")
        frames.append(result)
    climate = pd.concat(frames, ignore_index=True)
    if climate.duplicated(KEY).any():
        raise ValueError("Duplicate climate keys")
    climate["inicio_semana"] = pd.to_datetime(climate.inicio_semana)
    return climate


def read_cases():
    path = ROOT / "data/sivigila_integrado_notification_semanal_municipal.parquet"
    data = pd.read_parquet(path, columns=KEY + ["casos_total"])
    data = data.loc[data.ano_epidemiologico.between(min(YEARS), max(YEARS))]
    if data.duplicated(KEY).any():
        raise ValueError("Duplicate notification keys")
    return data


def build_panel(climate, population, cases):
    # Derive availability before restricting to municipalities with climate and
    # population. A local absence is zero only within a nationally observed week.
    observed_weeks = cases[KEY[1:]].drop_duplicates().assign(notification_week_observed=True)
    population = population[KEY[:2] + ["poblacion_total"]]
    if population.duplicated(KEY[:2]).any():
        raise ValueError("Duplicate population keys")
    panel = climate.merge(population, on=KEY[:2], how="inner", validate="many_to_one")
    panel = panel.loc[panel.poblacion_total.gt(0)].copy()
    panel = panel.merge(cases, on=KEY, how="left", validate="one_to_one", indicator=True)
    panel = panel.merge(observed_weeks, on=KEY[1:], how="left", validate="many_to_one")
    panel["notification_week_observed"] = panel.notification_week_observed.fillna(False).astype(bool)
    panel["casos_total"] = panel.casos_total.fillna(0).where(panel.notification_week_observed)
    panel["department"] = panel.codigo_municipio.str[:2]
    return panel.drop(columns="_merge")


def thermal_floors(panel):
    """Fix each municipality's floor from 2015–2019 ERA5 weekly temperatures."""
    baseline = panel.loc[panel.ano_epidemiologico.between(2015, 2019)]
    floors = baseline.groupby("codigo_municipio", as_index=False).agg(
        temperature_baseline_c=("temperature", "mean"),
        valid_temperature_weeks=("temperature", "count"),
    )
    floors["thermal_floor"] = pd.NA
    adequate = floors.valid_temperature_weeks.ge(MIN_BASELINE_TEMP_WEEKS)
    floors.loc[adequate & floors.temperature_baseline_c.lt(18), "thermal_floor"] = "PISO_FRIO"
    floors.loc[adequate & floors.temperature_baseline_c.between(18, 24), "thermal_floor"] = "PISO_TEMPLADO"
    floors.loc[adequate & floors.temperature_baseline_c.gt(24), "thermal_floor"] = "PISO_CALIDO"
    return floors


def compare_sources(panel):
    """Paired comparison uses the same municipality-weeks for both sources."""
    rows = []
    groups = [("CO", panel)] + list(panel.groupby("department", sort=True))
    groups += list(panel.dropna(subset=["thermal_floor"]).groupby("thermal_floor", sort=True))
    for region, subset in groups:
        paired = subset.dropna(subset=["chirps", "era5"])
        delta = paired.era5 - paired.chirps
        rows.append({
            "region": region, "municipality_weeks": len(subset),
            "chirps_valid_pct": 100 * subset.chirps.notna().mean(),
            "era5_valid_pct": 100 * subset.era5.notna().mean(),
            "humidity_relative_valid_pct": 100 * subset.humidity_relative.notna().mean(),
            "humidity_specific_valid_pct": 100 * subset.humidity_specific.notna().mean(),
            "temperature_valid_pct": 100 * subset.temperature.notna().mean(),
            "paired_weeks": len(paired),
            "era5_minus_chirps_median_mm": delta.median(),
            "mean_absolute_difference_mm": delta.abs().mean(),
            "pearson_r": paired.chirps.corr(paired.era5) if len(paired) > 2 else np.nan,
            "spearman_r": paired.chirps.corr(paired.era5, method="spearman") if len(paired) > 2 else np.nan,
            "selected_precipitation": "CHIRPS",
            "selected_humidity": "ERA5 specific humidity",
        })
    return pd.DataFrame(rows)


def region_weekly(panel, region_column=None):
    """Population-weighted exposure; require 90% of regional population covered."""
    data = panel.copy()
    data["region"] = data[region_column] if region_column else "CO"
    keys = ["region", "ano_epidemiologico", "semana_epidemiologica", "inicio_semana"]
    grouped = data.groupby(keys, sort=True)
    result = grouped.agg(
        population=("poblacion_total", "sum"),
        cases=("casos_total", lambda values: values.sum(min_count=1)),
        notification_week_observed=("notification_week_observed", "all"),
    ).reset_index()
    result["rate"] = 100_000 * result.cases / result.population
    for variable in CLIMATE:
        valid = data[variable].notna()
        data["weighted"] = np.where(valid, data[variable] * data.poblacion_total, 0)
        data["valid_population"] = np.where(valid, data.poblacion_total, 0)
        sums = data.groupby(keys, sort=True)[["weighted", "valid_population"]].sum().reset_index()
        result = result.merge(sums, on=keys, validate="one_to_one")
        adequate = result.valid_population.div(result.population).ge(MIN_REGION_POP_COVERAGE)
        result[variable] = (result.weighted / result.valid_population).where(adequate)
        result[variable + "_population_coverage"] = result.valid_population / result.population
        result = result.drop(columns=["weighted", "valid_population"])
    return result


def add_anomalies(weekly):
    """Legacy within-period anomalies, retained only for reference sensitivity."""
    data = weekly.copy()
    data["period"] = pd.NA
    for label, years in PERIODS.items():
        data.loc[data.ano_epidemiologico.isin(years), "period"] = label
    data = data.loc[data.period.notna() & data.semana_epidemiologica.le(52)].copy()
    data["log_rate"] = np.log1p(data.rate)
    keys = ["region", "period", "semana_epidemiologica"]
    for variable in ["log_rate", *CLIMATE]:
        data[variable + "_anomaly"] = data[variable] - data.groupby(keys)[variable].transform("mean")
    return data


def lag_correlations(anomalies, target_year=None):
    """Climate at t-k against notifications at t; exact seven-day date matching."""
    rows = []
    for (region, period), group in anomalies.groupby(["region", "period"], sort=True):
        base = group[["inicio_semana", "log_rate_anomaly"]].copy()
        if target_year is not None:
            base = base.loc[group.ano_epidemiologico.eq(target_year)]
            if base.empty:
                continue
        for variable in CLIMATE:
            if variable == "temperature" and region == "CO":
                continue
            climate = group[["inicio_semana", variable + "_anomaly"]].copy()
            for lag in range(5):
                shifted = climate.copy()
                shifted.inicio_semana += pd.Timedelta(weeks=lag)
                pairs = base.merge(shifted, on="inicio_semana", validate="one_to_one").dropna()
                x, y = pairs[variable + "_anomaly"], pairs.log_rate_anomaly
                enough = len(pairs) >= MIN_PAIRS and x.nunique() > 1 and y.nunique() > 1
                rows.append({"region": region, "period": period, "variable": variable,
                             "lag_weeks": lag, "n_weeks": len(pairs),
                             "pearson_r": pearsonr(x, y).statistic if enough else np.nan,
                             "spearman_r": spearmanr(x, y).statistic if enough else np.nan})
    return pd.DataFrame(rows)


def annual_lag_correlations(anomalies):
    """Select outcome weeks by year, retaining exposures from the parent period."""
    frames = []
    for year in sorted(anomalies.ano_epidemiologico.unique()):
        frame = lag_correlations(anomalies, target_year=year)
        frame["baseline_period"] = frame["period"]
        frame["period"] = str(year)
        frames.append(frame)
    return pd.concat(frames, ignore_index=True)


# Robustness thresholds for the municipal summary shown on the page. The full CSV
# keeps every municipality; the summary only lists those passing both filters, so
# what the reader sees is a candidate signal rather than noise from sparse series.
MUNICIPAL_MIN_WEEKS_WITH_CASES = 52
MUNICIPAL_MIN_PAIRS = 100


def municipal_lag_correlations(panel):
    """Per-municipality climate/notification lag correlations, 2008-2025.

    Builds a weekly series per municipality (region = codigo_municipio), applies
    the frozen common 2008-2019 seasonal reference, and correlates climate anomaly
    at t-k with log(1+rate) anomaly at t, for lags 0-4 and each of the four
    periods. Adds robustness columns (weeks with at least one case) so strong
    coefficients on near-empty series can be told apart from real signal.
    """
    from analyze_climate_robustness import prepare_weekly, fit_seasonal_reference, apply_reference

    weekly = region_weekly(panel, "codigo_municipio")
    data = prepare_weekly(weekly)
    baseline = fit_seasonal_reference(data, range(2008, 2020), 8)
    anomalies = apply_reference(data, baseline)
    correlations = lag_correlations(anomalies)
    # Weeks with at least one notified case per municipality and period, used to
    # gauge whether a correlation rests on an informative series.
    activity = (data.assign(has_case=data.cases.fillna(0).gt(0))
                .groupby(["region", "period"], sort=True)
                .agg(weeks_with_cases=("has_case", "sum"),
                     weeks_observed=("cases", lambda s: s.notna().sum()))
                .reset_index())
    result = correlations.merge(activity, on=["region", "period"], how="left", validate="many_to_one")
    result = result.rename(columns={"region": "codigo_municipio"})
    result["department"] = result.codigo_municipio.str[:2]
    result = result.sort_values(["codigo_municipio", "period", "variable", "lag_weeks"]).reset_index(drop=True)
    return result


def municipal_summary(correlations, names=None):
    """Municipalities that stand out, filtered for robustness and ranked by |r|.

    Keeps rows with enough weeks with cases and enough compared pairs, then takes
    the strongest calculable Pearson correlation per municipality and period.
    """
    robust = correlations.loc[
        correlations.pearson_r.notna()
        & correlations.weeks_with_cases.ge(MUNICIPAL_MIN_WEEKS_WITH_CASES)
        & correlations.n_weeks.ge(MUNICIPAL_MIN_PAIRS)].copy()
    robust["abs_pearson"] = robust.pearson_r.abs()
    best = robust.sort_values("abs_pearson", ascending=False).groupby(
        ["codigo_municipio", "period"], as_index=False).first()
    best = best.sort_values("abs_pearson", ascending=False).drop(columns="abs_pearson").reset_index(drop=True)
    if names is not None:
        best.insert(1, "name", best.codigo_municipio.map(names))
    return best


def municipality_names():
    boundaries = ROOT / "docs/data_processed/cartografia/municipal_boundaries_dane.geojson"
    import json
    features = json.loads(boundaries.read_text(encoding="utf-8"))["features"]
    return {f["properties"]["code"]: f["properties"]["name"] for f in features}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", type=Path, required=True)
    args = parser.parse_args()
    climate = read_climate(args.source_root)
    population = pd.read_csv(ROOT / "data/population_municipal_2007_2025.csv",
                             dtype={"codigo_municipio": str})
    panel = build_panel(climate, population, read_cases())
    floors = thermal_floors(panel)
    panel = panel.merge(floors[["codigo_municipio", "thermal_floor"]],
                        on="codigo_municipio", how="left", validate="many_to_one")
    comparison = compare_sources(panel)
    weekly = pd.concat([region_weekly(panel), region_weekly(panel, "department"),
                        region_weekly(panel.dropna(subset=["thermal_floor"]), "thermal_floor")],
                       ignore_index=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, frame in [("climate_thermal_floors.csv", floors),
                        ("climate_source_comparison.csv", comparison)]:
        path = OUT / name
        frame.to_csv(path, index=False, float_format="%.6f")
        print(f"{path.relative_to(ROOT)}: {len(frame)} rows")
    municipal = municipal_lag_correlations(panel)
    summary = municipal_summary(municipal, municipality_names())
    for name, frame in [("climate_lag_correlations_municipal.csv", municipal),
                        ("climate_lag_correlations_municipal_summary.csv", summary)]:
        path = OUT / name
        frame.to_csv(path, index=False, float_format="%.8f")
        print(f"{path.relative_to(ROOT)}: {len(frame)} rows")
    from analyze_climate_robustness import generate_outputs
    generate_outputs(weekly, OUT)


if __name__ == "__main__":
    main()
