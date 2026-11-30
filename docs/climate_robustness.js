"use strict";

function renderClimateRobustness(diagnostics, assessments) {
  const regionInput = document.querySelector("#climate-region");
  const periodInput = document.querySelector("#climate-period");
  const variableInput = document.querySelector("#climate-diagnostics-variable");
  const region = regionInput.value;
  const period = periodInput.value;
  if (region === "CO" && variableInput.value === "temperature") variableInput.value = "chirps";
  const temperature = variableInput.querySelector('option[value="temperature"]');
  if (temperature) temperature.disabled = region === "CO";
  const variable = variableInput.value;
  const name = regionInput.selectedOptions[0]?.textContent || region;
  document.querySelector("#climate-diagnostics-caption").textContent =
    `${name} · ${period.replace("-", "–")} · referencia común 2008–2019`;
  const body = document.querySelector("#climate-diagnostics-table");
  body.replaceChildren();
  for (const series of ["log_rate", variable]) {
    for (const stage of ["common_reference", "linear_detrended"]) {
      const row = diagnostics.find((item) => item.region === region && item.period === period &&
        item.variable === series && item.stage === stage);
      if (!row) continue;
      const tr = document.createElement("tr");
      const values = [series === "log_rate" ? "log(1 + tasa)" : climateLabels[series],
        stage === "common_reference" ? "Anomalía común" : "Sin tendencia lineal", row.n_weeks,
        climateNumber(row.slope_per_year), ...[1, 4, 13, 52].map((lag) => climateNumber(row[`acf_${lag}`]))];
      for (const [index, value] of values.entries()) {
        const td = document.createElement("td");
        td.textContent = value;
        if (index >= 4) td.title = `${row[`acf_${[1, 4, 13, 52][index - 4]}_pairs`]} parejas de semanas por fecha exacta`;
        tr.append(td);
      }
      body.append(tr);
    }
  }
  renderClimateValidation(assessments);
}

function renderClimateValidation(assessments) {
  const regionInput = document.querySelector("#climate-validation-region");
  const region = regionInput.value;
  const name = regionInput.selectedOptions[0]?.textContent || region;
  const block = document.querySelector("#climate-validation-block").value;
  document.querySelector("#climate-validation-caption").textContent =
    `${name} · ajuste 2008–2019 → comprobación 2022–2025`;
  const assessmentBody = document.querySelector("#climate-validation-table");
  assessmentBody.replaceChildren();
  const selected = assessments.filter((row) => row.region === region);
  let estimated = 0, improved = 0;
  for (const row of selected) {
    const tr = document.createElement("tr");
    let values;
    if (row.status !== "estimated") {
      values = [climateLabels[row.variable], "Sin estimación: datos insuficientes"];
    } else {
      estimated += 1;
      if (Number(row.relative_mse_gain) > 0) improved += 1;
      const lower = row[`gain_lower_${block}`], upper = row[`gain_upper_${block}`];
      const interval = lower === "" || upper === "" ? "sin intervalo estimable"
        : `[${climateNumber(100 * Number(lower), 1)}; ${climateNumber(100 * Number(upper), 1)}]`;
      values = [climateLabels[row.variable], climateNumber(row.selected_lag, 0), climateNumber(row.assessment_pairs, 0),
        climateNumber(row.training_pearson), climateNumber(row.assessment_pearson),
        climateNumber(row.baseline_rmse), climateNumber(row.climate_rmse),
        `${climateNumber(100 * Number(row.relative_mse_gain), 1)} % ${interval}`];
    }
    for (const [index, value] of values.entries()) {
      const td = document.createElement("td");
      td.textContent = value;
      if (row.status !== "estimated" && index === 1) td.colSpan = 7;
      tr.append(td);
    }
    assessmentBody.append(tr);
  }
  document.querySelector("#climate-validation-summary").textContent =
    `${estimated} variables evaluables; ${improved} reducen el error cuadrático medio frente al referente sin clima. ` +
    `Intervalos nominales por bloques de ${block} semanas. Un valor positivo aislado no demuestra una mejora estable ni un efecto causal.`;
}

async function initClimateRobustness() {
  try {
    const responses = await Promise.all([
      fetch("data_processed/clima_rezagos/climate_temporal_diagnostics.csv?v=20261030-common-reference"),
      fetch("data_processed/clima_rezagos/climate_temporal_validation.csv?v=20261030-common-reference"),
      fetch("data_processed/estacionalidad/department_phase_2008_2025.csv?v=20261028"),
    ]);
    if (responses.some((response) => !response.ok)) throw new Error("No se pudieron cargar los diagnósticos climáticos");
    const [diagnostics, assessments, departments] = await Promise.all(responses.map(async (response) => climateCsv(await response.text())));
    const names = {"88": "San Andrés y Providencia",
      ...Object.fromEntries(departments.map((row) => [row.department_code, row.department]))};
    const regionInput = document.querySelector("#climate-validation-region");
    regionInput.replaceChildren();
    for (const region of new Set(assessments.map((row) => row.region))) {
      const option = document.createElement("option");
      option.value = region;
      option.textContent = region === "CO" ? "Colombia" : thermalFloorLabels[region] || names[region] || region;
      regionInput.append(option);
    }
    regionInput.value = "PISO_FRIO";
    const renderValidation = () => renderClimateValidation(assessments);
    regionInput.addEventListener("change", renderValidation);
    const render = () => renderClimateRobustness(diagnostics, assessments);
    document.addEventListener("climate-selection-change", render);
    document.querySelector("#climate-diagnostics-variable").addEventListener("change", render);
    document.querySelector("#climate-validation-block").addEventListener("change", renderValidation);
    render();
  } catch (error) {
    document.querySelector("#climate-validation-summary").textContent = error.message;
    console.error(error);
  }
}

document.addEventListener("DOMContentLoaded", initClimateRobustness);
