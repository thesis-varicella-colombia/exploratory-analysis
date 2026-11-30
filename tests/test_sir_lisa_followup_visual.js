"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "docs/sir_lisa_followup.js"), "utf8")
  .replace(/\nloadSirLisaFollowup\(\);\s*$/, "");
class Element {
  constructor() { this.children = []; this.textContent = ""; }
  append(child) { this.children.push(child); }
  replaceChildren(fragment) { this.children = fragment.children; }
}
const tables = {
  "#sir-lisa-followup-year-table": new Element(),
  "#sir-lisa-followup-group-table": new Element(),
};
const context = vm.createContext({
  Intl,
  document: {
    querySelector: (selector) => tables[selector],
    createElement: () => new Element(),
    createDocumentFragment: () => new Element(),
  },
});
vm.runInContext(source, context);
const read = (name) => context.parseFollowupCsv(fs.readFileSync(path.join(
  root, "docs/data_processed/sir_cobertura_lisa", name,
), "utf8"));
context.renderFollowupYears(
  read("sir_lisa_followup_group_year.csv"),
  read("sir_lisa_followup_moran_annual.csv"),
);
context.renderFollowupGroups(read("sir_lisa_followup_groups.csv"));
assert.equal(tables["#sir-lisa-followup-year-table"].children.length, 4);
assert.equal(tables["#sir-lisa-followup-group-table"].children.length, 3);
const firstYear = tables["#sir-lisa-followup-year-table"].children[0].children;
assert.equal(firstYear[0].textContent, "2022");
assert.equal(firstYear[1].textContent, "50 / 63");
assert.equal(firstYear[2].textContent, "34 / 63");
assert.equal(firstYear[3].textContent, "39 / 90");
const firstGroup = tables["#sir-lisa-followup-group-table"].children[0].children;
assert.equal(firstGroup[1].textContent, "63");
assert.equal(firstGroup[2].textContent, "24");
assert.equal(firstGroup[3].textContent, "62 / 63");
console.log("Annual follow-up tables render the published data");
