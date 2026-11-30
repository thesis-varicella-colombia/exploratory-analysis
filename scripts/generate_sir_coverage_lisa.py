"""Join municipal age-standardized SIR, lagged coverage, and LISA clusters.

The published threshold is the illustrative 92.9% coverage reference from
the website's homogeneous R0 scenario. Local significance is shown both
without multiplicity adjustment and after Benjamini-Hochberg adjustment.
"""

from pathlib import Path

import numpy as np
import pandas as pd

from municipal_coverage import coverage_below


ROOT = Path(__file__).resolve().parents[1]
SIR_COVERAGE = ROOT / "docs/data_processed/anomalias_cobertura/age_standardized_sir_coverage_periods.csv"
LISA = ROOT / "docs/data_processed/heterogeneidad_espacial/moran_lisa_periods.csv"
OUTPUT = ROOT / "docs/data_processed/sir_cobertura_lisa/sir_coverage_lisa_municipal_periods.csv"
CRITICAL_COVERAGE = 92.9
DOSES = ("first_dose", "booster")
PERIODS = ("2015-2019", "2020-2021", "2022-2025")


def build_intersection(sir_coverage, lisa):
    """Return the complete post-2015 municipal panel with intersection flags."""
    if sir_coverage.duplicated(["period", "code"]).any():
        raise ValueError("Duplicate SIR-coverage municipality-period")
    if lisa.duplicated(["period", "code"]).any():
        raise ValueError("Duplicate LISA municipality-period")
    local_columns = [
        "period", "code", "rate_per_100k", "p_two_sided", "q_bh",
        "cluster_nominal", "cluster_fdr",
    ]
    result = sir_coverage.merge(
        lisa[local_columns], on=["period", "code"], how="left",
        validate="one_to_one", indicator=True,
    )
    if not (result._merge == "both").all():
        raise ValueError("Some municipal SIR rows have no LISA result")
    result = result.drop(columns="_merge")
    if len(result) != 1102 * len(PERIODS):
        raise ValueError("Expected 1,102 municipalities in each post-2015 period")
    if set(result.period) != set(PERIODS):
        raise ValueError("Unexpected epidemiological period")
    if not np.isfinite(result.sir_period).all():
        raise ValueError("Nonfinite municipal SIR")

    for dose in DOSES:
        coverage = result[f"coverage_{dose}_valid_mean"]
        eligible = (
            result[f"coverage_{dose}_valid_years"]
            == result.coverage_years_expected
        ) & coverage.between(0, 100)
        candidate = eligible & coverage_below(coverage, CRITICAL_COVERAGE) & (
            result.sir_period >= 1
        )
        result[f"eligible_{dose}"] = eligible.astype(int)
        result[f"candidate_{dose}"] = candidate.astype(int)
        result[f"triple_nominal_{dose}"] = (
            candidate & result.cluster_nominal.eq("HH")
        ).astype(int)
        result[f"triple_fdr_{dose}"] = (
            candidate & result.cluster_fdr.eq("HH")
        ).astype(int)
        if (result[f"triple_fdr_{dose}"] > result[f"triple_nominal_{dose}"]).any():
            raise ValueError("FDR candidates must also be nominal candidates")
    return result.sort_values(["period", "code"]).reset_index(drop=True)


def main():
    sir_coverage = pd.read_csv(SIR_COVERAGE, dtype={"code": str})
    lisa = pd.read_csv(LISA, dtype={"code": str})
    result = build_intersection(sir_coverage, lisa)
    fields = [
        "period", "code", "observed_known_age", "expected_period",
        "sir_period", "rate_per_100k", "coverage_years_expected",
        "coverage_first_dose_mean", "coverage_first_dose_valid_mean",
        "coverage_first_dose_valid_years",
        "coverage_first_dose_above_100_years",
        "coverage_booster_mean", "coverage_booster_valid_mean",
        "coverage_booster_valid_years", "coverage_booster_above_100_years",
        "p_two_sided", "q_bh", "cluster_nominal", "cluster_fdr",
    ]
    for dose in DOSES:
        fields.extend([
            f"eligible_{dose}", f"candidate_{dose}",
            f"triple_nominal_{dose}", f"triple_fdr_{dose}",
        ])
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    result[fields].to_csv(OUTPUT, index=False, float_format="%.8f")
    for period in PERIODS:
        for dose in DOSES:
            selected = result.loc[result.period == period]
            if not selected[f"eligible_{dose}"].any():
                continue
            print(
                f"{period}/{dose}: candidates="
                f"{selected[f'candidate_{dose}'].sum()}, "
                f"nominal HH={selected[f'triple_nominal_{dose}'].sum()}, "
                f"FDR HH={selected[f'triple_fdr_{dose}'].sum()}"
            )
    print(f"Generated: {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
