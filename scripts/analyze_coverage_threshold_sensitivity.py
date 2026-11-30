"""Brief sensitivity of administrative-coverage groups to illustrative cutoffs.

Use the same valid population and continuous association for every cutoff.
Never apply these thresholds to the new dose/reference-population ratio.
The main 92.9% groups and follow-up files are not modified by this sensitivity.
"""
from pathlib import Path
import json
import numpy as np
import pandas as pd
from scipy.stats import spearmanr
from generate_sir_coverage_panel import classify_quadrants
from generate_sir_lisa_followup import classify_period_groups,summarize_groups
from municipal_coverage import coverage_below

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/data_processed'
CUTS=(80.,90.,92.9,95.)
DOSES=('first_dose','booster')
REFERENCE=92.9


def threshold_summary(intersection):
    rows=[]
    for dose in DOSES:
        baseline,_=classify_quadrants(intersection,REFERENCE,dose=dose)
        reference_sets={period:set(group.loc[~group.coverage_above_threshold&group.sir_above_one&group.cluster_nominal.eq('HH'),'code']) for period,group in baseline.groupby('period')}
        for cut in CUTS:
            eligible,_=classify_quadrants(intersection,cut,dose=dose)
            for period,group in eligible.groupby('period',sort=True):
                column=f'coverage_{dose}_valid_mean'
                rho=float(spearmanr(group[column],group.sir_period).statistic) if len(group)>2 and group[column].nunique()>1 and group.sir_period.nunique()>1 else np.nan
                low=group.loc[~group.coverage_above_threshold];high=group.loc[group.coverage_above_threshold]
                candidate=low.loc[low.sir_above_one];hh=candidate.loc[candidate.cluster_nominal.eq('HH')]
                selected=set(hh.code);ref=reference_sets.get(period,set());union=selected|ref
                rows.append(dict(period=period,dose=dose,cutoff=cut,eligible=len(group),
                    below_cutoff=len(low),sir_high_below=int(low.sir_above_one.sum()),
                    sir_high_below_pct=100*low.sir_above_one.mean() if len(low) else np.nan,
                    at_or_above_cutoff=len(high),sir_high_at_or_above=int(high.sir_above_one.sum()),
                    sir_high_at_or_above_pct=100*high.sir_above_one.mean() if len(high) else np.nan,
                    hh_nominal=len(hh),hh_fdr=int(candidate.cluster_fdr.eq('HH').sum()),
                    shared_hh_with_92_9=len(selected&ref),added_hh_vs_92_9=len(selected-ref),removed_hh_vs_92_9=len(ref-selected),
                    hh_jaccard_vs_92_9=len(selected&ref)/len(union) if union else np.nan,
                    continuous_spearman=rho))
    return pd.DataFrame(rows).sort_values(['period','dose','cutoff'])


def context_sensitivity(intersection,annual):
    """Reclassify the recent booster groups without changing any main outputs."""
    output=[]
    for cut in CUTS:
        revised=intersection.copy()
        revised['candidate_booster']=(revised.eligible_booster.eq(1)&coverage_below(revised.coverage_booster_valid_mean,cut)&revised.sir_period.ge(1)).astype(int)
        revised['triple_nominal_booster']=(revised.candidate_booster.eq(1)&revised.cluster_nominal.eq('HH')).astype(int)
        groups=classify_period_groups(revised)[['code','group']]
        selection=annual.drop(columns='group').merge(groups,on='code',how='left',validate='many_to_one')
        selection['booster_coverage_low']=selection.booster_coverage_valid&coverage_below(selection.booster_coverage_capped,cut)
        selection['annual_joint']=selection.sir_annual.ge(1)&selection.booster_coverage_low
        summary=summarize_groups(selection);summary.insert(0,'cutoff',cut);output.append(summary)
    return pd.concat(output,ignore_index=True)


def main():
    (OUT/'sir_cobertura_lisa').mkdir(parents=True,exist_ok=True)
    intersection=pd.read_csv(OUT/'sir_cobertura_lisa/sir_coverage_lisa_municipal_periods.csv',dtype={'code':str})
    annual=pd.read_csv(OUT/'sir_cobertura_lisa/sir_lisa_followup_annual_municipal.csv',dtype={'code':str})
    summary=threshold_summary(intersection);context=context_sensitivity(intersection,annual)
    summary.to_csv(OUT/'sir_cobertura_lisa/coverage_threshold_sensitivity.csv',index=False,float_format='%.8f')
    context.to_csv(OUT/'sir_cobertura_lisa/coverage_threshold_context_2022_2025.csv',index=False,float_format='%.8f')
    metadata={'coverage':'administrative percentages capped at 100 per year before arithmetic mean; finite nonnegative complete years; never dose/reference-population ratio',
        'cutoffs':list(CUTS),'reference':REFERENCE,'reference_source':{'formula':'100 * (1 - 1 / R0) / epsilon','R0_proxy':6.8636,'epsilon_assumed':0.92,'unrounded_percent':100*(1-1/6.8636)/0.92,'rounding':'one decimal percentage point; use 92.9 for classification','documentation':'docs/data_processed/varicela_grupo_edad/README_r0_individual_age.md'},'precision':'shared eight-decimal percentage comparisons',
        'eligibility':'same municipality-period-dose set across all cutoffs; complete finite nonnegative annual values capped at 100%, finite SIR',
        'sir':'age-adjusted SIR with reference specific to period, threshold SIR>=1',
        'lisa':'existing eight-neighbor local Moran; nominal and BH-adjusted flags retained, not recalculated per cutoff',
        'continuous':'Spearman of administrative coverage and SIR among all eligible entities, unchanged by cutoff',
        'group_comparison':'n/N and percentages of SIR>=1 within each coverage side, not causal risk ratios',
        'context':'recent booster only, same annual measures and summary functions as original follow-up; groups and annual low-coverage flags reclassified per cutoff',
        'climate':'municipal means with at least three years of sufficient climate, same missingness criteria as existing follow-up',
        'limits':'illustrative scenarios, overlapping groups and dependent outcomes; no choice of cutoff from statistical significance, no independent validation or causal effects',
        'preserved':'sensitivity does not modify the main 92.9% groups or follow-up datasets'}
    (OUT/'sir_cobertura_lisa/coverage_threshold_sensitivity.metadata.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2))
    print(summary[summary.period.eq('2022-2025')&summary.dose.eq('booster')].round(3).to_string(index=False))
    print(context[context.group.isin(['triple_nominal','candidate_without_hh'])][['cutoff','group','municipalities','all_four_years_sir_ge_1','median_temperature_c','median_humidity_g_kg','median_delay_over_7_pct']].round(3).to_string(index=False))


if __name__=='__main__':main()
