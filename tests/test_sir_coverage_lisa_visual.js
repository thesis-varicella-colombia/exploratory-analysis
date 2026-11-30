"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "docs/sir_coverage_lisa.js"), "utf8")
  .replace(/\nloadTripleMap\(\);\s*$/, "");
const context = vm.createContext({ Intl });
vm.runInContext(source, context);
const rows = context.parseTripleCsv(fs.readFileSync(path.join(
  root, "docs/data_processed/sir_cobertura_lisa/sir_coverage_lisa_municipal_periods.csv",
), "utf8"));
assert.equal(rows.length, 3306);

function counts(period, dose) {
  const result = {};
  for (const row of rows.filter((item) => item.period === period)) {
    const category = context.tripleClass(row, dose);
    result[category] = (result[category] || 0) + 1;
  }
  return result;
}

assert.deepEqual(counts("2015-2019", "first_dose"), {
  fdr: 18,
  nominal: 30,
  candidate: 124,
  other: 930,
});
assert.deepEqual(counts("2022-2025", "booster"), {
  nominal: 63,
  candidate: 204,
  other: 835,
});
const boundaries = JSON.parse(fs.readFileSync(path.join(
  root, "docs/data_processed/cartografia/municipal_boundaries_dane.geojson",
), "utf8"));
const mapped = new Set(boundaries.features.filter((feature) =>
  feature.properties.kind === "MUNICIPIO").map((feature) => feature.properties.code));
for (const period of ["2015-2019", "2020-2021", "2022-2025"]) {
  assert.equal(rows.filter((row) => row.period === period && mapped.has(row.code)).length, 1102);
}
console.log("SIR-coverage-LISA map categories and geometry OK");
