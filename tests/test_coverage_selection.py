"""Coverage exclusions partition the EDA, not the outcome panel for modeling."""
import sys
import unittest
from pathlib import Path
import numpy as np
import pandas as pd

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from analyze_coverage_selection import selection_summary,annual_coverage_inputs


class CoverageSelectionTests(unittest.TestCase):
    def test_invalid_period_mean_cannot_hide_above_100_years(self):
        rows=[]
        for i,(years,above) in enumerate([(4,0),(4,1),(3,0)]):
            row=dict(period='2022-2025',code=f'{i+1:05d}',sir_period=1.2,coverage_years_expected=4,
                population_years_total=100*(i+1),observed_all_ages=10*(i+1))
            for dose in ['first_dose','booster']:
                row[f'coverage_{dose}_valid_years']=years;row[f'coverage_{dose}_above_100_years']=above;row[f'coverage_{dose}_valid_mean']=90
            rows.append(row)
        summary=selection_summary(pd.DataFrame(rows));group=summary[summary.dose.eq('booster')].set_index('selection_group')
        self.assertEqual(group.municipalities.tolist(),[1,1,1])
        self.assertEqual(group.loc['included_capped','population_years'],200)
        self.assertEqual(group.loc['excluded_other','population_years'],300)
        self.assertEqual(group.population_years.sum(),600)

    def test_annual_preparation_keeps_rows_and_valid_zero_with_annual_cap(self):
        keys=pd.DataFrame({'code':['05001']*3,'year':[2023,2024,2025]})
        source=pd.DataFrame({'DIVIPOLA':['05001']*2,'anio':[2024,2025],
            '%_varicela_un_anio_dosis_unica':[110,0],'%_varicela_cinco_anios_refuerzo':[np.nan,95]})
        result=annual_coverage_inputs(keys,source).set_index('year')
        self.assertEqual(len(result),len(keys))
        self.assertEqual(result.loc[2024,'first_dose_admin_recorded_pct'],110)
        self.assertEqual(result.loc[2024,'first_dose_admin_usable_pct'],100)
        self.assertEqual(result.loc[2024,'first_dose_admin_status'],'capped_at_100')
        self.assertEqual(result.loc[2025,'first_dose_admin_usable_pct'],0)
        self.assertEqual(result.loc[2025,'first_dose_admin_status'],'valid')
        self.assertEqual(result.loc[2023,'first_dose_admin_status'],'outside_source_years')
        self.assertFalse(result.loc[2023,'coverage_record_present'])
        self.assertEqual(result.loc[2024,'booster_admin_status'],'missing_percentage')

    def test_published_percentages_reconcile_to_same_panel(self):
        out=ROOT/'docs/data_processed';summary=pd.read_csv(out/'sir_cobertura_lisa/coverage_selection_summary.csv')
        self.assertEqual(len(summary),15)
        for _,group in summary.groupby(['period','dose']):
            self.assertEqual(group.municipalities.sum(),group.total_municipalities.iloc[0])
            self.assertAlmostEqual(group.population_years.sum(),group.total_population_years.iloc[0])
            self.assertAlmostEqual(group.notifications.sum(),group.total_notifications.iloc[0])
            self.assertAlmostEqual(group.municipalities_pct.sum(),100,places=6)
            self.assertAlmostEqual(group.population_years_pct.sum(),100,places=6)
            self.assertAlmostEqual(group.notifications_pct.sum(),100,places=6)
        recent=summary[summary.period.eq('2022-2025')&summary.dose.eq('booster')].set_index('selection_group')
        self.assertEqual(recent.loc['included','municipalities'],628)
        self.assertEqual(recent.loc['included_capped','municipalities'],474)
        self.assertEqual(recent.loc['excluded_other','municipalities'],0)
        self.assertEqual(round(recent.loc['included_capped','population_years_pct'],1),16.2)
        self.assertEqual(round(recent.loc['included_capped','notifications_pct'],1),15.3)
        self.assertEqual(recent.loc['included','notifications'],91815)
        self.assertEqual(recent.loc['included_capped','notifications'],16630)

    def test_covariates_preserve_excluded_municipalities_and_their_good_years(self):
        data=pd.read_csv(ROOT/'docs/data_processed/sir_cobertura_lisa/coverage_model_covariates_annual.csv',dtype={'code':str})
        self.assertEqual(len(data),1102*18);self.assertEqual(data.code.nunique(),1102)
        self.assertFalse(data.duplicated(['code','year']).any())
        row=data[data.code.eq('94343')].set_index('year')
        self.assertEqual(row.loc[2025,'booster_admin_recorded_pct'],101.3)
        self.assertEqual(row.loc[2025,'booster_admin_usable_pct'],100)
        self.assertEqual(row.loc[2025,'booster_admin_status'],'capped_at_100')
        self.assertEqual(row.loc[2024,'booster_admin_usable_pct'],97.6)
        self.assertTrue(row.loc[2024,'booster_admin_usable'])
        self.assertEqual(row.loc[2018,'booster_admin_status'],'not_expected_before_2019')
        self.assertTrue(data.loc[data.year.lt(2016),'first_dose_admin_usable_pct'].isna().all())
        for dose in ['first_dose','booster']:
            valid=data[dose+'_admin_usable']
            self.assertTrue(data.loc[valid,dose+'_admin_usable_pct'].between(0,100).all())
            self.assertTrue(data.loc[~valid,dose+'_admin_usable_pct'].isna().all())


if __name__=='__main__':unittest.main()
