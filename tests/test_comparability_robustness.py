"""Checks of common weights, spatial baseline, circular time and daily Rt rules."""
import sys
import unittest
from pathlib import Path
import numpy as np
import pandas as pd
from scipy.stats import gamma

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from analyze_comparable_incidence import calculate,reference_weights,AGE_GROUPS
from analyze_spatial_seasonal_sensitivity import circular_distance,smooth_phase,circular_linear
from analyze_rt_information import assess,longest_run


class ComparabilityRobustnessTests(unittest.TestCase):
    def panel(self):
        rows=[]
        for year in range(2008,2026):
            pop=np.array([10]*5 if year<2015 else [100,100,100,10,10])
            counts=pop*np.arange(1,6)/10
            row=dict(codigo_municipio='05001',ano_epidemiologico=year,casos_total=counts.sum(),casos_edad_desconocida=0)
            for age,p,c in zip(AGE_GROUPS,pop,counts):row['population_'+age]=p;row['observed_'+age]=c
            rows.append(row)
        return pd.DataFrame(rows)

    def test_fixed_weights_remove_changes_due_only_to_age_composition(self):
        panel=self.panel();result,w,alt=calculate(panel)
        municipal=result[result.code.eq('05001')]
        np.testing.assert_allclose(municipal.adjusted_pre_weights,30000)
        np.testing.assert_allclose(municipal.ratio_to_pre,1)
        self.assertGreater(municipal.crude_all_age.max(),municipal.crude_all_age.min())
        self.assertAlmostEqual(w.sum(),1);self.assertAlmostEqual(alt.sum(),1)
        changed=panel.copy();changed.loc[changed.ano_epidemiologico.ge(2015),'population_under_1']*=100
        np.testing.assert_array_equal(w,reference_weights(changed,range(2008,2015)))

    def test_zero_baseline_has_no_ratio_but_keeps_difference(self):
        panel=self.panel();early=panel.ano_epidemiologico.le(2014)
        panel.loc[early,['casos_total',*['observed_'+g for g in AGE_GROUPS]]]=0
        result,_,_=calculate(panel)
        self.assertTrue(result.ratio_to_pre.isna().all())
        self.assertTrue(result.loc[result.horizon.eq('2022-2025'),'difference_from_pre'].gt(0).all())

    def test_circular_distance_and_association_respect_year_boundary(self):
        np.testing.assert_equal(circular_distance([52,1,10],[1,52,36]),[1,1,26])
        values=3+np.cos(2*np.pi*np.arange(52)/52)
        for width in [3,5,9]:self.assertEqual(smooth_phase(values,width)[0],1)
        self.assertTrue(np.isnan(smooth_phase(np.ones(52),5)[0]))
        weeks=np.array([1,5,15,25,38,48]);lat=np.array([9,7,3,-1,2,8])
        a=circular_linear(lat,weeks);b=circular_linear(lat,(weeks+15-1)%52+1)
        self.assertAlmostEqual(a,b)
        self.assertGreaterEqual(a,0);self.assertLessEqual(a,1)

    def test_published_five_week_baseline_and_eight_neighbor_baseline_match(self):
        out=ROOT/'docs/data_processed'
        seasonal=pd.read_csv(out/'estacionalidad/seasonal_sensitivity_departments.csv',dtype={'department_code':str})
        base=pd.read_csv(out/'estacionalidad/department_phase_2008_2025.csv',dtype={'department_code':str})
        joined=seasonal[seasonal.width.eq(5)].merge(base,left_on=['horizon','department_code'],right_on=['period','department_code'],validate='one_to_one')
        self.assertEqual(len(joined),len(base))
        np.testing.assert_allclose(joined.peak_week_x,joined.peak_week_y)
        np.testing.assert_allclose(joined.amplitude,joined.amplitude_per_100k,atol=1e-8)
        spatial=pd.read_csv(out/'heterogeneidad_espacial/spatial_sensitivity.csv')
        baseline=pd.read_csv(out/'heterogeneidad_espacial/moran_global_periods.csv')
        actual=spatial[spatial.neighbors.eq(8)].set_index('period').sort_index()
        baseline=baseline.set_index('period').sort_index()
        np.testing.assert_array_equal(actual.global_i,baseline.global_i)
        np.testing.assert_array_equal(actual.hh_fdr,baseline.hh_fdr)

    def test_rt_precision_uses_original_intervals_and_prior_contribution(self):
        dates=[f'2025-01-{i:02d}' for i in range(1,7)]
        cases=np.array([99,20,99,99,0,99],float);shape=1+cases
        data={'rt':[1]*6,'rt_lower_95':gamma.ppf(.025,a=shape,scale=1/shape).tolist(),
              'rt_upper_95':gamma.ppf(.975,a=shape,scale=1/shape).tolist(),'window_cases':cases.tolist()}
        calendar={'date':dates,'year':[2025]*6,'missing_week':[False,False,True,False,False,False]}
        result=pd.DataFrame(assess(data,calendar));recent=result[result.period.eq('2022-2025')].set_index('width_limit')
        self.assertEqual(recent.loc[.5,'information_days'],3)
        self.assertEqual(recent.loc[1,'information_days'],4)
        self.assertEqual(recent.loc[1,'observed_days'],5)
        self.assertEqual(longest_run([True,True,False,True,False,True],dates)['days'],2)
        # A spuriously narrow interval with zero cases must still fail the prior rule.
        data['rt_lower_95'][4]=.99;data['rt_upper_95'][4]=1.01
        actual=pd.DataFrame(assess(data,calendar))
        self.assertEqual(actual.loc[actual.period.eq('2022-2025')&actual.width_limit.eq(1),'information_days'].iloc[0],4)


if __name__=='__main__':unittest.main()
