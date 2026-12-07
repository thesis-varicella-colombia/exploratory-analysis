"""Checks denominator choices and completeness of secondary EDA outputs."""

import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from generate_secondary_analysis import BREAKDOWN, CASE_COLUMNS, build_annual, build_breakdown


class SecondaryAnalysisTests(unittest.TestCase):
    def test_rates_and_delay_categories_use_distinct_denominators(self):
        values = {column: 0 for column in CASE_COLUMNS if column != "ano_epidemiologico"}
        values.update(casos_total=100, casos_hospitalizados=10,
                      casos_fallecidos=2, casos_condicion_desconocida=1,
                      casos_cabecera=50, casos_centro_poblado=20, casos_rural=30,
                      casos_notificados_mismo_dia=10, casos_notificados_1_3_dias=20,
                      casos_notificados_4_7_dias=30, casos_notificados_mas_7_dias=30,
                      casos_sin_fecha_para_demora=10)
        cases = pd.DataFrame([{"year": 2025, **values}])
        population = pd.DataFrame([{"year": 2025, "poblacion_total": 1000,
                                    "poblacion_cabecera": 600, "poblacion_rural": 400}])
        row = build_annual(cases, population).iloc[0]
        self.assertEqual(row.hospitalizaciones_por_100k, 1000)
        self.assertEqual(row.hospitalizaciones_por_100_casos, 10)
        self.assertEqual(row.casos_hospitalizados, 10)
        self.assertEqual(row.casos_fallecidos, 2)
        self.assertEqual(row.fallecimientos_por_100k, 200)
        self.assertEqual(row.fallecimientos_por_100_casos, 2)
        self.assertAlmostEqual(row.incidencia_cabecera_100k, 50 / 600 * 100_000)
        self.assertEqual(row.incidencia_rural_100k, 50 / 400 * 100_000)
        self.assertEqual(row.demora_sin_fecha_o_inversa_pct, 10)
        self.assertEqual(row.demora_fecha_valida_pct, 90)
        breakdown = build_breakdown(cases)
        self.assertEqual(set(breakdown.dimension), set(BREAKDOWN))
        self.assertTrue((breakdown.share_of_all_pct <= 100).all())

    def test_pre_2018_empty_source_and_stratum_are_missing_not_zero(self):
        values = {column: 0 for column in CASE_COLUMNS if column != "ano_epidemiologico"}
        values["casos_total"] = 10
        rows = build_breakdown(pd.DataFrame([{"year": 2017, **values}]))
        missing = rows.loc[rows.dimension.isin(
            ["Fuente de notificación", "Estrato socioeconómico"])]
        self.assertTrue(missing.notifications.isna().all())
        self.assertTrue((~missing.available).all())

    def test_published_counts_match_annual_notifications(self):
        secondary = pd.read_csv(ROOT / "docs/data_processed/analisis_secundarios/secondary_annual_2008_2025.csv")
        annual = pd.read_csv(ROOT / "docs/data_processed/varicela_totales_por_anio/annual_series_2007_2025.csv")
        merged = secondary.merge(annual[["year", "notifications"]], on="year", validate="one_to_one")
        self.assertEqual(len(merged), 18)
        self.assertTrue(merged.casos_total.eq(merged.notifications).all())
        self.assertEqual(int(secondary.loc[secondary.year.eq(2025), "casos_fallecidos"].iloc[0]), 12)
        self.assertAlmostEqual(
            float(secondary.loc[secondary.year.eq(2013), "demora_sin_fecha_o_inversa_pct"].iloc[0]),
            58.7266, places=3,
        )
        breakdown = pd.read_csv(ROOT / "docs/data_processed/analisis_secundarios/secondary_breakdown_2008_2025.csv")
        self.assertTrue(breakdown.loc[
            breakdown.year.lt(2018) & breakdown.dimension.eq("Fuente de notificación"),
            "notifications"].isna().all())


if __name__ == "__main__":
    unittest.main()
