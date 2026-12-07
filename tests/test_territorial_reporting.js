"use strict";
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
let csvRows=[];
const context=vm.createContext({Intl,document:{addEventListener(){}},vega:{read:()=>csvRows.map(row=>({...row}))}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../docs/population_density.js'),'utf8'),context);
const records=[
 {year:2007,notification_record_present:true,population:100,area_km2:10},
 {year:2024,notification_record_present:true,population:100,area_km2:0},
 {year:2025,notification_record_present:true,cases:0,population:100,area_km2:10},
 {year:2025,notification_record_present:false,cases:0,population:null,area_km2:10},
 {year:2025,notification_record_present:false,cases:0,population:0,area_km2:null},
];
const summary=JSON.parse(JSON.stringify(context.territorialReportingSummary(records)));
assert.deepEqual(summary,[
 {year:2024,entities:1,withRecord:1,assignedZero:0,missingPopulation:0,missingArea:1},
 {year:2025,entities:3,withRecord:1,assignedZero:2,missingPopulation:2,missingArea:1},
]);
for(const row of summary)assert.equal(row.withRecord+row.assignedZero,row.entities);
const source={year:'2025',code:'05001',area_km2:'10',population:'100',cases:'0',density_per_km2:'10',incidence_per_100k:'0',notification_record_present:'False'};
csvRows=[source];assert.equal(context.parsePopulationDensityCsv('fixture')[0].notification_record_present,false);
csvRows=[{...source,notification_record_present:'True'}];assert.equal(context.parsePopulationDensityCsv('fixture')[0].notification_record_present,true);
csvRows=[{...source,notification_record_present:''}];assert.throws(()=>context.parsePopulationDensityCsv('fixture'),/Indicador/);
console.log('Territorial diagnosis distinguishes source records from assigned zeros and independently counts missing denominators.');
