"""Seasonal-reference sensitivity, trend/ACF diagnostics and temporal assessment.

The frozen 2008--2019 reference is descriptive, not a causal adjustment. Lag
selection uses rolling years 2015--2019 only. Conditional retrospective scores
use 2022--2025, with observed weather; they are not prospective forecasts.
Run after climate extraction: python scripts/analyze_climate_robustness.py
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import zlib

import numpy as np
import pandas as pd
from scipy.stats import pearsonr, spearmanr

from analyze_climate_lags import (CLIMATE, MIN_PAIRS, OUT, PERIODS, add_anomalies,
                                  annual_lag_correlations, lag_correlations)

MAIN_REFERENCE = "common_2008_2019"
REFERENCES = {
    MAIN_REFERENCE: (range(2008, 2020), 8),
    "common_2008_2014": (range(2008, 2015), 5),
}
SCHEMES = [MAIN_REFERENCE, "common_2008_2019_detrended", "common_2008_2014", "period_reference"]
VARIABLES = ["log_rate", *CLIMATE]
ACF_LAGS = (1, 4, 13, 52)
EPOCH = pd.Timestamp("2007-12-30")


def prepare_weekly(weekly):
    data = weekly.copy()
    data["inicio_semana"] = pd.to_datetime(data.inicio_semana)
    data = data.loc[data.semana_epidemiologica.le(52)].copy()
    data["period"] = pd.NA
    for label, years in PERIODS.items():
        data.loc[data.ano_epidemiologico.isin(years), "period"] = label
    data = data.loc[data.period.notna()].copy()
    if data.duplicated(["region", "inicio_semana"]).any() or data.duplicated(
            ["region", "ano_epidemiologico", "semana_epidemiologica"]).any():
        raise ValueError("Duplicate regional week")
    if "notification_week_observed" in data:
        observed = data.notification_week_observed
        if observed.dtype != bool:
            observed = observed.astype(str).str.lower().eq("true")
        data.loc[~observed, ["cases", "rate"]] = np.nan
    data["log_rate"] = np.log1p(data.rate)
    return data.sort_values(["region", "inicio_semana"]).reset_index(drop=True)


def fit_seasonal_reference(data, years, min_years):
    selected = data.loc[data.ano_epidemiologico.isin(years)]
    keys = ["region", "semana_epidemiologica"]
    grouped = selected.groupby(keys, sort=True)[VARIABLES]
    means, counts = grouped.mean(), grouped.count()
    baseline = means.where(counts.ge(min_years)).reset_index()
    baseline = baseline.rename(columns={v: v + "_baseline" for v in VARIABLES})
    for variable in VARIABLES:
        baseline[variable + "_reference_years"] = counts[variable].to_numpy()
    return baseline


def apply_reference(data, baseline):
    result = data.drop(columns=[c for c in data if c.endswith(("_baseline", "_reference_years"))]).merge(
        baseline, on=["region", "semana_epidemiologica"], how="left", validate="many_to_one")
    for variable in VARIABLES:
        result[variable + "_anomaly"] = result[variable] - result[variable + "_baseline"]
    return result


def time_years(dates):
    return (pd.DatetimeIndex(dates) - EPOCH).days.to_numpy(dtype=float) / 365.25


def fit_trend(dates, values):
    t = time_years(dates)
    y = np.asarray(values, dtype=float)
    valid = np.isfinite(y)
    if valid.sum() < MIN_PAIRS or np.ptp(t[valid]) <= 0:
        return None
    coefficients = np.linalg.lstsq(np.column_stack([np.ones(valid.sum()), t[valid]]), y[valid], rcond=None)[0]
    return coefficients


def detrended_values(dates, values):
    values = np.asarray(values, dtype=float)
    coefficients = fit_trend(dates, values)
    if coefficients is None:
        return np.full(len(values), np.nan), np.nan
    residuals = values - coefficients[0] - coefficients[1] * time_years(dates)
    if np.nanstd(residuals) < 1e-10:
        residuals[np.isfinite(residuals)] = 0
    return residuals, coefficients[1]


def detrend_by_period(data):
    result = data.copy()
    for _, group in result.groupby(["region", "period"], sort=False):
        for variable in VARIABLES:
            column = variable + "_anomaly"
            residuals, _ = detrended_values(group.inicio_semana, group[column])
            result.loc[group.index, column] = residuals
    return result


def calendar_acf(dates, values, lag, min_pairs=MIN_PAIRS):
    """Unadjusted covariance/variance ACF, retaining calendar gaps (no CI)."""
    series = pd.Series(np.asarray(values, dtype=float), index=pd.DatetimeIndex(dates)).sort_index()
    valid = series.dropna()
    if valid.empty:
        return np.nan, 0
    centered = series - valid.mean()
    previous = centered.reindex(centered.index - pd.Timedelta(weeks=lag)).to_numpy()
    current = centered.to_numpy()
    paired = np.isfinite(current) & np.isfinite(previous)
    count = int(paired.sum())
    denominator = np.nansum(current ** 2)
    value = np.dot(current[paired], previous[paired]) / denominator if count >= min_pairs and denominator > 1e-20 else np.nan
    return value, count


def trend_diagnostics(common):
    rows = []
    for (region, period), group in common.groupby(["region", "period"], sort=True):
        for variable in VARIABLES:
            values = group[variable + "_anomaly"].to_numpy(dtype=float)
            residuals, slope = detrended_values(group.inicio_semana, values)
            for stage, observed in [("common_reference", values), ("linear_detrended", residuals)]:
                row = {"region": region, "period": period, "variable": variable, "stage": stage,
                       "n_weeks": int(np.isfinite(observed).sum()),
                       "slope_per_year": slope if stage == "common_reference" else fit_trend_slope(group.inicio_semana, residuals)}
                for lag in ACF_LAGS:
                    row[f"acf_{lag}"], row[f"acf_{lag}_pairs"] = calendar_acf(group.inicio_semana, observed, lag)
                rows.append(row)
    return pd.DataFrame(rows)


def fit_trend_slope(dates, values):
    model = fit_trend(dates, values)
    return model[1] if model is not None else np.nan


def correlation(x, y, method="pearson"):
    x, y = np.asarray(x, dtype=float), np.asarray(y, dtype=float)
    valid = np.isfinite(x) & np.isfinite(y)
    if valid.sum() < MIN_PAIRS or np.ptp(x[valid]) < 1e-10 or np.ptp(y[valid]) < 1e-10:
        return np.nan
    return float((pearsonr if method == "pearson" else spearmanr)(x[valid], y[valid]).statistic)


def lag_pairs(data, variable, lag):
    outcome = data[["inicio_semana", "ano_epidemiologico", "log_rate_anomaly"]].rename(columns={"log_rate_anomaly": "y"})
    exposure = data[["inicio_semana", variable + "_anomaly"]].rename(columns={variable + "_anomaly": "x"}).copy()
    exposure.inicio_semana += pd.Timedelta(weeks=lag)
    pairs = outcome.merge(exposure, on="inicio_semana", validate="one_to_one").dropna(subset=["x", "y"])
    return pairs.sort_values("inicio_semana").reset_index(drop=True)


def fit_benchmark(pairs):
    if len(pairs) < MIN_PAIRS or np.ptp(pairs.x) < 1e-10:
        return None
    t = time_years(pairs.inicio_semana)
    simple = np.column_stack([np.ones(len(pairs)), t])
    with_climate = np.column_stack([simple, pairs.x])
    if np.linalg.matrix_rank(with_climate) != 3:
        return None
    return (np.linalg.lstsq(simple, pairs.y, rcond=None)[0],
            np.linalg.lstsq(with_climate, pairs.y, rcond=None)[0])


def score_benchmark(pairs, coefficients):
    t = time_years(pairs.inicio_semana)
    baseline, climate = coefficients
    baseline_error = pairs.y.to_numpy() - baseline[0] - baseline[1] * t
    climate_error = pairs.y.to_numpy() - climate[0] - climate[1] * t - climate[2] * pairs.x.to_numpy()
    return baseline_error ** 2, climate_error ** 2


def block_gain_interval(dates, baseline_squared_error, climate_squared_error, block, seed, repetitions=400):
    """Paired moving calendar blocks; never bridge a missing week or week 53."""
    dates = pd.DatetimeIndex(dates)
    n = len(dates)
    if n < block:
        return np.nan, np.nan, 0
    discontinuity = np.r_[0, np.cumsum(np.diff(dates.as_unit("ns").asi8) != pd.Timedelta(weeks=1).value)]
    starts = np.array([i for i in range(n - block + 1) if discontinuity[i + block - 1] == discontinuity[i]])
    if len(starts) < 2:
        return np.nan, np.nan, len(starts)
    rng = np.random.default_rng(seed)
    sampled_starts = rng.choice(starts, size=(repetitions, int(np.ceil(n / block))))
    indices = (sampled_starts[:, :, None] + np.arange(block)).reshape(repetitions, -1)[:, :n]
    base = np.asarray(baseline_squared_error)[indices].mean(axis=1)
    climate = np.asarray(climate_squared_error)[indices].mean(axis=1)
    gains = 1 - climate[base > 1e-20] / base[base > 1e-20]
    if not len(gains):
        return np.nan, np.nan, len(starts)
    lower, upper = np.quantile(gains, [.025, .975])
    return float(lower), float(upper), len(starts)


def temporal_validation(data):
    rows = []
    for region, group in data.groupby("region", sort=True):
        variables = [v for v in CLIMATE if v != "temperature" or region != "CO"]
        # Every rolling fold estimates its own reference from strictly earlier years.
        folds = {}
        for year in range(2015, 2020):
            training_years = range(2008, year)
            baseline = fit_seasonal_reference(group, training_years, int(np.ceil(len(training_years) * 2 / 3)))
            folds[year] = apply_reference(group, baseline)
        final_baseline = fit_seasonal_reference(group, *REFERENCES[MAIN_REFERENCE])
        final = apply_reference(group, final_baseline)
        for variable in variables:
            row = {"region": region, "variable": variable, "training_period": "2008-2019",
                   "cv_years": "2015-2019", "assessment_period": "2022-2025",
                   "assessment_kind": "retrospective_conditional", "status": "insufficient_training"}
            candidates = []
            fold_pairs = {}
            for year, fold in folds.items():
                by_lag = {lag: lag_pairs(fold, variable, lag) for lag in range(5)}
                common_dates = set.intersection(*[set(pairs.inicio_semana) for pairs in by_lag.values()])
                fold_pairs[year] = {lag: pairs.loc[pairs.inicio_semana.isin(common_dates)]
                                    for lag, pairs in by_lag.items()}
            for lag in range(5):
                total_error, count, folds_used = 0., 0, 0
                for year, by_lag in fold_pairs.items():
                    pairs = by_lag[lag]
                    train = pairs.loc[pairs.ano_epidemiologico.between(2008, year - 1)]
                    held = pairs.loc[pairs.ano_epidemiologico.eq(year)]
                    coefficients = fit_benchmark(train)
                    if coefficients is None or len(held) < MIN_PAIRS:
                        continue
                    _, error = score_benchmark(held, coefficients)
                    total_error += error.sum()
                    count += len(error)
                    folds_used += 1
                if folds_used >= 3:
                    candidates.append((total_error / count, lag, count, folds_used))
            if not candidates:
                rows.append(row)
                continue
            cv_mse, lag, cv_count, folds_used = min(candidates)
            pairs = lag_pairs(final, variable, lag)
            train = pairs.loc[pairs.ano_epidemiologico.between(2008, 2019)]
            assessment = pairs.loc[pairs.ano_epidemiologico.between(2022, 2025)]
            coefficients = fit_benchmark(train)
            row.update(selected_lag=lag, cv_mse=cv_mse, cv_pairs=cv_count, cv_folds=folds_used,
                       training_pairs=len(train), assessment_pairs=len(assessment))
            if coefficients is None or len(assessment) < MIN_PAIRS:
                row["status"] = "insufficient_assessment"
                rows.append(row)
                continue
            baseline_error, climate_error = score_benchmark(assessment, coefficients)
            denominator = baseline_error.mean()
            row.update(status="estimated", training_pearson=correlation(train.x, train.y),
                       assessment_pearson=correlation(assessment.x, assessment.y),
                       assessment_spearman=correlation(assessment.x, assessment.y, "spearman"),
                       baseline_rmse=float(np.sqrt(denominator)), climate_rmse=float(np.sqrt(climate_error.mean())),
                       relative_mse_gain=1 - climate_error.mean() / denominator if denominator > 1e-20 else np.nan,
                       baseline_intercept=coefficients[0][0], baseline_trend=coefficients[0][1],
                       climate_intercept=coefficients[1][0], climate_trend=coefficients[1][1],
                       climate_coefficient=coefficients[1][2])
            seed = 20261030 + zlib.crc32((str(region) + variable).encode())
            for block in [4, 13, 26]:
                low, high, starts = block_gain_interval(assessment.inicio_semana, baseline_error, climate_error, block, seed)
                row[f"gain_lower_{block}"], row[f"gain_upper_{block}"], row[f"bootstrap_starts_{block}"] = low, high, starts
            rows.append(row)
    return pd.DataFrame(rows)


def generate_outputs(weekly, output=OUT):
    data = prepare_weekly(weekly)
    frames, references = {}, []
    for name, (years, minimum) in REFERENCES.items():
        baseline = fit_seasonal_reference(data, years, minimum)
        frames[name] = apply_reference(data, baseline)
        for variable in VARIABLES:
            rows = baseline[["region", "semana_epidemiologica", variable + "_baseline", variable + "_reference_years"]].rename(
                columns={variable + "_baseline": "seasonal_mean", variable + "_reference_years": "valid_years"})
            references.append(rows.assign(reference=name, variable=variable, min_years=minimum))
    frames["common_2008_2019_detrended"] = detrend_by_period(frames[MAIN_REFERENCE])
    frames["period_reference"] = add_anomalies(data)
    all_period, all_annual = [], []
    for scheme in SCHEMES:
        frame = frames[scheme]
        period = lag_correlations(frame).assign(reference=scheme)
        annual = annual_lag_correlations(frame)
        annual["outcome_period"] = annual.baseline_period
        if scheme != "period_reference":
            annual["baseline_period"] = "2008-2014" if scheme == "common_2008_2014" else "2008-2019"
        annual["reference"] = scheme
        all_period.append(period)
        all_annual.append(annual)
        print(f"Reference {scheme}: {len(period)} period / {len(annual)} annual rows", flush=True)
    period = pd.concat(all_period, ignore_index=True)
    annual = pd.concat(all_annual, ignore_index=True)
    outputs = {
        "climate_weekly_regions.csv": frames[MAIN_REFERENCE].assign(baseline_reference=MAIN_REFERENCE),
        "climate_lag_correlations.csv": period.loc[period.reference.eq(MAIN_REFERENCE)],
        "climate_lag_correlations_annual.csv": annual.loc[annual.reference.eq(MAIN_REFERENCE)],
        "climate_lag_sensitivity.csv": period,
        "climate_lag_sensitivity_annual.csv": annual,
        "climate_seasonal_reference.csv": pd.concat(references, ignore_index=True),
        "climate_temporal_diagnostics.csv": trend_diagnostics(frames[MAIN_REFERENCE]),
        "climate_temporal_validation.csv": temporal_validation(data),
    }
    output.mkdir(parents=True, exist_ok=True)
    for name, frame in outputs.items():
        frame.to_csv(output / name, index=False, float_format="%.8f")
        print(f"{name}: {len(frame)} rows", flush=True)
    validation = outputs["climate_temporal_validation.csv"]
    estimated = validation.loc[validation.status.eq("estimated")]
    metadata = {"main_reference": MAIN_REFERENCE, "reference_years": [2008, 2019], "minimum_reference_years": 8,
                "sensitivity_reference_years": [2008, 2014], "sensitivity_minimum_years": 5,
                "schemes": SCHEMES, "training_years": [2008, 2019], "rolling_cv_years": [2015, 2019],
                "assessment_years": [2022, 2025], "excluded_validation_years": [2020, 2021],
                "assessment_kind": "retrospective_conditional_not_prospective_or_causal",
                "lag_selection": "minimum_pooled_rolling_origin_mse_2015_2019_minimum_3_folds",
                "benchmark": "seasonal_reference_plus_linear_trend_vs_same_plus_one_observed_climate_variable",
                "bootstrap_blocks_weeks": [4, 13, 26], "bootstrap_repetitions": 400,
                "acf_lags": ACF_LAGS, "acf_method": "unadjusted_calendar_covariance_over_variance_no_missing_compression",
                "estimated_assessments": len(estimated),
                "positive_mse_gain": int(estimated.relative_mse_gain.gt(0).sum()),
                "nominal_gain_interval_above_zero_block13": int(estimated.gain_lower_13.gt(0).sum()),
                "causal_effect": False}
    (output / "climate_robustness_metadata.json").write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8")
    return outputs


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--weekly", type=Path, default=OUT / "climate_weekly_regions.csv")
    parser.add_argument("--output", type=Path, default=OUT)
    args = parser.parse_args()
    generate_outputs(pd.read_csv(args.weekly, dtype={"region": str}, parse_dates=["inicio_semana"]), args.output)
