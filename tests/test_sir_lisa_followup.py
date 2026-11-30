"""Regression checks for the published annual spatial follow-up."""

import unittest
from pathlib import Path

import numpy as np
import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs/data_processed"


class SirLisaFollowupTests(unittest.TestCase):
    def test_annual_reference_and_fixed_groups(self):
        annual = pd.read_csv(
            OUTPUT/"sir_cobertura_lisa/sir_lisa_followup_annual_municipal.csv",
            dtype={"code": str},
        )
        self.assertEqual(len(annual), 1102 * 4)
        self.assertEqual(annual.groupby("year").code.nunique().to_dict(), {
            2022: 1102, 2023: 1102, 2024: 1102, 2025: 1102,
        })
        for year, selected in annual.groupby("year"):
            np.testing.assert_allclose(
                selected.observed_known_age.sum(),
                selected.expected_annual.sum(),
                rtol=1e-9,
                err_msg=f"Annual age reference does not reconcile in {year}",
            )
            np.testing.assert_array_equal(
                selected.observed_all_ages,
                selected.reporting_case_count,
            )
        groups = annual.groupby("group").code.nunique().to_dict()
        self.assertEqual(groups["triple_nominal"], 63)
        self.assertEqual(groups["candidate_without_hh"], 204)
        self.assertEqual(groups["high_coverage_high_sir"], 90)
        target = annual.loc[annual.group == "triple_nominal"]
        annual_counts = target.groupby("year").agg(
            sir=("sir_annual", lambda values: int(values.ge(1).sum())),
            joint=("annual_joint", "sum"),
        )
        self.assertEqual(annual_counts.sir.to_dict(), {
            2022: 50, 2023: 44, 2024: 47, 2025: 47,
        })
        self.assertEqual(annual_counts.joint.to_dict(), {
            2022: 34, 2023: 35, 2024: 26, 2025: 32,
        })
        self.assertEqual(int(target.groupby("code").sir_annual.apply(
            lambda values: values.ge(1).all()
        ).sum()), 24)

    def test_climate_completeness_and_annual_moran(self):
        annual = pd.read_csv(
            OUTPUT/"sir_cobertura_lisa/sir_lisa_followup_annual_municipal.csv",
            dtype={"code": str},
        )
        target = annual.loc[annual.group == "triple_nominal"]
        self.assertEqual(int(target.climate_complete.sum()), 248)
        moran = pd.read_csv(OUTPUT/"sir_cobertura_lisa/sir_lisa_followup_moran_annual.csv")
        self.assertEqual(moran.year.tolist(), [2022, 2023, 2024, 2025])
        self.assertTrue((moran.global_i > 0).all())
        self.assertTrue((moran.p_positive <= 0.0303).all())


if __name__ == "__main__":
    unittest.main()
