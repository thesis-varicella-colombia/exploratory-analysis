"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function control(value = "") {
  return { value, listeners: {}, textContent: "",
    addEventListener(name, handler) { this.listeners[name] = handler; },
    setAttribute() {} };
}

const nodes = Object.fromEntries(["play", "timeline", "frame", "speed"]
  .map((name) => [`#climate-comparison-${name}`, control(name === "speed" ? "1" : "")]));
const horizon = control("2015-2019");
horizon.options = ["2008-2014", "2015-2019", "2020-2021", "2022-2025",
  ...Array.from({ length: 18 }, (_, index) => String(2008 + index))].map((value) => ({ value }));
const timers = new Map();
let nextTimer = 0;
let renders = 0;
const documentEvents = {};
const windowEvents = {};
const context = vm.createContext({
  Intl, console,
  document: { hidden: false, querySelector: (id) => nodes[id],
    addEventListener: (name, handler) => { documentEvents[name] = handler; } },
  window: { addEventListener: (name, handler) => { windowEvents[name] = handler; } },
  setTimeout: (handler, delay) => { timers.set(++nextTimer, { handler, delay }); return nextTimer; },
  clearTimeout: (id) => timers.delete(id),
});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../docs/climate_lags.js"), "utf8"), context);
context.initClimateComparisonPlayer(horizon, async () => { renders += 1; });

async function advance() {
  assert.equal(timers.size, 1);
  const [id, timer] = [...timers][0];
  timers.delete(id);
  await timer.handler();
}

(async () => {
  nodes["#climate-comparison-play"].listeners.click();
  assert.equal([...timers.values()][0].delay, 800);
  await advance();
  assert.equal(horizon.value, "2020-2021");
  await advance();
  await advance();
  assert.equal(horizon.value, "2008-2014");
  nodes["#climate-comparison-speed"].value = "0.5";
  nodes["#climate-comparison-speed"].listeners.change();
  assert.equal([...timers.values()][0].delay, 1600);
  nodes["#climate-comparison-speed"].value = "2";
  nodes["#climate-comparison-speed"].listeners.change();
  assert.equal([...timers.values()][0].delay, 400);
  horizon.value = "2025";
  horizon.listeners.change();
  assert.equal(timers.size, 0);
  assert.equal(nodes["#climate-comparison-timeline"].max, "17");
  nodes["#climate-comparison-play"].listeners.click();
  await advance();
  assert.equal(horizon.value, "2008");
  nodes["#climate-comparison-timeline"].value = "7";
  nodes["#climate-comparison-timeline"].listeners.input();
  assert.equal(horizon.value, "2015");
  assert.equal(timers.size, 0);
  nodes["#climate-comparison-play"].listeners.click();
  context.document.hidden = true;
  documentEvents.visibilitychange();
  assert.equal(timers.size, 0);
  assert(renders >= 5);
  console.log("Climate comparison playback, wrapping, speed, scrubbing and cleanup verified.");
})().catch((error) => { console.error(error); process.exitCode = 1; });
