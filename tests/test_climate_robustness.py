"""Calendar fidelity, reference freezing and temporal-assessment leakage checks."""
import sys
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from analyze_climate_lags import CLIMATE, add_anomalies
from analyze_climate_robustness import (apply_reference, block_gain_interval, calendar_acf,
    detrended_values, fit_seasonal_reference, prepare_weekly, temporal_validation)
from rt_daily_sivigila import week_one_start


def fixture():
    rows = []
    rng = np.random.default_rng(17)
    for year in range(2008, 2026):
        for week in range(1, 53):
            rows.append((year, week, pd.Timestamp(week_one_start(year)) + pd.Timedelta(weeks=week - 1)))
    data = pd.DataFrame(rows, columns=["ano_epidemiologico", "semana_epidemiologica", "inicio_semana"])
    data["region"] = "PISO_FRIO"
    weather = rng.normal(size=len(data))
    seasonal = np.sin(2 * np.pi * data.semana_epidemiologica / 52)
    log_rate = 2 + .0003 * np.arange(len(data)) + .2 * np.roll(weather, 2) + .15 * seasonal
    data["rate"] = np.expm1(log_rate)
    data["cases"] = 100 * data.rate
    data["notification_week_observed"] = True
    for index, variable in enumerate(CLIMATE):
        data[variable] = 10 + weather + seasonal + index
    return prepare_weekly(data)


class ClimateRobustnessTests(unittest.TestCase):
    def test_common_reference_is_frozen_and_gap_kept(self):
        data = fixture()
        gap = data.ano_epidemiologico.eq(2008) & data.semana_epidemiologica.eq(52)
        data.loc[gap, ["rate", "log_rate"]] = np.nan
        baseline = fit_seasonal_reference(data, range(2008, 2020), 8)
        modified = data.copy()
        modified.loc[modified.ano_epidemiologico.ge(2020), ["log_rate", *CLIMATE]] += 10000
        pd.testing.assert_frame_equal(baseline, fit_seasonal_reference(modified, range(2008, 2020), 8))
        result = apply_reference(data, baseline)
        self.assertTrue(result.loc[gap, "log_rate_anomaly"].isna().all())
        self.assertTrue(result.loc[gap, "chirps_anomaly"].notna().all())
        week52 = baseline.loc[baseline.semana_epidemiologica.eq(52)].iloc[0]
        self.assertEqual(week52.log_rate_reference_years, 11)
        self.assertEqual(week52.chirps_reference_years, 12)
        insufficient = fit_seasonal_reference(data, [2008, 2009], 8)
        self.assertTrue(insufficient.log_rate_baseline.isna().all())

    def test_two_year_reference_identity_is_not_forced_by_common_reference(self):
        data = fixture()
        common = apply_reference(data, fit_seasonal_reference(data, range(2008, 2020), 8))
        legacy = add_anomalies(data)
        selected = legacy.loc[legacy.ano_epidemiologico.isin([2020, 2021])]
        a = selected.loc[selected.ano_epidemiologico.eq(2020), "chirps_anomaly"].to_numpy()
        b = selected.loc[selected.ano_epidemiologico.eq(2021), "chirps_anomaly"].to_numpy()
        np.testing.assert_allclose(a, -b, atol=1e-12)
        selected = common.loc[common.ano_epidemiologico.isin([2020, 2021])]
        a = selected.loc[selected.ano_epidemiologico.eq(2020), "chirps_anomaly"].to_numpy()
        b = selected.loc[selected.ano_epidemiologico.eq(2021), "chirps_anomaly"].to_numpy()
        self.assertGreater(np.abs(a + b).max(), .01)

    def test_trend_uses_real_dates_and_calendar_acf_does_not_close_gaps(self):
        dates = pd.date_range("2008-01-01", periods=40, freq="7D")
        t = (dates - dates[0]).days / 365.25
        values = 3 + 2 * t
        residuals, slope = detrended_values(dates, values)
        self.assertAlmostEqual(slope, 2)
        np.testing.assert_allclose(residuals, 0, atol=1e-10)
        acf, n = calendar_acf(dates[:4], [1, 2, 3, 4], 1, min_pairs=1)
        self.assertAlmostEqual(acf, .25)
        self.assertEqual(n, 3)
        _, n = calendar_acf(dates[[0, 1, 3]], [1, 2, 3], 1, min_pairs=1)
        self.assertEqual(n, 1)

    def test_bootstrap_uses_paired_contiguous_blocks(self):
        dates = pd.to_datetime(["2022-01-02", "2022-01-09", "2022-01-23", "2022-01-30"])
        low, high, starts = block_gain_interval(dates, [1] * 4, [.5] * 4, 2, 11, repetitions=50)
        self.assertEqual(starts, 2)
        self.assertAlmostEqual(low, .5)
        self.assertAlmostEqual(high, .5)

    def test_assessment_never_changes_reference_lag_selection_or_coefficients(self):
        data = fixture()
        # One climate variable is enough for the leakage assertion.
        for variable in list(CLIMATE)[1:]:
            data[variable] = np.nan
        before = temporal_validation(data).set_index("variable")
        changed = data.copy()
        future = changed.ano_epidemiologico.ge(2020)
        changed.loc[future, "log_rate"] += 4
        changed.loc[future, "chirps"] *= 3
        after = temporal_validation(changed).set_index("variable")
        fields = ["selected_lag", "cv_mse", "cv_pairs", "cv_folds", "baseline_intercept", "baseline_trend",
                  "climate_intercept", "climate_trend", "climate_coefficient"]
        pd.testing.assert_series_equal(before.loc["chirps", fields], after.loc["chirps", fields])
        self.assertEqual(before.loc["chirps", "status"], "estimated")
        self.assertEqual(before.loc["chirps", "selected_lag"], 2)
        self.assertNotEqual(before.loc["chirps", "climate_rmse"], after.loc["chirps", "climate_rmse"])


if __name__ == "__main__":
    unittest.main()
