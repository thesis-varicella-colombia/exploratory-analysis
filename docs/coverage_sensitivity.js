'use strict';
const coverageSensitivityInteger=new Intl.NumberFormat('es-CO');
const coverageSensitivityDecimal=new Intl.NumberFormat('es-CO',{minimumFractionDigits:1,maximumFractionDigits:1});
const coverageSensitivityRho=new Intl.NumberFormat('es-CO',{minimumFractionDigits:3,maximumFractionDigits:3});
function coverageSensitivityNumber(value,format=coverageSensitivityDecimal){return value===null||value===undefined?'Sin dato':format.format(value);}
function coverageSensitivityRow(body,values){const tr=document.createElement('tr');values.forEach((value,index)=>{const cell=document.createElement(index===0?'th':'td');if(index===0)cell.scope='row';cell.textContent=String(value);tr.append(cell);});body.append(tr);}
function parseCoverageSensitivity(text){
  const rows=vega.read(text,{type:'csv'});
  const numeric=['cutoff','eligible','below_cutoff','sir_high_below','sir_high_below_pct','at_or_above_cutoff','sir_high_at_or_above','sir_high_at_or_above_pct','hh_nominal','hh_fdr','shared_hh_with_92_9','added_hh_vs_92_9','removed_hh_vs_92_9','hh_jaccard_vs_92_9','continuous_spearman'];
  for(const row of rows)for(const field of numeric){row[field]=row[field]===''?null:Number(row[field]);if(row[field]!==null&&!Number.isFinite(row[field]))throw new Error('Valor inválido en sensibilidad de cobertura');}
  return rows;
}
function renderCoverageSensitivity(rows,context){
  const selected=rows.filter(row=>row.period==='2022-2025'&&row.dose==='booster').sort((a,b)=>a.cutoff-b.cutoff);
  if(selected.length!==4||new Set(selected.map(row=>row.eligible)).size!==1||new Set(selected.map(row=>row.continuous_spearman)).size!==1)throw new Error('La sensibilidad no conserva el mismo universo y asociación continua');
  const body=document.querySelector('#coverage-threshold-table');body.replaceChildren();
  for(const row of selected){
    const fraction=(count,total,pct)=>`${coverageSensitivityNumber(count,coverageSensitivityInteger)} / ${coverageSensitivityNumber(total,coverageSensitivityInteger)} (${coverageSensitivityNumber(pct)} %)`;
    coverageSensitivityRow(body,[coverageSensitivityNumber(row.cutoff)+' %',
      fraction(row.sir_high_below,row.below_cutoff,row.sir_high_below_pct),
      fraction(row.sir_high_at_or_above,row.at_or_above_cutoff,row.sir_high_at_or_above_pct),
      coverageSensitivityNumber(row.hh_nominal,coverageSensitivityInteger),coverageSensitivityNumber(row.hh_fdr,coverageSensitivityInteger)]);
  }
  document.querySelector('#coverage-threshold-status').textContent=`2022–2025 · refuerzo administrativo · ${coverageSensitivityInteger.format(selected[0].eligible)} municipios válidos en los cuatro escenarios. Spearman entre cobertura continua y SIR: +${coverageSensitivityRho.format(selected[0].continuous_spearman)}; no cambia al mover el corte.`;
  const contextBody=document.querySelector('#coverage-threshold-context-table');contextBody.replaceChildren();
  for(const row of selected){
    const hh=context.find(item=>item.cutoff===row.cutoff&&item.group==='triple_nominal');
    const others=context.find(item=>item.cutoff===row.cutoff&&item.group==='candidate_without_hh');
    if(!hh||!others)throw new Error('Falta el contexto de un escenario de cobertura');
    const pair=field=>`${coverageSensitivityNumber(hh[field])} / ${coverageSensitivityNumber(others[field])}`;
    coverageSensitivityRow(contextBody,[coverageSensitivityNumber(row.cutoff)+' %',
      `${coverageSensitivityInteger.format(hh.municipalities)} / ${coverageSensitivityInteger.format(others.municipalities)}`,
      `${coverageSensitivityInteger.format(hh.all_four_years_sir_ge_1)} / ${coverageSensitivityInteger.format(hh.municipalities)}`,
      pair('median_temperature_c'),pair('median_humidity_g_kg'),pair('median_delay_over_7_pct')]);
  }
}
async function initCoverageSensitivity(){
  const status=document.querySelector('#coverage-threshold-status');
  try{
    const responses=await Promise.all([fetch('data_processed/sir_cobertura_lisa/coverage_threshold_sensitivity.csv?v=20261122-annual-cap-100'),fetch('data_processed/sir_cobertura_lisa/coverage_threshold_context_2022_2025.csv?v=20261122-annual-cap-100')]);
    if(responses.some(response=>!response.ok))throw new Error('No se pudieron cargar los escenarios de cobertura');
    const [summary,contextText]=await Promise.all(responses.map(response=>response.text()));
    const context=vega.read(contextText,{type:'csv'}).map(row=>{
      for(const field of ['cutoff','municipalities','all_four_years_sir_ge_1','median_temperature_c','median_humidity_g_kg','median_delay_over_7_pct'])row[field]=row[field]===''?null:Number(row[field]);return row;
    });
    renderCoverageSensitivity(parseCoverageSensitivity(summary),context);
  }catch(error){status.textContent='No se pudo mostrar la sensibilidad de cobertura: '+error.message;console.error(error);}
}
document.addEventListener('DOMContentLoaded',initCoverageSensitivity);
