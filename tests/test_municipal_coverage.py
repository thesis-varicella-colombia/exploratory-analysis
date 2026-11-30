"""Shared territorial joins and identical threshold decisions before/after CSV."""
import io
import json
import subprocess
import sys
import unittest
from pathlib import Path
import numpy as np
import pandas as pd

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from municipal_coverage import (normalize_codes,harmonize_coverage,coverage_at_least,coverage_below,canonical_coverage)
from generate_sir_coverage_panel import build_panel,classify_quadrants


class MunicipalCoverageTests(unittest.TestCase):
    def test_code_normalization_handles_bogota_and_preserves_missing(self):
        codes=normalize_codes(pd.Series(['11','11.0','00011','11001','05001','94663',None]))
        self.assertEqual(codes.iloc[:6].tolist(),['11001','11001','11001','11001','05001','94343'])
        self.assertTrue(pd.isna(codes.iloc[6]))

    def test_historical_records_merge_using_pai_target_weights(self):
        source=pd.DataFrame({'DIVIPOLA':['94343','94663'],'anio':[2022,2022],
            'varicela_un_anio_dosis_unica':[10,20],'%_varicela_un_anio_dosis_unica':[50,120],'meta_pob_1_anio':[40,10]})
        row=harmonize_coverage(source).iloc[0]
        self.assertEqual(row.DIVIPOLA,'94343');self.assertEqual(row.anio,2022)
        self.assertEqual(row.varicela_un_anio_dosis_unica,30)
        self.assertEqual(row.meta_pob_1_anio,50)
        self.assertEqual(row['%_varicela_un_anio_dosis_unica'],64)
        source.loc[1,'%_varicela_un_anio_dosis_unica']=np.nan
        self.assertTrue(pd.isna(harmonize_coverage(source).iloc[0]['%_varicela_un_anio_dosis_unica']))

    def test_bogota_four_years_and_original_analysis_year_are_retained(self):
        source=pd.DataFrame({'DIVIPOLA':['11001']*3+['11'],'anio':[2022,2023,2024,2025],
            '%_varicela_un_anio_dosis_unica':[80]*4,'%_varicela_cinco_anios_refuerzo':[92.9]*4})
        sir=pd.DataFrame({'period':['2022-2025'],'code':['11001'],'sir_period':[1.2],'sir_pre':[.5]})
        panel=build_panel(sir,source)
        self.assertEqual(panel.iloc[0].coverage_booster_valid_years,4)
        self.assertEqual(panel.iloc[0].coverage_booster_valid_mean,92.9)
        eligible,_=classify_quadrants(panel,92.9,dose='booster')
        self.assertTrue(eligible.iloc[0].coverage_above_threshold)
        exported=pd.read_csv(io.StringIO(panel.to_csv(index=False,float_format='%.8f')),dtype={'code':str})
        after,_=classify_quadrants(exported,92.9,dose='booster')
        self.assertEqual(eligible.coverage_above_threshold.tolist(),after.coverage_above_threshold.tolist())

    def test_eight_decimal_comparison_preserves_real_differences(self):
        values=pd.Series([92.89999999999999,92.9,92.90000000000001,92.899999996,92.89999999,92.6999,np.nan])
        self.assertEqual(coverage_at_least(values,92.9).tolist(),[True,True,True,True,False,False,False])
        self.assertEqual(coverage_below(values,92.9).tolist(),[False,False,False,False,True,True,False])
        self.assertEqual(canonical_coverage(values).iloc[0],92.9)

    def test_all_products_agree_for_bogota_and_threshold_municipality(self):
        base=ROOT/'docs/data_processed'
        panel=pd.read_csv(base/'anomalias_cobertura/age_standardized_sir_coverage_periods.csv',dtype={'code':str})
        row=panel.loc[panel.code.eq('11001')&panel.period.eq('2022-2025')].iloc[0]
        self.assertEqual(row.coverage_years_available,4)
        self.assertEqual(row.coverage_booster_valid_mean,82.325)
        at_cut=panel.loc[panel.code.eq('08137')&panel.period.eq('2022-2025')].iloc[0]
        self.assertEqual(at_cut.coverage_booster_valid_mean,92.7)
        self.assertFalse(coverage_at_least(at_cut.coverage_booster_valid_mean,92.9))
        annual=pd.read_csv(base/'sir_cobertura_lisa/sir_lisa_followup_annual_municipal.csv',dtype={'code':str})
        comparison=pd.read_csv(base/'cobertura_vacunacion/vaccine_coverage_comparison.csv',dtype={'code':str})
        comparison=comparison.loc[comparison.dose.eq('booster')]
        joined=annual.merge(comparison,on=['code','year'],validate='one_to_one')
        np.testing.assert_allclose(joined.booster_coverage_lagged,joined.administrative_coverage_pct,atol=1e-6,rtol=0,equal_nan=True)
        recent=joined[joined.code.eq('11001')]
        self.assertEqual(recent.group.unique().tolist(),['candidate_without_hh'])
        self.assertTrue(recent.booster_coverage_valid.all())

    def test_python_and_browser_classifications_match_at_multiple_thresholds(self):
        javascript = r'''
const fs=require('node:fs'),vm=require('node:vm');
const nodes={'#anomaly-period':{value:''},'#anomaly-dose':{value:''},'#anomaly-pc':{value:''}};
const context=vm.createContext({Intl,document:{querySelector:id=>nodes[id]}});
vm.runInContext(fs.readFileSync('docs/anomalies.js','utf8').replace(/\nloadAnomalyMatrix\(\);\s*$/,''),context);
const rows=context.parseAnomalyCsv(fs.readFileSync('docs/data_processed/anomalias_cobertura/age_standardized_sir_coverage_periods.csv','utf8'));
const result={};
for(const period of ['2015-2019','2020-2021','2022-2025'])for(const dose of ['first_dose','booster'])for(const cut of [80,92.9,92.89999999999999,95]){
  nodes['#anomaly-period'].value=period;nodes['#anomaly-dose'].value=dose;nodes['#anomaly-pc'].value=String(cut);
  const state=context.getAnomalyState(rows);
  result[`${period}/${dose}/${cut}`]=Object.fromEntries(state.eligible.map(row=>[row.code,context.anomalyClass(row,state).startsWith('high_')]));
}
process.stdout.write(JSON.stringify(result));
'''
        result=subprocess.run(['node','-e',javascript],cwd=ROOT,check=True,capture_output=True,text=True)
        actual=json.loads(result.stdout)
        panel=pd.read_csv(ROOT/'docs/data_processed/anomalias_cobertura/age_standardized_sir_coverage_periods.csv',dtype={'code':str})
        for key, browser in actual.items():
            period,dose,threshold=key.split('/')
            eligible,_=classify_quadrants(panel,float(threshold),dose=dose)
            eligible=eligible.loc[eligible.period.eq(period)]
            expected=dict(zip(eligible.code,eligible.coverage_above_threshold))
            self.assertEqual(browser,expected,key)


if __name__=='__main__':unittest.main()
