"use strict";
const comparisonRate=new Intl.NumberFormat('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2});
const comparisonNumber=new Intl.NumberFormat('es-CO');
const comparisonRho=new Intl.NumberFormat('es-CO',{minimumFractionDigits:3,maximumFractionDigits:3});
function comparisonValue(value,format=comparisonRate){return value===null||value===undefined||value===''?'No calculable':format.format(Number(value));}
function comparisonRow(body,values){const tr=document.createElement('tr');for(const [index,value] of values.entries()){const cell=document.createElement(index===0?'th':'td');if(index===0)cell.scope='row';cell.textContent=String(value);tr.append(cell);}body.append(tr);}
async function comparisonCsv(url,numbers){const response=await fetch(url);if(!response.ok)throw new Error('No se pudo cargar '+url);return vega.read(await response.text(),{type:'csv'}).map(row=>{for(const field of numbers)row[field]=row[field]===''?null:Number(row[field]);return row;});}

function renderComparable(rows,code){
  const body=document.querySelector('#comparable-incidence-table'),status=document.querySelector('#comparable-incidence-status');
  body.replaceChildren();const selected=rows.filter(row=>row.code===code);
  if(!selected.length){status.textContent='Selecciona una entidad de la lista o introduce su código DIVIPOLA completo.';return;}
  for(const row of selected)comparisonRow(body,[row.horizon.replaceAll('-','–'),comparisonValue(row.cases,comparisonNumber),comparisonValue(row.crude_all_age),comparisonValue(row.adjusted_pre_weights),comparisonValue(row.difference_from_pre),comparisonValue(row.ratio_to_pre),comparisonValue(row.adjusted_2025_weights),comparisonValue(row.unknown_age_pct)]);
  status.textContent=`${selected[0].name} · misma referencia de edad 2008–2014 en todos los períodos. Diferencias en notificaciones, no efectos causales de vacunación.`;
}
async function initComparable(){
  const input=document.querySelector('#comparable-incidence-entity'),status=document.querySelector('#comparable-incidence-status');
  if(!input||!status)return;
  try{
    const rows=await comparisonCsv('data_processed/anomalias_cobertura/comparable_incidence_periods.csv?v=20261102-mapiripana-population',['cases','crude_all_age','adjusted_pre_weights','difference_from_pre','ratio_to_pre','adjusted_2025_weights','unknown_age_pct']);
    const list=document.querySelector('#comparable-incidence-options');
    for(const row of rows.filter(row=>row.horizon==='2008-2014')){const option=document.createElement('option');option.value=row.code==='all'?'Panel nacional':`${row.code} · ${row.name}`;option.label=row.name;list.append(option);}
    const update=()=>{const value=input.value.trim();const code=value==='Panel nacional'?'all':value.match(/^\d{5}/)?.[0]||rows.find(row=>row.name.toLocaleLowerCase('es')===value.toLocaleLowerCase('es'))?.code||value;renderComparable(rows,code);};
    input.disabled=false;input.addEventListener('input',update);update();
  }catch(error){status.textContent=error.message;console.error(error);}
}

function renderSpatialSensitivity(rows,period){
  const body=document.querySelector('#spatial-sensitivity-table');body.replaceChildren();
  for(const row of rows.filter(row=>row.period===period))comparisonRow(body,[comparisonValue(row.neighbors,comparisonNumber),comparisonValue(row.global_i,comparisonRho),comparisonValue(row.p_positive,new Intl.NumberFormat('es-CO',{minimumFractionDigits:4})),comparisonValue(row.hh_nominal,comparisonNumber),comparisonValue(row.hh_fdr,comparisonNumber),row.hh_jaccard_fdr===null?'Sin HH ajustados en ambas vecindades':comparisonValue(row.hh_jaccard_fdr,comparisonRho),comparisonValue(row.hh_added_fdr,comparisonNumber),comparisonValue(row.hh_removed_fdr,comparisonNumber)]);
}
async function initSpatialSensitivity(){
  const select=document.querySelector('#spatial-sensitivity-period'),status=document.querySelector('#spatial-sensitivity-status');
  try{const rows=await comparisonCsv('data_processed/heterogeneidad_espacial/spatial_sensitivity.csv?v=20261102-mapiripana-population',['neighbors','global_i','p_positive','hh_nominal','hh_fdr','hh_jaccard_fdr','hh_added_fdr','hh_removed_fdr']);
    select.disabled=false;select.addEventListener('change',()=>renderSpatialSensitivity(rows,select.value));renderSpatialSensitivity(rows,select.value);
    status.textContent='Mismos 1.102 municipios y 9.999 permutaciones por prueba. La fila de 8 vecinos reproduce el resultado original.';
  }catch(error){status.textContent=error.message;console.error(error);}
}
function renderSeasonalSensitivity(rows,horizon){
  const body=document.querySelector('#seasonal-sensitivity-table');body.replaceChildren();
  for(const row of rows.filter(row=>row.horizon===horizon))comparisonRow(body,[comparisonValue(row.width,comparisonNumber),comparisonValue(row.departments,comparisonNumber),comparisonValue(row.median_peak_shift),comparisonValue(row.p90_peak_shift),comparisonValue(row.departments_shift_over_4,comparisonNumber)]);
}
async function initSeasonalSensitivity(){
  const select=document.querySelector('#seasonal-sensitivity-horizon'),status=document.querySelector('#seasonal-sensitivity-status');
  try{const rows=await comparisonCsv('data_processed/estacionalidad/seasonal_sensitivity.csv?v=20261102',['width','departments','median_peak_shift','p90_peak_shift','departments_shift_over_4']);
    for(const horizon of [...new Set(rows.map(row=>row.horizon))]){const option=document.createElement('option');option.value=horizon;option.textContent=horizon;select.append(option);}select.value='2022–2025';
    select.disabled=false;select.addEventListener('change',()=>renderSeasonalSensitivity(rows,select.value));renderSeasonalSensitivity(rows,select.value);
    status.textContent='Distancias de pico respecto del suavizado de 5 semanas; se respeta la cercanía entre semanas 52 y 1.';
  }catch(error){status.textContent=error.message;console.error(error);}
}

let rtInformationSelection={id:'national',label:'Colombia'};
let rtInformationData=null,rtInformationVersion=0;
const rtInformationCache=new Map();
function renderRtInformation(){
  if(!rtInformationData)return;
  const limit=Number(document.querySelector('#rt-information-width').value),body=document.querySelector('#rt-information-table');body.replaceChildren();
  const selected=rtInformationData.rows.filter(row=>row.width_limit===limit);
  for(const row of selected){
    const interval=row.longest_days?`${row.longest_start} a ${row.longest_end} (${row.longest_days} días)`:'Sin tramo que cumpla';
    comparisonRow(body,[row.method==='notification'?'Notificación':'Inicio de síntomas',row.period.replaceAll('-','–'),comparisonValue(row.estimated_pct)+' %',comparisonValue(row.information_days,comparisonNumber)+' / '+comparisonValue(row.observed_days,comparisonNumber),comparisonValue(row.information_pct_observed)+' %',comparisonValue(row.median_relative_width),comparisonValue(row.interval_above_one,comparisonNumber)+' / '+comparisonValue(row.interval_below_one,comparisonNumber)+' / '+comparisonValue(row.interval_includes_one,comparisonNumber),interval]);
  }
  document.querySelector('#rt-information-status').textContent=`${rtInformationSelection.label} · criterios exploratorios sobre datos diarios originales; no sobre los promedios de la gráfica.`;
}
async function loadRtInformation(selection){
  rtInformationSelection=selection;const version=++rtInformationVersion,status=document.querySelector('#rt-information-status');
  rtInformationData=null;document.querySelector('#rt-information-table').replaceChildren();
  status.textContent=`Cargando diagnóstico de Rₜ · ${selection.label}…`;
  try{
    if(!rtInformationCache.has(selection.id)){
      const pending=fetch(`data_processed/numero_reproductivo/rt_information/${selection.id}.json?v=20261102`).then(async response=>{
        if(!response.ok)throw new Error('No se pudo cargar el diagnóstico de Rₜ');
        const data=await response.json();
        if(data.id!==selection.id||!Array.isArray(data.rows)||data.rows.length!==24)throw new Error('Diagnóstico territorial incompleto');
        return data;
      }).catch(error=>{rtInformationCache.delete(selection.id);throw error;});
      rtInformationCache.set(selection.id,pending);
      if(rtInformationCache.size>12)rtInformationCache.delete(rtInformationCache.keys().next().value);
    }
    const data=await rtInformationCache.get(selection.id);
    if(version!==rtInformationVersion)return;
    rtInformationData=data;renderRtInformation();
  }catch(error){if(version===rtInformationVersion){rtInformationData=null;document.querySelector('#rt-information-table').replaceChildren();status.textContent=error.message;}console.error(error);}
}
document.addEventListener('rt-selection-changed',event=>{rtInformationSelection=event.detail;if(document.readyState!=='loading')loadRtInformation(event.detail);});
document.addEventListener('DOMContentLoaded',()=>{
  initComparable();initSpatialSensitivity();initSeasonalSensitivity();
  document.querySelector('#rt-information-width').addEventListener('change',renderRtInformation);loadRtInformation(rtInformationSelection);
});
