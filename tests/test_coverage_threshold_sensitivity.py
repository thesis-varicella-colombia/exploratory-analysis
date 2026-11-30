"""Threshold scenarios keep a fixed valid universe and continuous association."""
import sys
import unittest
from pathlib import Path
import numpy as np
import pandas as pd

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from analyze_coverage_threshold_sensitivity import threshold_summary,context_sensitivity


class CoverageThresholdSensitivityTests(unittest.TestCase):
    def fixture(self):
        rows=[]
        for i,value in enumerate([80,90,92.89999999999999,95]):
            row=dict(period='2022-2025',code=f'{i+1:05d}',sir_period=1.2+i*.1,
                coverage_years_expected=4,cluster_nominal='HH',cluster_fdr='NS')
            for dose in ['first_dose','booster']:
                row[f'coverage_{dose}_valid_mean']=value;row[f'coverage_{dose}_valid_years']=4
            rows.append(row)
        return pd.DataFrame(rows)

    def test_equal_threshold_is_high_and_csv_precision_is_respected(self):
        result=threshold_summary(self.fixture());rows=result[result.dose.eq('booster')]
        self.assertEqual(rows.below_cutoff.tolist(),[0,1,2,3])
        self.assertEqual(rows.hh_nominal.tolist(),[0,1,2,3])
        self.assertTrue(rows.eligible.eq(4).all())
        np.testing.assert_allclose(rows.continuous_spearman,1)
        self.assertTrue(pd.isna(rows.iloc[0].sir_high_below_pct))

    def test_invalid_coverage_does_not_enter_any_cutoff(self):
        fixture=self.fixture();fixture.loc[0,'coverage_booster_valid_years']=3
        result=threshold_summary(fixture);rows=result[result.dose.eq('booster')]
        self.assertTrue(rows.eligible.eq(3).all())
        self.assertEqual(rows.sir_high_below.tolist(),[0,0,1,2])

    def test_empty_hh_overlap_is_not_reported_as_perfect_agreement(self):
        fixture=self.fixture().assign(cluster_nominal='NS')
        self.assertTrue(threshold_summary(fixture).hh_jaccard_vs_92_9.isna().all())

    def test_real_recent_counts_and_continuous_reference(self):
        out=ROOT/'docs/data_processed'
        source=pd.read_csv(out/'sir_cobertura_lisa/sir_coverage_lisa_municipal_periods.csv',dtype={'code':str})
        result=threshold_summary(source)
        recent=result[result.period.eq('2022-2025')&result.dose.eq('booster')]
        self.assertEqual(len(result),20)
        self.assertEqual(recent.eligible.tolist(),[1102]*4)
        self.assertEqual(recent.sir_high_below.tolist(),[41,186,267,310])
        self.assertEqual(recent.hh_nominal.tolist(),[5,42,63,68])
        self.assertTrue(recent.hh_fdr.eq(0).all())
        self.assertEqual(recent.continuous_spearman.nunique(),1)
        self.assertAlmostEqual(recent.continuous_spearman.iloc[0],.18975469,places=7)
        for _,group in result.groupby(['period','dose']):
            self.assertEqual(group.eligible.nunique(),1)
            self.assertEqual(group.continuous_spearman.nunique(),1)
            self.assertTrue(group.below_cutoff.add(group.at_or_above_cutoff).eq(group.eligible).all())
            self.assertEqual((group.sir_high_below+group.sir_high_at_or_above).nunique(),1)

    def test_context_reference_matches_main_and_updated_delay_contrasts(self):
        out=ROOT/'docs/data_processed'
        context=pd.read_csv(out/'sir_cobertura_lisa/coverage_threshold_context_2022_2025.csv')
        baseline=pd.read_csv(out/'sir_cobertura_lisa/sir_lisa_followup_groups.csv')
        actual=context[context.cutoff.eq(92.9)].set_index('group').sort_index()
        expected=baseline.set_index('group').sort_index()
        self.assertEqual(actual.index.tolist(),expected.index.tolist())
        for field in ['municipalities','all_four_years_sir_ge_1','median_temperature_c','median_humidity_g_kg','median_delay_over_7_pct']:
            np.testing.assert_allclose(actual[field],expected[field],atol=1e-4,rtol=0)
        cut90=context[context.cutoff.eq(90)].set_index('group')
        self.assertLess(cut90.loc['triple_nominal','median_delay_over_7_pct'],cut90.loc['candidate_without_hh','median_delay_over_7_pct'])
        self.assertLess(actual.loc['triple_nominal','median_delay_over_7_pct'],actual.loc['candidate_without_hh','median_delay_over_7_pct'])


if __name__=='__main__':unittest.main()
