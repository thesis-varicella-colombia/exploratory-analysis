"""Describe annual persistence, spatial structure, climate, and reporting.

The 2022–2025 municipality groups are selected using the period-level SIR,
lagged booster coverage, and LISA. Annual comparisons are within this selected
period and are descriptive; they are not independent validation or causal fits.
"""

from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow.dataset as ds

from municipal_coverage import harmonize_coverage, coverage_below, capped_coverage
from generate_age_standardized_sir import AGE_GROUPS, read_panel
from generate_moran_lisa import nearest_neighbors, read_points


ROOT = Path(__file__).resolve().parents[1]
CASES = ROOT / "data/sivigila_integrado_notification_semanal_municipal.parquet"
CLIMATE = ROOT / "data/climate_municipal_annual_2015_2025.csv"
COVERAGE = ROOT / "data/vaccine_coverage_municipal_lagged_2016_2025.csv"
INTERSECTION = ROOT / "docs/data_processed/sir_cobertura_lisa/sir_coverage_lisa_municipal_periods.csv"
ANNUAL_OUTPUT = ROOT / "docs/data_processed/sir_cobertura_lisa/sir_lisa_followup_annual_municipal.csv"
GROUP_YEAR_OUTPUT = ROOT / "docs/data_processed/sir_cobertura_lisa/sir_lisa_followup_group_year.csv"
GROUP_OUTPUT = ROOT / "docs/data_processed/sir_cobertura_lisa/sir_lisa_followup_groups.csv"
MORAN_OUTPUT = ROOT / "docs/data_processed/sir_cobertura_lisa/sir_lisa_followup_moran_annual.csv"
YEARS = range(2022, 2026)
CRITICAL_COVERAGE = 92.9
PERMUTATIONS = 9999
SEED = 2026
GROUPS = (
    "triple_nominal",
    "candidate_without_hh",
    "high_coverage_high_sir",
    "other_valid",
    "coverage_excluded",
)


def read_annual_panel():
    """Calculate annual age-standardized SIR for the common 1,102 municipalities."""
    panel = read_panel()
    panel = panel.loc[panel.ano_epidemiologico.isin(YEARS)].copy()
    population_columns = ["population_" + group for group in AGE_GROUPS]
    case_columns = ["observed_" + group for group in AGE_GROUPS]
    pieces = []
    for year, selected in panel.groupby("ano_epidemiologico", sort=True):
        rates = selected[case_columns].sum().to_numpy() / (
            selected[population_columns].sum().to_numpy()
        )
        selected = selected.copy()
        selected["expected_annual"] = selected[population_columns].to_numpy() @ rates
        selected["observed_known_age"] = selected[case_columns].sum(axis=1)
        selected["sir_annual"] = (
            selected.observed_known_age / selected.expected_annual
        )
        selected["population_total"] = selected[population_columns].sum(axis=1)
        selected["population_under_15_share"] = selected[
            population_columns[:3]
        ].sum(axis=1) / selected.population_total
        selected["notification_rate_per_100k"] = (
            selected.casos_total / selected.population_total * 100_000
        )
        pieces.append(selected)
    result = pd.concat(pieces, ignore_index=True)
    return result.rename(columns={
        "codigo_municipio": "code",
        "ano_epidemiologico": "year",
        "casos_total": "observed_all_ages",
        "casos_edad_desconocida": "observed_unknown_age",
    })[
        ["code", "year", "observed_known_age", "observed_unknown_age",
         "observed_all_ages", "expected_annual", "sir_annual",
         "population_total", "population_under_15_share",
         "notification_rate_per_100k", "without_notification_row"]
    ]


def read_reporting(codes):
    """Aggregate notification completeness and delay from weekly case counts."""
    fields = [
        "codigo_municipio", "ano_epidemiologico", "casos_total",
        "casos_inicio_sintomas_sin_fecha", "casos_notificados_mas_7_dias",
        "casos_sin_fecha_para_demora", "casos_notificados_otro_municipio",
    ]
    weekly = ds.dataset(CASES, format="parquet").to_table(
        columns=fields
    ).to_pandas()
    weekly = weekly.loc[
        weekly.codigo_municipio.isin(codes)
        & weekly.ano_epidemiologico.isin(YEARS)
    ]
    reporting = weekly.groupby(
        ["codigo_municipio", "ano_epidemiologico"], as_index=False
    )[fields[2:]].sum()
    return reporting.rename(columns={
        "codigo_municipio": "code",
        "ano_epidemiologico": "year",
        "casos_total": "reporting_case_count",
        "casos_inicio_sintomas_sin_fecha": "missing_onset_count",
        "casos_notificados_mas_7_dias": "delay_over_7_count",
        "casos_sin_fecha_para_demora": "missing_delay_dates_count",
        "casos_notificados_otro_municipio": "notified_elsewhere_count",
    })


