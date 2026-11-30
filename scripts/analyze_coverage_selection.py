"""Describe selection by administrative coverage and export annual quality flags.

Selection for a coverage plot is not selection for a case-count model: preserve
municipality-years, mark unusable coverage missing, retain the recorded value,
and cap finite percentages above 100 annually; preserve missingness and recorded values.
"""
from pathlib import Path
import json
import numpy as np
import pandas as pd
from generate_age_standardized_sir import read_panel
from municipal_coverage import harmonize_coverage,canonical_coverage,capped_coverage

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/data_processed'
COMBINATIONS=(('2015-2019','first_dose'),('2020-2021','first_dose'),('2020-2021','booster'),('2022-2025','first_dose'),('2022-2025','booster'))
GROUPS=('included','included_capped','excluded_other')
LABELS={'included':'Incluidos: cobertura completa y válida','included_capped':'Incluidos: algún año limitado a 100 %','excluded_other':'Excluidos del cruce: faltantes u otros valores inválidos'}
DOSE_COLUMNS={'first_dose':'%_varicela_un_anio_dosis_unica','booster':'%_varicela_cinco_anios_refuerzo'}


def selection_summary(panel):
    if panel.duplicated(['period','code']).any():raise ValueError('Duplicate municipality-period')
    output=[]
    for period,dose in COMBINATIONS:
        selected=panel.loc[panel.period.eq(period)].copy()
        if selected.empty:continue
        years=selected[f'coverage_{dose}_valid_years'].eq(selected.coverage_years_expected)
        value=selected[f'coverage_{dose}_valid_mean']
        valid=years&value.between(0,100)&np.isfinite(selected.sir_period)
        above=selected[f'coverage_{dose}_above_100_years'].gt(0)
        selected['selection_group']=np.select([valid&above,valid],[GROUPS[1],GROUPS[0]],default=GROUPS[2])
        total_entities=len(selected);total_people=float(selected.population_years_total.sum());total_cases=float(selected.observed_all_ages.sum())
        for group in GROUPS:
            rows=selected.loc[selected.selection_group.eq(group)]
            people=float(rows.population_years_total.sum());cases=float(rows.observed_all_ages.sum())
            output.append(dict(period=period,dose=dose,selection_group=group,group_label=LABELS[group],
                municipalities=len(rows),municipalities_pct=100*len(rows)/total_entities,
                population_years=people,population_years_pct=100*people/total_people if total_people else np.nan,
                notifications=cases,notifications_pct=100*cases/total_cases if total_cases else np.nan,
                total_municipalities=total_entities,total_population_years=total_people,total_notifications=total_cases))
    return pd.DataFrame(output)


def annual_coverage_inputs(keys,coverage):
    """Left join annual covariates; never filter outcomes using coverage status."""
    keys=keys[['code','year']].copy()
    if keys.duplicated(['code','year']).any():raise ValueError('Duplicate target municipality-year')
    source=harmonize_coverage(coverage).rename(columns={'DIVIPOLA':'code','anio':'year'})
    source_years=set(source.year)
    source=source[['code','year',*DOSE_COLUMNS.values()]]
    result=keys.merge(source,on=['code','year'],how='left',validate='one_to_one',indicator=True)
    result['coverage_record_present']=result._merge.eq('both')
    for dose,column in DOSE_COLUMNS.items():
        value=canonical_coverage(pd.to_numeric(result[column],errors='coerce'))
        finite=np.isfinite(value);usable=capped_coverage(value);valid=usable.notna()
        status=np.select([~result.year.isin(source_years),~result.coverage_record_present,value.isna(),~finite,value.lt(0),value.gt(100)],
            ['outside_source_years','missing_source_record','missing_percentage','invalid_nonfinite','invalid_negative','capped_at_100'],default='valid')
        # Before the stated booster start, missingness is structural, not a bad value.
        structural=(dose=='booster')&result.year.lt(2019)&~valid&result.coverage_record_present
        status=np.where(structural,'not_expected_before_2019',status)
        result[dose+'_admin_recorded_pct']=value
        result[dose+'_admin_usable_pct']=usable
        result[dose+'_admin_status']=status
        result[dose+'_admin_usable']=valid
    return result.drop(columns=[*DOSE_COLUMNS.values(),'_merge'])


def main():
    (OUT/'sir_cobertura_lisa').mkdir(parents=True,exist_ok=True)
    panel=pd.read_csv(OUT/'anomalias_cobertura/age_standardized_sir_coverage_periods.csv',dtype={'code':str})
    summary=selection_summary(panel)
    summary.to_csv(OUT/'sir_cobertura_lisa/coverage_selection_summary.csv',index=False,float_format='%.8f')
    base=read_panel().rename(columns={'codigo_municipio':'code','ano_epidemiologico':'year'})
    coverage=pd.read_csv(ROOT/'data/vaccine_coverage_municipal_lagged_2016_2025.csv',dtype={'DIVIPOLA':str})
    covariates=annual_coverage_inputs(base,coverage)
    covariates.to_csv(OUT/'sir_cobertura_lisa/coverage_model_covariates_annual.csv',index=False,float_format='%.8f')
    metadata={'selection_source':'age_standardized_sir_coverage_periods.csv',
        'summary_universe':'1102 municipalities of the age-standardized SIR panel, not all Colombian territorial entities',
        'groups':'mutually exclusive; complete usable coverage with finite SIR split into unmodified and annually capped; invalid/missing excluded',
        'person_years':'sum of annual populations over each period, not distinct individuals',
        'notifications':'all-age notifications in that same panel and period',
        'comparisons':'percentages use the same total panel denominator; not surveillance completeness or national representativeness',
        'covariate_source':'original PAI percentages with shared geographic harmonization; analysis year retained, never shifted again',
        'covariate_population':'same complete 1102 municipalities, 2008-2025; annual covariates for joining to the weekly response, not a change of model time scale',
        'model_policy':{'join':'left, many-to-one on normalized code and existing analysis year; preserve all case/population records',
            'recorded_value':'retain administrative percentage in a separate auditable column',
            'usable_value':'finite nonnegative annual percentages capped at 100 before analysis; recorded values preserved; missing, negative and nonfinite values remain missing',
            'municipality_retention':'one invalid coverage year does not remove other valid years or the municipality from the count panel',
            'structural_missingness':'source starts 2016; pre-2019 missing boosters marked separately; no automatic zero before source years',
            'future_fit':'models using coverage require explicit missing-covariate handling fitted within training data and reporting of exclusions; compare to a no-coverage reference on a common evaluation set',
            'pending':'no imputation, measurement-error model, regression fit, or change of original datasets implemented'},
        'limits':'selection by recorded administrative coverage is not random; valid coverage does not imply valid incidence or sufficient surveillance'}
    (OUT/'sir_cobertura_lisa/coverage_selection.metadata.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2))
    print(summary[summary.period.eq('2022-2025')&summary.dose.eq('booster')].round(3).to_string(index=False))
    print(f'Annual coverage covariates: {len(covariates)} rows, {covariates.code.nunique()} municipalities; no rows dropped or imputed.')


if __name__=='__main__':main()
