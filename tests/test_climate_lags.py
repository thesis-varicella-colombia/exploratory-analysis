"""Checks calendar alignment, missing-case weeks, and paired source comparison."""

import sys
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from analyze_climate_lags import (add_anomalies, annual_lag_correlations, build_panel,
                                 compare_sources, lag_correlations, region_weekly, thermal_floors,
                                 municipal_summary, MUNICIPAL_MIN_WEEKS_WITH_CASES, MUNICIPAL_MIN_PAIRS)


class ClimateLagTests(unittest.TestCase):
    def test_annual_lag_keeps_previous_year_exposure(self):
        frame = pd.DataFrame({
            "region": ["PISO_FRIO"] * 3, "period": ["2022-2025"] * 3,
            "ano_epidemiologico": [2022, 2023, 2023],
            "inicio_semana": pd.to_datetime(["2022-12-25", "2023-01-01", "2023-01-08"]),
            "log_rate_anomaly": [1., 2., 3.],
        })
        for variable in ["chirps", "era5", "humidity_relative", "humidity_specific", "temperature"]:
            frame[variable + "_anomaly"] = [10., 20., 30.]
        result = annual_lag_correlations(frame)
        selected = result.loc[result.period.eq("2023") & result.variable.eq("temperature")]
        counts = selected.set_index("lag_weeks").n_weeks
        self.assertEqual(counts[0], 2)
        self.assertEqual(counts[1], 2)
        self.assertEqual(counts[2], 1)
        self.assertEqual(selected.baseline_period.unique().tolist(), ["2022-2025"])

    def test_climate_calendar_keeps_week_without_notification(self):
        dates = pd.to_datetime(["2022-01-02", "2022-01-09"])
        climate = pd.DataFrame({
            "codigo_municipio": ["05001"] * 2,
            "ano_epidemiologico": [2022] * 2,
            "semana_epidemiologica": [1, 2],
            "inicio_semana": dates,
            "chirps": [1., 2.], "era5": [2., np.nan],
            "humidity_relative": [80., 81.], "humidity_specific": [10., 11.],
            "temperature": [23., 24.],
        })
        population = pd.DataFrame({"codigo_municipio": ["05001"],
                                   "ano_epidemiologico": [2022], "poblacion_total": [1000]})
        cases = climate.loc[[0], ["codigo_municipio", "ano_epidemiologico",
                                    "semana_epidemiologica"]].copy()
        cases["casos_total"] = 3
        # Another municipality establishes that week 2 was nationally observed,
        # even though it has no climate row in this fixture.
        cases = pd.concat([cases, pd.DataFrame({
            "codigo_municipio": ["11001"], "ano_epidemiologico": [2022],
            "semana_epidemiologica": [2], "casos_total": [1],
        })], ignore_index=True)
        result = build_panel(climate, population, cases)
        self.assertEqual(result.casos_total.tolist(), [3, 0])
        self.assertTrue(result.notification_week_observed.all())
        regional = region_weekly(result)
        self.assertEqual(regional.cases.tolist(), [3, 0])
        self.assertEqual(regional.rate.tolist(), [300, 0])
        result["thermal_floor"] = "PISO_TEMPLADO"
        comparison = compare_sources(result)
        national = comparison.loc[comparison.region.eq("CO")].iloc[0]
        self.assertEqual(national.paired_weeks, 1)
        self.assertEqual(national.era5_valid_pct, 50)
        self.assertEqual(national.temperature_valid_pct, 100)

    def test_national_gap_survives_regional_aggregation_and_anomalies(self):
        climate = pd.DataFrame({
            "codigo_municipio": ["05001", "05001", "05001", "05002"],
            "ano_epidemiologico": [2008, 2009, 2010, 2008],
            "semana_epidemiologica": [52] * 4,
            "inicio_semana": pd.to_datetime(["2008-12-21", "2009-12-27", "2010-12-26", "2008-12-21"]),
        })
        for variable in ["chirps", "era5", "humidity_relative", "humidity_specific", "temperature"]:
            climate[variable] = [1., 2., 3., 4.]
        population = climate[["codigo_municipio", "ano_epidemiologico"]].drop_duplicates()
        population["poblacion_total"] = 1000
        cases = climate.loc[[1, 2], ["codigo_municipio", "ano_epidemiologico", "semana_epidemiologica"]].copy()
        cases["casos_total"] = [2, 6]
        panel = build_panel(climate, population, cases)
        panel["thermal_floor"] = "PISO_FRIO"
        missing = panel.ano_epidemiologico.eq(2008)
        self.assertTrue(panel.loc[missing, "casos_total"].isna().all())
        self.assertFalse(panel.loc[missing, "notification_week_observed"].any())
        for region_column in [None, "department", "thermal_floor"]:
            weekly = region_weekly(panel, region_column)
            anomalies = add_anomalies(weekly)
            gap = anomalies.loc[anomalies.ano_epidemiologico.eq(2008)].iloc[0]
            self.assertTrue(pd.isna(gap.cases))
            self.assertTrue(pd.isna(gap.rate))
            self.assertTrue(pd.isna(gap.log_rate_anomaly))
            self.assertTrue(np.isfinite(gap.chirps_anomaly))
            # The missing outcome is excluded, while observed climate remains
            # available as an exposure and for the independent source comparison.
            expected_mean = (np.log1p(200.) + np.log1p(600.)) / 2
            observed = anomalies.loc[anomalies.ano_epidemiologico.eq(2009)].iloc[0]
            self.assertAlmostEqual(observed.log_rate_anomaly, np.log1p(200.) - expected_mean)
            correlations = lag_correlations(anomalies)
            counts = correlations.loc[correlations.variable.eq("chirps") & correlations.lag_weeks.eq(0), "n_weeks"]
            self.assertEqual(counts.tolist(), [2])
            annual = annual_lag_correlations(anomalies)
            gap_counts = annual.loc[annual.period.eq("2008") & annual.variable.eq("chirps"), "n_weeks"]
            self.assertTrue(gap_counts.eq(0).all())

    def test_lag_uses_exact_seven_day_calendar_and_no_future_exposure(self):
        dates = pd.to_datetime(["2022-01-02", "2022-01-09", "2022-01-23"])
        frame = pd.DataFrame({"region": ["PISO_FRIO"] * 3, "period": ["2022-2025"] * 3,
                              "inicio_semana": dates, "log_rate_anomaly": [1., 2., 3.]})
        for variable in ["chirps", "era5", "humidity_relative", "humidity_specific", "temperature"]:
            frame[variable + "_anomaly"] = [10., 20., 30.]
        result = lag_correlations(frame)
        counts = result.loc[result.variable.eq("chirps")].set_index("lag_weeks").n_weeks
        self.assertEqual(counts.to_dict(), {0: 3, 1: 1, 2: 1, 3: 1, 4: 0})
        temperature_counts = result.loc[result.variable.eq("temperature")].set_index("lag_weeks").n_weeks
        self.assertEqual(temperature_counts.to_dict(), counts.to_dict())

    def test_thermal_floor_boundaries_and_baseline_requirement(self):
        panel = pd.DataFrame({
            "codigo_municipio": np.repeat(["1", "2", "3", "4"], 208),
            "ano_epidemiologico": [2015] * 832,
            "temperature": [17.99] * 208 + [18.] * 208 + [24.] * 208 + [24.01] * 207 + [np.nan],
        })
        floors = thermal_floors(panel).set_index("codigo_municipio")
        self.assertEqual(floors.loc["1", "thermal_floor"], "PISO_FRIO")
        self.assertEqual(floors.loc["2", "thermal_floor"], "PISO_TEMPLADO")
        self.assertEqual(floors.loc["3", "thermal_floor"], "PISO_TEMPLADO")
        self.assertTrue(pd.isna(floors.loc["4", "thermal_floor"]))
        non_floor = panel.iloc[:3].copy()
        non_floor["region"] = "CO"
        non_floor["period"] = "2015-2019"
        non_floor["inicio_semana"] = pd.date_range("2015-01-04", periods=3, freq="7D")
        non_floor["log_rate_anomaly"] = [1., 2., 3.]
        for variable in ["chirps", "era5", "humidity_relative", "humidity_specific", "temperature"]:
            non_floor[variable + "_anomaly"] = [1., 2., 3.]
        self.assertNotIn("temperature", lag_correlations(non_floor).variable.tolist())
        non_floor["region"] = "05"
        department = lag_correlations(non_floor)
        self.assertEqual(department.loc[department.variable.eq("temperature"), "lag_weeks"].tolist(),
                         [0, 1, 2, 3, 4])