def classify_period_groups(intersection):
    """Assign mutually exclusive 2022–2025 groups using period-level values."""
    recent = intersection.loc[intersection.period == "2022-2025"].copy()
    if len(recent) != 1102:
        raise ValueError("Expected 1,102 recent municipality rows")
    conditions = [
        recent.triple_nominal_booster.eq(1),
        recent.candidate_booster.eq(1),
        recent.eligible_booster.eq(1) & recent.sir_period.ge(1),
        recent.eligible_booster.eq(1),
    ]
    recent["group"] = np.select(conditions, GROUPS[:4], default=GROUPS[4])
    return recent[["code", "group", "sir_period", "cluster_nominal",
                   "cluster_fdr"]]


def build_annual_followup():
    """Join independent annual measures and period-selected municipality groups."""
    annual = read_annual_panel()
    codes = set(annual.code)
    reporting = read_reporting(codes)
    annual = annual.merge(reporting, on=["code", "year"], how="left",
                          validate="one_to_one")
    count_fields = [
        "reporting_case_count", "missing_onset_count", "delay_over_7_count",
        "missing_delay_dates_count", "notified_elsewhere_count",
    ]
    annual[count_fields] = annual[count_fields].fillna(0)
    if not np.array_equal(
        annual.reporting_case_count.to_numpy(),
        annual.observed_all_ages.to_numpy(),
    ):
        raise ValueError("Reporting counts do not reconcile to annual cases")
    annual["dated_case_count"] = (
        annual.observed_all_ages - annual.missing_delay_dates_count
    )
    annual["missing_onset_share"] = annual.missing_onset_count.div(
        annual.observed_all_ages.where(annual.observed_all_ages > 0)
    )
    annual["delay_over_7_share_dated"] = annual.delay_over_7_count.div(
        annual.dated_case_count.where(annual.dated_case_count > 0)
    )
    climate = pd.read_csv(CLIMATE, dtype={"code": str})
    annual = annual.merge(climate, on=["code", "year"], how="left",
                          validate="one_to_one")
    climate_columns = ["humidity", "temperature", "precipitation"]
    annual["climate_complete"] = np.logical_and.reduce([
        annual[f"{name}_weeks"].ge(annual.expected_weeks - 4)
        for name in climate_columns
    ])

    coverage = pd.read_csv(COVERAGE, dtype={"DIVIPOLA": str})
    coverage = harmonize_coverage(coverage).rename(columns={
        "DIVIPOLA": "code", "anio": "year",
        "%_varicela_cinco_anios_refuerzo": "booster_coverage_lagged",
    })[["code", "year", "booster_coverage_lagged"]]
    if coverage.duplicated(["code", "year"]).any():
        raise ValueError("Duplicate lagged booster coverage")
    annual = annual.merge(coverage, on=["code", "year"], how="left",
                          validate="one_to_one")
    annual["booster_coverage_capped"] = capped_coverage(annual.booster_coverage_lagged)
    annual["booster_coverage_valid"] = annual.booster_coverage_capped.notna()
    annual["booster_coverage_low"] = (
        annual.booster_coverage_valid
        & coverage_below(annual.booster_coverage_capped, CRITICAL_COVERAGE)
    )
    annual["annual_joint"] = (
        annual.sir_annual.ge(1) & annual.booster_coverage_low
    )
    intersection = pd.read_csv(INTERSECTION, dtype={"code": str})
    annual = annual.merge(
        classify_period_groups(intersection), on="code", how="left",
        validate="many_to_one",
    )
    if annual.group.isna().any() or len(annual) != 1102 * len(YEARS):
        raise ValueError("Annual panel lacks group labels or municipalities")
    return annual


def annual_moran(annual):
    """Calculate global Moran I by year with the same eight-neighbor geometry."""
    points = read_points()
    codes = sorted(set(annual.code))
    neighbors = nearest_neighbors(points, codes)
    rng = np.random.default_rng(SEED)
    output = []
    for year in YEARS:
        selected = annual.loc[annual.year == year].set_index("code").loc[codes]
        rates = selected.notification_rate_per_100k.to_numpy(dtype=float)
        deviations = rates - rates.mean()
        denominator = np.dot(deviations, deviations)
        observed = np.dot(
            deviations, deviations[neighbors].mean(axis=1)
        ) / denominator
        exceedances = 0
        for _ in range(PERMUTATIONS):
            permuted = rng.permutation(deviations)
            statistic = np.dot(
                permuted, permuted[neighbors].mean(axis=1)
            ) / denominator
            exceedances += statistic >= observed
        output.append({
            "year": year,
            "municipalities": len(codes),
            "neighbors": neighbors.shape[1],
            "permutations": PERMUTATIONS,
            "global_i": observed,
            "p_positive": (1 + exceedances) / (PERMUTATIONS + 1),
        })
    return pd.DataFrame(output)


