"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

class Element {
  constructor() { this.children = []; this.textContent = ""; }
  append(child) { this.children.push(child); }
  replaceChildren(fragment) { this.children = fragment.children; }
}
const context = vm.createContext({
  Intl,
  document: {
    createElement: () => new Element(),
    createDocumentFragment: () => new Element(),
    addEventListener() {},
  },
});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../docs/climate_lags.js"), "utf8"), context);
const body = new Element();
let change;
const render = context.initClimateTableFilters(body, {
  addEventListener(name, handler) { assert.equal(name, "change"); change = handler; },
});
const variables = ["chirps", "era5", "humidity_specific", "humidity_relative", "temperature"];
const rows = variables.flatMap(variable => [0, 1, 2, 3, 4].map(lag => ({
  variable, lag_weeks: String(lag), n_weeks: "260", pearson_r: "0.25", spearman_r: "0.2",
})));
const toggle = (name, value, checked) => change({ target: { type: "checkbox", name, value, checked } });
render(rows);
assert.equal(body.children.length, 25);
for (const variable of variables.slice(1)) toggle("climate-table-variable", variable, false);
assert.equal(body.children.length, 5);
toggle("climate-table-lag", "0", false);
toggle("climate-table-lag", "2", false);
toggle("climate-table-lag", "4", false);
assert.deepEqual(body.children.map(row => row.children[1].textContent), ["1", "3"]);
assert(body.children.every(row => row.children[0].textContent.includes("CHIRPS")));
// Replacing the department/period data preserves both filter selections.
render(rows.map(row => ({ ...row, n_weeks: "104" })));
assert.equal(body.children.length, 2);
assert(body.children.every(row => row.children[2].textContent === "104"));
toggle("climate-table-variable", "chirps", false);
assert.equal(body.children.length, 1);
assert.equal(body.children[0].children[0].colSpan, 5);
assert.match(body.children[0].children[0].textContent, /No hay filas/);
toggle("climate-table-variable", "temperature", true);
assert.equal(body.children.length, 2);
assert(body.children.every(row => row.children[0].textContent.includes("Temperatura")));
render(rows.filter(row => row.variable !== "temperature"));
assert.match(body.children[0].children[0].textContent, /No hay filas/);
console.log("Climate table filters combine variables and lags, preserve selections and handle empty results.");
