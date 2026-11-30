"use strict";

const FOLLOWUP_GROUP_YEAR_URL = "data_processed/sir_cobertura_lisa/sir_lisa_followup_group_year.csv?v=20261122-annual-cap-100";
const FOLLOWUP_GROUP_URL = "data_processed/sir_cobertura_lisa/sir_lisa_followup_groups.csv?v=20261122-annual-cap-100";
const FOLLOWUP_MORAN_URL = "data_processed/sir_cobertura_lisa/sir_lisa_followup_moran_annual.csv?v=20261122-annual-cap-100";
const FOLLOWUP_GROUPS = [
  ["triple_nominal", "HH nominal, SIR ≥ 1 y cobertura baja"],
  ["candidate_without_hh", "SIR ≥ 1 y cobertura baja, sin HH"],
  ["high_coverage_high_sir", "SIR ≥ 1 y cobertura alta"],
];
const followupInteger = new Intl.NumberFormat("es-CO");
const followupDecimal = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const followupMoran = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});
const followupP = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

function parseFollowupCsv(source) {
  const lines = source.trim().split(/\r?\n/);
  const fields = lines.shift().split(",");
  return lines.map((line) => {
    const values = line.split(",");
    if (values.length !== fields.length) throw new Error("CSV de seguimiento incompleto");
    return Object.fromEntries(fields.map((field, index) => [field, values[index]]));
  });
}

function appendFollowupRow(fragment, values) {
  const row = document.createElement("tr");
  for (const value of values) {
    const cell = document.createElement("td");
    cell.textContent = value;
    row.append(cell);
  }
  fragment.append(row);
}

function renderFollowupYears(groupYears, moranYears) {
  const body = document.querySelector("#sir-lisa-followup-year-table");
  const fragment = document.createDocumentFragment();
  for (const year of [2022, 2023, 2024, 2025]) {
    const selected = groupYears.find((row) =>
      Number(row.year) === year && row.group === "triple_nominal");
    const highCoverage = groupYears.find((row) =>
      Number(row.year) === year && row.group === "high_coverage_high_sir");
    const moran = moranYears.find((row) => Number(row.year) === year);
    if (!selected || !highCoverage || !moran
        || Number(selected.municipalities) <= 0
        || Number(highCoverage.municipalities) <= 0) {
      throw new Error("Falta el seguimiento anual de los grupos municipales");
    }
    const highCoverageJoint = Number(highCoverage.annual_sir_ge_1)
      - Number(highCoverage.annual_joint);
    appendFollowupRow(fragment, [
      String(year),
      followupInteger.format(Number(selected.annual_sir_ge_1)) + " / " + followupInteger.format(Number(selected.municipalities)),
      followupInteger.format(Number(selected.annual_joint)) + " / " + followupInteger.format(Number(selected.municipalities)),
      followupInteger.format(highCoverageJoint) + " / " + followupInteger.format(Number(highCoverage.municipalities)),
      followupMoran.format(Number(moran.global_i)),
      followupP.format(Number(moran.p_positive)),
    ]);
  }
  body.replaceChildren(fragment);
}

function renderFollowupGroups(groups) {
  const body = document.querySelector("#sir-lisa-followup-group-table");
  const fragment = document.createDocumentFragment();
  for (const [key, label] of FOLLOWUP_GROUPS) {
    const selected = groups.find((row) => row.group === key);
    if (!selected) throw new Error("Falta el grupo " + key);
    appendFollowupRow(fragment, [
      label,
      followupInteger.format(Number(selected.municipalities)),
      followupInteger.format(Number(selected.all_four_years_sir_ge_1)),
      followupInteger.format(Number(selected.municipalities_with_3_climate_years)) +
        " / " + followupInteger.format(Number(selected.municipalities)),
      followupDecimal.format(Number(selected.median_humidity_g_kg)),
      followupDecimal.format(Number(selected.median_temperature_c)),
      followupInteger.format(Number(selected.median_precipitation_mm)),
      followupDecimal.format(Number(selected.median_population_under_15_pct)),
      followupDecimal.format(Number(selected.median_delay_over_7_pct)),
      followupDecimal.format(Number(selected.median_notified_elsewhere_pct)),
    ]);
  }
  body.replaceChildren(fragment);
}

async function loadSirLisaFollowup() {
  const status = document.querySelector("#sir-lisa-followup-status");
  try {
    const responses = await Promise.all([
      fetch(FOLLOWUP_GROUP_YEAR_URL),
      fetch(FOLLOWUP_GROUP_URL),
      fetch(FOLLOWUP_MORAN_URL),
    ]);
    if (responses.some((response) => !response.ok)) {
      throw new Error("No se pudieron descargar los resúmenes anuales");
    }
    const [groupYears, groups, moranYears] = await Promise.all(
      responses.map(async (response) => parseFollowupCsv(await response.text())),
    );
    renderFollowupYears(groupYears, moranYears);
    renderFollowupGroups(groups);
    status.textContent = "Seguimiento de 2022–2025: grupos fijos definidos por el " +
      "cruce del período; las comparaciones son descriptivas.";
  } catch (error) {
    status.textContent = "No se pudo mostrar el seguimiento: " + error.message;
  }
}

loadSirLisaFollowup();