def summarize_group_year(annual):
    """Count annual SIR and low coverage among fixed period-selected groups."""
    return annual.groupby(["year", "group"], as_index=False).agg(
        municipalities=("code", "size"),
        annual_sir_ge_1=("sir_annual", lambda values: int(values.ge(1).sum())),
        annual_coverage_low=("booster_coverage_low", "sum"),
        annual_joint=("annual_joint", "sum"),
        median_annual_sir=("sir_annual", "median"),
        climate_complete=("climate_complete", "sum"),
    )


def summarize_groups(annual):
    """Summarize annual persistence and noncausal climate/reporting contrasts."""
    by_municipality = annual.groupby(["code", "group"], as_index=False).agg(
        years_sir_ge_1=("sir_annual", lambda values: int(values.ge(1).sum())),
        years_joint=("annual_joint", "sum"),
        climate_years=("climate_complete", "sum"),
        total_cases=("observed_all_ages", "sum"),
        missing_onset_cases=("missing_onset_count", "sum"),
        delayed_cases=("delay_over_7_count", "sum"),
        dated_cases=("dated_case_count", "sum"),
        notified_elsewhere_cases=("notified_elsewhere_count", "sum"),
        population_under_15_share=("population_under_15_share", "mean"),
    )
    complete_climate = annual.loc[annual.climate_complete]
    climate_means = complete_climate.groupby("code", as_index=False).agg(
        humidity_mean=("humidity_annual", "mean"),
        temperature_mean=("temperature_annual", "mean"),
        precipitation_mean=("precipitation_annual", "mean"),
    )
    by_municipality = by_municipality.merge(
        climate_means, on="code", how="left", validate="one_to_one"
    )
    for field in ("humidity_mean", "temperature_mean", "precipitation_mean"):
        by_municipality.loc[by_municipality.climate_years < 3, field] = np.nan
    by_municipality["missing_onset_share"] = (
        by_municipality.missing_onset_cases
        / by_municipality.total_cases.where(by_municipality.total_cases > 0)
    )
    by_municipality["delay_over_7_share_dated"] = (
        by_municipality.delayed_cases
        / by_municipality.dated_cases.where(by_municipality.dated_cases > 0)
    )
    by_municipality["notified_elsewhere_share"] = (
        by_municipality.notified_elsewhere_cases
        / by_municipality.total_cases.where(by_municipality.total_cases > 0)
    )
    output = by_municipality.groupby("group", as_index=False).agg(
        municipalities=("code", "size"),
        median_years_sir_ge_1=("years_sir_ge_1", "median"),
        all_four_years_sir_ge_1=("years_sir_ge_1", lambda values: int(values.eq(4).sum())),
        median_years_joint=("years_joint", "median"),
        municipalities_with_3_climate_years=("climate_years", lambda values: int(values.ge(3).sum())),
        median_humidity_g_kg=("humidity_mean", "median"),
        median_temperature_c=("temperature_mean", "median"),
        median_precipitation_mm=("precipitation_mean", "median"),
        median_missing_onset_pct=("missing_onset_share", lambda values: 100 * values.median()),
        median_delay_over_7_pct=("delay_over_7_share_dated", lambda values: 100 * values.median()),
        median_notified_elsewhere_pct=("notified_elsewhere_share", lambda values: 100 * values.median()),
        median_population_under_15_pct=("population_under_15_share", lambda values: 100 * values.median()),
    )
    return output


def main():
    annual = build_annual_followup()
    group_year = summarize_group_year(annual)
    groups = summarize_groups(annual)
    moran = annual_moran(annual)
    ANNUAL_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    annual.to_csv(ANNUAL_OUTPUT, index=False, float_format="%.6f")
    group_year.to_csv(GROUP_YEAR_OUTPUT, index=False, float_format="%.6f")
    groups.to_csv(GROUP_OUTPUT, index=False, float_format="%.6f")
    moran.to_csv(MORAN_OUTPUT, index=False, float_format="%.6f")
    print(groups.to_string(index=False))
    print(moran.to_string(index=False))
    print(f"Generated annual rows: {len(annual)}")


if __name__ == "__main__":
    main()
