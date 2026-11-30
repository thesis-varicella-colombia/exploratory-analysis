"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
class Element {
  constructor(value = "") { this.value = value; this.children = []; this.selectedOptions = [{textContent: value}]; }
  replaceChildren() { this.children = []; }
  append(child) { this.children.push(child); }
  querySelector() { return this.option; }
}
const ids = ["climate-region", "climate-period", "climate-diagnostics-variable", "climate-validation-block",
  "climate-diagnostics-caption", "climate-diagnostics-table", "climate-validation-caption", "climate-validation-table",
  "climate-validation-summary", "climate-validation-region"];
const nodes = Object.fromEntries(ids.map(id => [`#${id}`, new Element()]));
nodes["#climate-region"].value = "PISO_FRIO";
nodes["#climate-region"].selectedOptions = [{textContent: "Piso frío"}];
nodes["#climate-period"].value = "2020-2021";
nodes["#climate-diagnostics-variable"].value = "chirps";
nodes["#climate-diagnostics-variable"].option = {};
nodes["#climate-validation-block"].value = "13";
nodes["#climate-validation-region"].value = "PISO_FRIO";
nodes["#climate-validation-region"].selectedOptions = [{textContent: "Piso frío"}];
const context = vm.createContext({Intl, console, document:{
  querySelector:id=>nodes[id], createElement:()=>new Element(), addEventListener() {},
}});
const root = path.resolve(__dirname, "..");
vm.runInContext(fs.readFileSync(path.join(root,"docs/climate_lags.js"),"utf8"),context);
vm.runInContext(fs.readFileSync(path.join(root,"docs/climate_robustness.js"),"utf8"),context);
const diagnostics = ["log_rate","chirps"].flatMap(variable=>["common_reference","linear_detrended"].map(stage=>({
  region:"PISO_FRIO",period:"2020-2021",variable,stage,n_weeks:"104",slope_per_year:stage==="common_reference"?"0.2":"0",
  acf_1:"0.8",acf_4:"0.5",acf_13:"",acf_52:"0.1",acf_1_pairs:"102",acf_4_pairs:"99",acf_13_pairs:"80",acf_52_pairs:"52",
})));
const assessments = [{region:"PISO_FRIO",variable:"chirps",status:"estimated",selected_lag:"2.00000000",assessment_pairs:"204.00000000",
  training_pearson:"0.2",assessment_pearson:"0.1",baseline_rmse:"0.5",climate_rmse:"0.45",relative_mse_gain:"0.19",
  gain_lower_13:"-0.1",gain_upper_13:"0.4",gain_lower_26:"-0.3",gain_upper_26:"0.6"},
 {region:"PISO_FRIO",variable:"temperature",status:"insufficient_training"}];
context.renderClimateRobustness(diagnostics,assessments);
assert.equal(nodes["#climate-diagnostics-table"].children.length,4);
assert.equal(nodes["#climate-validation-table"].children.length,2);
assert.equal(nodes["#climate-validation-table"].children[1].children[1].colSpan,7);
assert(nodes["#climate-validation-caption"].textContent.includes("2022–2025"));
assert(nodes["#climate-diagnostics-caption"].textContent.includes("2020–2021"));
assert(nodes["#climate-validation-table"].children[0].children[7].textContent.includes("19,0"));
assert(nodes["#climate-validation-summary"].textContent.includes("1 variables evaluables; 1"));
nodes["#climate-validation-block"].value="26";
context.renderClimateRobustness(diagnostics,assessments);
assert(nodes["#climate-validation-table"].children[0].children[7].textContent.includes("60,0"));
assert.equal(nodes["#climate-validation-table"].children[0].children[1].textContent,"2");
assert.equal(nodes["#climate-validation-table"].children[0].children[2].textContent,"204");
nodes["#climate-region"].value="CO";
nodes["#climate-diagnostics-variable"].value="temperature";
context.renderClimateRobustness(diagnostics,assessments);
assert.equal(nodes["#climate-diagnostics-variable"].value,"chirps");
assert.equal(nodes["#climate-diagnostics-variable"].option.disabled,true);
console.log("Climate diagnostics and retrospective assessment render separately; block sensitivity preserves the training-selected lag.");

// The retrospective table keeps its own territory when the main selector changes.
assert.equal(nodes["#climate-validation-table"].children.length, 2);
assert(nodes["#climate-validation-caption"].textContent.includes("Piso frío"));
// Its local selector updates the assessment without changing the diagnostic territory.
nodes["#climate-validation-region"].value = "CO";
nodes["#climate-validation-region"].selectedOptions = [{textContent: "Colombia"}];
const diagnosticCaption = nodes["#climate-diagnostics-caption"].textContent;
context.renderClimateValidation([...assessments, {...assessments[0], region: "CO", selected_lag: "4"}]);
assert.equal(nodes["#climate-validation-table"].children.length, 1);
assert.equal(nodes["#climate-validation-table"].children[0].children[1].textContent, "4");
assert(nodes["#climate-validation-caption"].textContent.includes("Colombia"));
assert.equal(nodes["#climate-diagnostics-caption"].textContent, diagnosticCaption);