class PublishedClimateGapTests(unittest.TestCase):
    def test_published_gap_and_corrected_prevaccination_correlations(self):
        directory = Path(__file__).resolve().parents[1] / "docs/data_processed"
        weekly = pd.read_csv(directory/"clima_rezagos/climate_weekly_regions.csv", dtype={"region": str})
        gap = weekly.ano_epidemiologico.eq(2008) & weekly.semana_epidemiologica.eq(52)
        self.assertEqual(int(gap.sum()), 37)
        self.assertTrue(weekly.loc[gap, ["cases", "rate", "log_rate", "log_rate_anomaly"]].isna().all().all())
        self.assertFalse(weekly.loc[gap, "notification_week_observed"].any())
        self.assertTrue(weekly.loc[~gap, "notification_week_observed"].all())
        # The earlier published coefficients remain available under their
        # original period-specific reference; the main view now uses 12 years.
        correlations = pd.read_csv(directory/"clima_rezagos/climate_lag_sensitivity.csv", dtype={"region": str})
        correlations = correlations.loc[correlations.reference.eq("period_reference")]
        for region, variable, expected in [("63", "chirps", .095876), ("CO", "era5", .026007)]:
            row = correlations.loc[
                correlations.region.eq(region) & correlations.period.eq("2008-2014")
                & correlations.variable.eq(variable) & correlations.lag_weeks.eq(4)
            ].iloc[0]
            self.assertAlmostEqual(row.pearson_r, expected, places=6)
            self.assertEqual(row.n_weeks, 358)

        main = pd.read_csv(directory/"clima_rezagos/climate_lag_correlations.csv", dtype={"region": str})
        self.assertEqual(main.reference.unique().tolist(), ["common_2008_2019"])
        annual = pd.read_csv(directory/"clima_rezagos/climate_lag_correlations_annual.csv", dtype={"region": str})
        self.assertEqual(annual.baseline_period.unique().tolist(), ["2008-2019"])
        pairs = annual.loc[annual.period.isin([2020, 2021]) & annual.lag_weeks.eq(0)].pivot(
            index=["region", "variable"], columns="period", values="pearson_r").dropna()
        self.assertTrue((pairs[2020] - pairs[2021]).abs().gt(1e-6).any())

    def test_municipal_summary_filters_noise_and_ranks_by_abs_pearson(self):
        # Four candidate rows: one robust strong, one robust weak, one strong but
        # too few weeks with cases, one strong but too few compared pairs.
        rows = pd.DataFrame([
            {"codigo_municipio": "05001", "period": "2015-2019", "variable": "temperature", "lag_weeks": 0,
             "n_weeks": 200, "pearson_r": 0.45, "spearman_r": 0.40,
             "weeks_with_cases": 120, "weeks_observed": 200, "department": "05"},
            {"codigo_municipio": "08001", "period": "2015-2019", "variable": "chirps", "lag_weeks": 1,
             "n_weeks": 200, "pearson_r": 0.12, "spearman_r": 0.10,
             "weeks_with_cases": 120, "weeks_observed": 200, "department": "08"},
            {"codigo_municipio": "11001", "period": "2015-2019", "variable": "era5", "lag_weeks": 2,
             "n_weeks": 200, "pearson_r": 0.90, "spearman_r": 0.80,
             "weeks_with_cases": MUNICIPAL_MIN_WEEKS_WITH_CASES - 1, "weeks_observed": 200, "department": "11"},
            {"codigo_municipio": "13001", "period": "2015-2019", "variable": "era5", "lag_weeks": 3,
             "n_weeks": MUNICIPAL_MIN_PAIRS - 1, "pearson_r": 0.95, "spearman_r": 0.85,
             "weeks_with_cases": 120, "weeks_observed": 120, "department": "13"},
        ])
        result = municipal_summary(rows, names={"05001": "MEDELLÍN", "08001": "BARRANQUILLA"})
        # Only the two robust municipalities survive; the noisy strong ones are dropped.
        self.assertEqual(set(result.codigo_municipio), {"05001", "08001"})
        # Ranked by absolute Pearson (strong robust first).
        self.assertEqual(result.codigo_municipio.tolist(), ["05001", "08001"])
        self.assertEqual(result.iloc[0]["name"], "MEDELLÍN")

    def test_municipal_summary_keeps_strongest_per_municipality_period(self):
        rows = pd.DataFrame([
            {"codigo_municipio": "05001", "period": "2015-2019", "variable": "temperature", "lag_weeks": 0,
             "n_weeks": 200, "pearson_r": 0.20, "spearman_r": 0.18,
             "weeks_with_cases": 120, "weeks_observed": 200, "department": "05"},
            {"codigo_municipio": "05001", "period": "2015-2019", "variable": "era5", "lag_weeks": 4,
             "n_weeks": 200, "pearson_r": -0.38, "spearman_r": -0.30,
             "weeks_with_cases": 120, "weeks_observed": 200, "department": "05"},
        ])
        result = municipal_summary(rows)
        self.assertEqual(len(result), 1)
        self.assertAlmostEqual(result.iloc[0].pearson_r, -0.38, places=6)  # larger |r| wins


if __name__ == "__main__":
    unittest.main()
