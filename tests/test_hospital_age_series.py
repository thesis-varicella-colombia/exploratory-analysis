"""Verify age conversion, epidemiological year boundaries, and published totals."""

import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from generate_hospital_age_series import age_group, epidemiological_year


class HospitalAgeSeriesTests(unittest.TestCase):
    def test_age_units_and_week_one_year(self):
        ages = pd.Series(["11", "11", "6", "0", "50"])
        units = pd.Series(["2", "1", "3", "0", "1"])
        self.assertEqual(age_group(ages, units).tolist(),
                         ["under_1", "5_14", "under_1", "unknown", "50_plus"])
        dates = pd.to_datetime(["2024-12-28", "2024-12-29",
                                "2025-12-28", "2026-01-04"])
        self.assertEqual(epidemiological_year(pd.Series(dates)).tolist(),
                         [2024, 2025, 2025, 2026])

    def test_published_age_totals_match_all_ages(self):
        panel = pd.read_csv(ROOT / "docs/data_processed/analisis_secundarios/secondary_hospital_age_2008_2025.csv")
        annual = pd.read_csv(ROOT / "docs/data_processed/analisis_secundarios/secondary_annual_2008_2025.csv")
        self.assertEqual(len(panel), 18 * 7)
        all_ages = panel.loc[panel.age_group.eq("all")]
        merged = all_ages.merge(annual, on="year", validate="one_to_one")
        self.assertTrue(merged.hospitalizations.eq(merged.casos_hospitalizados).all())
        self.assertTrue(merged.deaths.eq(merged.casos_fallecidos).all())
        self.assertTrue(merged.cases.eq(merged.casos_total).all())
        self.assertTrue(merged.population.eq(merged.poblacion_total).all())
        self.assertTrue((merged.hospitalizations_per_100k
                         - merged.hospitalizaciones_por_100k).abs().lt(0.000001).all())
        self.assertTrue((merged.hospitalizations_per_100_cases
                         - merged.hospitalizaciones_por_100_casos).abs().lt(0.000001).all())
        self.assertTrue((merged.deaths_per_100k
                         - merged.fallecimientos_por_100k).abs().lt(0.000001).all())
        self.assertTrue((merged.deaths_per_100_cases
                         - merged.fallecimientos_por_100_casos).abs().lt(0.000001).all())
        detail = panel.loc[panel.age_group.ne("all")].groupby("year")[["hospitalizations", "deaths", "cases"]].sum()
        self.assertTrue(detail.hospitalizations.eq(all_ages.set_index("year").hospitalizations).all())
        self.assertTrue(detail.deaths.eq(all_ages.set_index("year").deaths).all())
        self.assertTrue(detail.cases.eq(all_ages.set_index("year").cases).all())
        self.assertTrue(panel.loc[panel.age_group.eq("unknown"), "population"].isna().all())


if __name__ == "__main__":
    unittest.main()
