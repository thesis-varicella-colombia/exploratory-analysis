"use strict";

const climateLabels = {
  chirps: "Precipitación CHIRPS (mm/semana)",
  era5: "Precipitación ERA5 (mm/semana)",
  humidity_specific: "Humedad específica ERA5 (g/kg)",
  humidity_relative: "Humedad relativa ERA5 (%)",
  temperature: "Temperatura ERA5 (°C)",
};
const climateReferenceLabels = {
  common_2008_2019: "Referencia común 2008–2019",
  common_2008_2019_detrended: "Referencia común 2008–2019 · sin tendencia lineal",
  common_2008_2014: "Referencia común prevacunal 2008–2014",
  period_reference: "Referencia de cada período · sensibilidad anterior",
};
const climateReferenceNotes = {
  common_2008_2019: "Perfil estacional fijo de 2008–2019: mínimo ocho años válidos por semana y variable. Los años posteriores no se usan para calcular esa referencia. Es una descripción; conserva las tendencias y los cambios de etapa.",
  common_2008_2019_detrended: "Misma referencia 2008–2019, retirando una recta por territorio, período y variable. Es una sensibilidad descriptiva: utiliza todo el período mostrado y no representa la comprobación temporal reservada.",
  common_2008_2014: "Perfil estacional fijo de 2008–2014: mínimo cinco años válidos por semana y variable. Permite contrastar la referencia de doce años con la etapa prevacunal.",
  period_reference: "Cálculo anterior, conservado como sensibilidad. En 2020–2021 las anomalías de un año son las opuestas a las del otro: las correlaciones anuales a rezago cero coinciden por construcción y no son réplicas independientes.",
};
const climateColors = ["#167f79", "#d07837", "#6a4aa4", "#bd5174", "#3268b3"];
const thermalFloorLabels = {
  PISO_CALIDO: "Piso cálido (>24 °C)",
  PISO_TEMPLADO: "Piso templado (18–24 °C)",
  PISO_FRIO: "Piso frío (<18 °C)",
};

function climateCsv(text) {
  const [header, ...lines] = text.trim().split(/\r?\n/);
  const fields = header.split(",");
  return lines.map((line) => Object.fromEntries(
    line.split(",").map((value, index) => [fields[index], value])));
}

function climateNumber(value, digits = 3) {
  const number = Number(value);
  return value === "" || !Number.isFinite(number) ? "—" :
    new Intl.NumberFormat("es-CO", {maximumFractionDigits: digits,
      minimumFractionDigits: digits}).format(number);
}

function initClimateTableFilters(body, controls) {
  const variables = new Set(Object.keys(climateLabels));
  const lags = new Set(["0", "1", "2", "3", "4"]);
  let currentRows = [];
  function render(rows) {
    currentRows = rows;
    const fragment = document.createDocumentFragment();
    for (const variable of Object.keys(climateLabels)) {
      if (!variables.has(variable)) continue;
      for (const row of rows.filter((item) => item.variable === variable && lags.has(String(item.lag_weeks)))) {
        const tr = document.createElement("tr");
        for (const value of [climateLabels[variable], row.lag_weeks, row.n_weeks,
          climateNumber(row.pearson_r), climateNumber(row.spearman_r)]) {
          const td = document.createElement("td");
          td.textContent = value;
          tr.append(td);
        }
        fragment.append(tr);
      }
    }
    if (fragment.children.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 5;
      td.textContent = "No hay filas para los filtros seleccionados.";
      tr.append(td);
      fragment.append(tr);
    }
    body.replaceChildren(fragment);
  }
  controls.addEventListener("change", (event) => {
    const input = event.target;
    if (input.type !== "checkbox") return;
    const selected = input.name === "climate-table-variable" ? variables :
      input.name === "climate-table-lag" ? lags : null;
    if (!selected) return;
    if (input.checked) selected.add(input.value);
    else selected.delete(input.value);
    render(currentRows);
  });
  return render;
}

function climateLagSpec(rows, metric) {
  const values = rows.filter((row) => row[metric] !== "").map((row) => ({
    variable: climateLabels[row.variable],
    lag: Number(row.lag_weeks),
    coefficient: Number(row[metric]),
    weeks: Number(row.n_weeks),
  }));
  const present = Object.keys(climateLabels).filter((key) =>
    values.some((row) => row.variable === climateLabels[key]));
  const minimum = Math.min(...values.map((row) => row.coefficient));
  const maximum = Math.max(...values.map((row) => row.coefficient));
  const padding = Math.max((maximum - minimum) * 0.05, 0.01);
  const yDomain = [Math.max(-1, minimum - padding), Math.min(1, maximum + padding)];
  const x = { field: "lag", type: "quantitative", title: "Rezago (semanas)",
    scale: { domain: [0, 4] }, axis: { values: [0, 1, 2, 3, 4], format: "d" } };
  const y = { field: "coefficient", type: "quantitative", title: "Coeficiente de correlación",
    scale: { domain: yDomain, nice: false, zero: false }, axis: { format: ".2f" } };
  return {
    $schema: "https://vega.github.io/schema/vega-lite/v6.json",
    width: "container", height: 300,
    data: { values },
    layer: [
      { mark: { type: "rule", color: "#667782", strokeDash: [4, 4], clip: true },
        encoding: { y: { datum: 0 } } },
      { mark: { type: "line", point: { filled: true, size: 70 }, strokeWidth: 2.4 },
        encoding: {
          x, y,
          color: { field: "variable", type: "nominal", title: "Variable climática",
            scale: { domain: present.map((key) => climateLabels[key]),
              range: present.map((key) => climateColors[Object.keys(climateLabels).indexOf(key)]) },
            legend: { orient: "bottom", columns: 2 } },
          tooltip: [
            { field: "variable", type: "nominal", title: "Variable" },
            { field: "lag", type: "quantitative", title: "Rezago (semanas)", format: "d" },
            { field: "coefficient", type: "quantitative", title: metric === "pearson_r" ? "Pearson r" : "Spearman ρ", format: ".3f" },
            { field: "weeks", type: "quantitative", title: "Semanas comparadas", format: "d" },
          ],
        } },
    ],
  };
}

function climateComparisonSpec(rows, names, mode, variable, metric, period) {
  const selected = rows.filter((row) => row.period === period && row.variable === variable &&
    (mode === "floors" ? row.region.startsWith("PISO_") : /^\d{2}$/.test(row.region)));
  const codes = [...new Set(selected.map((row) => row.region))];
  if (mode === "floors") {
    const order = ["PISO_CALIDO", "PISO_TEMPLADO", "PISO_FRIO"];
    codes.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  } else {
    codes.sort((a, b) => (names[a] || a).localeCompare(names[b] || b, "es"));
  }
  const label = (code) => thermalFloorLabels[code] || names[code] || code;
  const values = selected.filter((row) => row[metric] !== "").map((row) => ({
    territory: label(row.region),
    lag: Number(row.lag_weeks),
    coefficient: Number(row[metric]),
    weeks: Number(row.n_weeks),
  }));
  return {
    $schema: "https://vega.github.io/schema/vega-lite/v6.json",
    width: "container", height: mode === "floors" ? 160 : { step: 23 },
    data: { name: "climate_comparison", values },
    mark: { type: "rect", stroke: "#ffffff", strokeWidth: 1 },
    encoding: {
      x: { field: "lag", type: "ordinal", title: "Rezago climático (semanas)",
        scale: { domain: [0, 1, 2, 3, 4] }, axis: { labelAngle: 0 } },
      y: { field: "territory", type: "nominal", title: null,
        scale: { domain: codes.map(label) }, axis: { labelLimit: 190 } },
      color: { field: "coefficient", type: "quantitative",
        title: metric === "pearson_r" ? "Pearson r" : "Spearman ρ",
        scale: { domain: [-1, 0, 1], range: ["#3268b3", "#f5f8f8", "#c25b43"], clamp: true },
        legend: { format: ".2f" } },
      tooltip: [
        { field: "territory", type: "nominal", title: "Territorio" },
        { field: "lag", type: "ordinal", title: "Rezago (semanas)" },
        { field: "coefficient", type: "quantitative",
          title: metric === "pearson_r" ? "Pearson r" : "Spearman ρ", format: ".3f" },
        { field: "weeks", type: "quantitative", title: "Semanas comparadas", format: "d" },
      ],
    },
  };
}

function initClimateComparisonPlayer(horizonInput, renderFrame) {
  const play = document.querySelector("#climate-comparison-play");
  const timeline = document.querySelector("#climate-comparison-timeline");
  const output = document.querySelector("#climate-comparison-frame");
  const speed = document.querySelector("#climate-comparison-speed");
  let running = false;
  let timer = null;
  let generation = 0;
  function frames() {
    const periods = horizonInput.value.includes("-");
    return [...horizonInput.options].map((option) => option.value)
      .filter((value) => value.includes("-") === periods);
  }
  function sync() {
    const sequence = frames();
    timeline.max = String(sequence.length - 1);
    timeline.value = String(sequence.indexOf(horizonInput.value));
    output.textContent = horizonInput.value.replace("-", "–");
    timeline.setAttribute("aria-valuetext", output.textContent);
  }
  function stop() {
    running = false;
    generation += 1;
    clearTimeout(timer);
    timer = null;
    play.textContent = "▶ Reproducir";
    play.setAttribute("aria-label", "Reproducir matriz");
  }
  function schedule() {
    const version = generation;
    timer = setTimeout(async () => {
      const sequence = frames();
      horizonInput.value = sequence[(sequence.indexOf(horizonInput.value) + 1) % sequence.length];
      sync();
      try {
        await renderFrame();
      } catch (error) {
        stop();
        console.error(error);
      }
      if (running && version === generation) schedule();
    }, 800 / Number(speed.value));
  }
  function start() {
    running = true;
    play.textContent = "⏸ Pausar";
    play.setAttribute("aria-label", "Pausar matriz");
    schedule();
  }
  play.addEventListener("click", () => running ? stop() : start());
  horizonInput.addEventListener("change", () => { stop(); sync(); });
  timeline.addEventListener("input", () => {
    stop();
    horizonInput.value = frames()[Number(timeline.value)];
    sync();
    renderFrame();
  });
  speed.addEventListener("change", () => {
    if (running) { stop(); start(); }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  window.addEventListener("pagehide", stop);
  sync();
  return { sync, stop };
}

async function initClimateLags() {
  const [sourceResponse, lagResponse, departmentResponse, annualResponse] = await Promise.all([
    fetch("data_processed/clima_rezagos/climate_source_comparison.csv?v=20261030-common-reference"),
    fetch("data_processed/clima_rezagos/climate_lag_correlations.csv?v=20261030-common-reference"),
    fetch("data_processed/estacionalidad/department_phase_2008_2025.csv?v=20261028"),
    fetch("data_processed/clima_rezagos/climate_lag_correlations_annual.csv?v=20261030-common-reference"),
  ]);
  if (![sourceResponse, lagResponse, departmentResponse, annualResponse].every((response) => response.ok)) {
    throw new Error("No se pudieron cargar los datos climáticos");
  }
  const [sources, defaultLags, departments, defaultAnnualLags] = await Promise.all(
    [sourceResponse, lagResponse, departmentResponse, annualResponse].map(async (response) =>
      climateCsv(await response.text())));
  const names = {"88": "San Andrés y Providencia",
      ...Object.fromEntries(departments.map((row) => [row.department_code, row.department]))};
  let lags = defaultLags;
  let annualLags = defaultAnnualLags;
  let activeReference = "common_2008_2019";
  let sensitivityRequest = null;
  const referenceInput = document.querySelector("#climate-reference");
  const referenceNote = document.querySelector("#climate-reference-note");
  const regionInput = document.querySelector("#climate-region");
  for (const row of sources.filter((item) => item.region !== "CO")) {
    const option = document.createElement("option");
    option.value = row.region;
    option.textContent = thermalFloorLabels[row.region] || names[row.region] || row.region;
    regionInput.append(option);
  }
  regionInput.value = "PISO_FRIO";
  const periodInput = document.querySelector("#climate-period");
  const methodInput = document.querySelector("#climate-correlation-method");
  const summary = document.querySelector("#climate-source-summary");
  const caption = document.querySelector("#climate-lag-caption");
  const body = document.querySelector("#climate-lag-table");
  const renderTable = initClimateTableFilters(body, document.querySelector("#climate-table-filters"));
  const chart = document.querySelector("#climate-lag-chart");
  const comparisonModeInput = document.querySelector("#climate-comparison-mode");
  const comparisonVariableInput = document.querySelector("#climate-comparison-variable");
  const comparisonHorizonInput = document.querySelector("#climate-comparison-horizon");
  const annualOptions = document.createElement("optgroup");
  annualOptions.label = "Años";
  for (const year of [...new Set(annualLags.map((row) => row.period))].sort()) {
    const option = document.createElement("option");
    option.value = year;
    option.textContent = year;
    annualOptions.append(option);
  }
  comparisonHorizonInput.append(annualOptions);
  const comparisonChart = document.querySelector("#climate-comparison-chart");
  const comparisonSummary = document.querySelector("#climate-comparison-summary");
  const variableOptions = document.querySelector("#climate-variable-options");
  const visibleVariables = new Set(Object.keys(climateLabels));
  let currentRows = [];
  let chartQueue = Promise.resolve();
  let chartVersion = 0;
  let comparisonQueue = Promise.resolve();
  let comparisonVersion = 0;
  let comparisonView = null;
  let comparisonViewKey = null;
  let comparisonPlayer = null;
  function renderVariableOptions(rows) {
    const metric = methodInput.value;
    const fragment = document.createDocumentFragment();
    for (const [index, key] of Object.keys(climateLabels).entries()) {
      if (!rows.some((row) => row.variable === key && row[metric] !== "")) continue;
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = key;
      checkbox.checked = visibleVariables.has(key);
      const swatch = document.createElement("span");
      swatch.className = "secondary-age-swatch";
      swatch.style.backgroundColor = climateColors[index];
      swatch.setAttribute("aria-hidden", "true");
      label.append(checkbox, swatch, document.createTextNode(climateLabels[key]));
      fragment.append(label);
    }
    variableOptions.replaceChildren(fragment);
  }
  function queueChart(selected) {
    const version = ++chartVersion;
    const metric = methodInput.value;
    const plotted = selected.filter((row) => visibleVariables.has(row.variable) && row[metric] !== "");
    chartQueue = chartQueue.catch(() => {}).then(async () => {
      if (version !== chartVersion) return;
      if (plotted.length === 0) {
        chart.textContent = "Seleccione al menos una variable climática con datos.";
        return;
      }
      if (typeof vegaEmbed !== "function") {
        chart.textContent = "No se pudo cargar el gráfico.";
        return;
      }
      try {
        await vegaEmbed(chart, climateLagSpec(plotted, metric),
          { renderer: "svg", actions: { export: true, source: false, compiled: false, editor: false } });
      } catch (error) {
        chart.textContent = "No se pudo mostrar el gráfico: " + error.message;
      }
    });
  }
  function queueComparison() {
    comparisonPlayer?.sync();
    const version = ++comparisonVersion;
    const mode = comparisonModeInput.value;
    const variable = comparisonVariableInput.value;
    const metric = methodInput.value;
    const period = comparisonHorizonInput.value;
    const comparisonRows = period.includes("-") ? lags : annualLags;
    const spec = climateComparisonSpec(comparisonRows, names, mode, variable, metric, period);
    comparisonChart.setAttribute("aria-label", `Correlación ${methodInput.selectedOptions[0].textContent} de ` +
      `${comparisonVariableInput.selectedOptions[0].textContent} por rezago y ` +
      `${mode === "floors" ? "piso térmico" : "departamento"}, ${comparisonHorizonInput.selectedOptions[0].textContent}`);
    if (spec.data.values.length === 0) {
      comparisonSummary.textContent = "No hay coeficientes estimables para esta selección.";
    } else {
      const strongest = spec.data.values.reduce((best, row) =>
        Math.abs(row.coefficient) > Math.abs(best.coefficient) ? row : best);
      const territories = new Set(spec.data.values.map((row) => row.territory)).size;
      comparisonSummary.textContent = `${territories} territorios con estimación. ` +
        `Mayor asociación absoluta visible: ${strongest.territory}, rezago ${strongest.lag}, ` +
        `${metric === "pearson_r" ? "r" : "ρ"} = ${climateNumber(strongest.coefficient)} ` +
        `(${strongest.weeks} semanas). Selección descriptiva, no un resultado validado ni causal.`;
    }
    comparisonQueue = comparisonQueue.catch(() => {}).then(async () => {
      if (version !== comparisonVersion) return;
      if (spec.data.values.length === 0) {
        comparisonView?.finalize();
        comparisonView = null;
        comparisonChart.textContent = "No hay coeficientes estimables para esta selección.";
        return;
      }
      if (typeof vegaEmbed !== "function") {
        comparisonChart.textContent = "No se pudo cargar el gráfico.";
        return;
      }
      try {
        const viewKey = JSON.stringify([mode, variable, metric, spec.encoding.y.scale.domain]);
        if (comparisonView && comparisonViewKey === viewKey && typeof vega !== "undefined") {
          await comparisonView.change("climate_comparison",
            vega.changeset().remove(() => true).insert(spec.data.values)).runAsync();
        } else {
          comparisonView?.finalize();
          comparisonView = null;
          const result = await vegaEmbed(comparisonChart, spec,
            { renderer: "svg", actions: { export: true, source: false, compiled: false, editor: false } });
          comparisonView = result.view;
          comparisonViewKey = viewKey;
        }
      } catch (error) {
        comparisonChart.textContent = "No se pudo mostrar el gráfico: " + error.message;
      }
    });
    return comparisonQueue;
  }
  function render() {
    const region = regionInput.value;
    caption.textContent = `${regionInput.selectedOptions[0].textContent}, ${periodInput.selectedOptions[0].textContent}: ` +
      `anomalía climática en t − k frente a anomalía de notificaciones en t · ${climateReferenceLabels[activeReference]}`;
    chart.setAttribute("aria-label", `Correlación ${methodInput.selectedOptions[0].textContent} por rezago para ` +
      `${regionInput.selectedOptions[0].textContent}, ${periodInput.selectedOptions[0].textContent}`);
    const source = sources.find((row) => row.region === region);
    summary.textContent = `${regionInput.selectedOptions[0].textContent}, 2008–2025: porcentaje de registros de municipio y semana ` +
      `con datos válidos (cobertura mínima del 95 %): lluvia CHIRPS ${climateNumber(source.chirps_valid_pct, 1)} %, ` +
      `lluvia ERA5 ${climateNumber(source.era5_valid_pct, 1)} %, humedad específica ERA5 ${climateNumber(source.humidity_specific_valid_pct, 1)} % ` +
      `y temperatura ERA5 ${climateNumber(source.temperature_valid_pct, 1)} %. ` +
      `En ${Number(source.paired_weeks).toLocaleString("es-CO")} registros con lluvia disponible en ambas fuentes, ` +
      `la mediana de la diferencia ERA5 menos CHIRPS es ${climateNumber(source.era5_minus_chirps_median_mm, 1)} mm por semana ` +
      `(un valor positivo indica que ERA5 estima más lluvia). La diferencia absoluta media es ` +
      `${climateNumber(source.mean_absolute_difference_mm, 1)} mm por semana: cuánto difieren, en promedio, ` +
      `sin importar cuál estima más lluvia. Este resumen abarca 2008–2025 y se actualiza con el selector Territorio de abajo.`;
    const selected = lags.filter((row) => row.region === region && row.period === periodInput.value);
    currentRows = selected;
    renderVariableOptions(selected);
    renderTable(selected);
    queueChart(selected);
    queueComparison();
    document.dispatchEvent(new Event("climate-selection-change"));
  }
  referenceInput.addEventListener("change", async () => {
    comparisonPlayer?.stop();
    const selected = referenceInput.value;
    referenceInput.disabled = true;
    referenceNote.textContent = "Cargando comparación de referencias…";
    try {
      if (selected === "common_2008_2019") {
        lags = defaultLags;
        annualLags = defaultAnnualLags;
      } else {
        if (!sensitivityRequest) {
          sensitivityRequest = Promise.all([
            fetch("data_processed/clima_rezagos/climate_lag_sensitivity.csv?v=20261030-common-reference"),
            fetch("data_processed/clima_rezagos/climate_lag_sensitivity_annual.csv?v=20261030-common-reference"),
          ]).then(async (responses) => {
            if (responses.some((response) => !response.ok)) throw new Error("No se pudieron cargar las sensibilidades");
            return Promise.all(responses.map(async (response) => climateCsv(await response.text())));
          }).catch((error) => { sensitivityRequest = null; throw error; });
        }
        const [periods, years] = await sensitivityRequest;
        lags = periods.filter((row) => row.reference === selected);
        annualLags = years.filter((row) => row.reference === selected);
      }
      activeReference = selected;
      referenceNote.textContent = climateReferenceNotes[activeReference];
      render();
    } catch (error) {
      referenceInput.value = activeReference;
      referenceNote.textContent = error.message;
    } finally {
      referenceInput.disabled = false;
    }
  });
  referenceNote.textContent = climateReferenceNotes[activeReference];
  regionInput.addEventListener("change", render);
  periodInput.addEventListener("change", render);
  methodInput.addEventListener("change", render);
  variableOptions.addEventListener("change", (event) => {
    const input = event.target;
    if (input.type !== "checkbox") return;
    if (input.checked) visibleVariables.add(input.value);
    else visibleVariables.delete(input.value);
    queueChart(currentRows);
  });
  comparisonModeInput.addEventListener("change", queueComparison);
  comparisonVariableInput.addEventListener("change", queueComparison);
  comparisonHorizonInput.addEventListener("change", queueComparison);
  comparisonPlayer = initClimateComparisonPlayer(comparisonHorizonInput, queueComparison);
  window.addEventListener("pagehide", () => comparisonView?.finalize());
  render();
}

const CLIMATE_MUNICIPAL_VARIABLE_LABELS = {
  chirps: "Precipitación CHIRPS", era5: "Precipitación ERA5",
  humidity_relative: "Humedad relativa ERA5", humidity_specific: "Humedad específica ERA5",
  temperature: "Temperatura ERA5",
};
const CLIMATE_MUNICIPAL_MAX_ROWS = 50;

async function initMunicipalClimate() {
  const body = document.querySelector("#climate-municipal-table");
  const periodInput = document.querySelector("#climate-municipal-period");
  const summary = document.querySelector("#climate-municipal-summary");
  if (!body || !periodInput) return;
  const response = await fetch("data_processed/clima_rezagos/climate_lag_correlations_municipal_summary.csv?v=20261103-municipal");
  if (!response.ok) throw new Error("No se pudo cargar las correlaciones municipales");
  const rows = vega.read(await response.text(), {type: "csv", parse: {lag_weeks: "number", n_weeks: "number", pearson_r: "number", spearman_r: "number", weeks_with_cases: "number"}});
  const number = new Intl.NumberFormat("es-CO", {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const render = () => {
    const period = periodInput.value;
    const selected = (period === "all" ? rows : rows.filter((row) => row.period === period))
      .slice().sort((a, b) => Math.abs(b.pearson_r) - Math.abs(a.pearson_r));
    const shown = selected.slice(0, CLIMATE_MUNICIPAL_MAX_ROWS);
    body.replaceChildren();
    if (!shown.length) {
      const tr = document.createElement("tr"); const td = document.createElement("td");
      td.colSpan = 9; td.textContent = "Sin municipios que superen el filtro en este período."; tr.append(td); body.append(tr);
    }
    for (const row of shown) {
      const tr = document.createElement("tr");
      const cells = [`${row.name} · ${row.codigo_municipio}`, row.department, row.period,
        CLIMATE_MUNICIPAL_VARIABLE_LABELS[row.variable] || row.variable, row.lag_weeks,
        row.n_weeks, row.weeks_with_cases, number.format(row.pearson_r), number.format(row.spearman_r)];
      cells.forEach((value, index) => {
        const cell = document.createElement(index === 0 ? "th" : "td");
        if (index === 0) cell.scope = "row";
        cell.textContent = value; tr.append(cell);
      });
      body.append(tr);
    }
    const unique = new Set(selected.map((row) => row.codigo_municipio)).size;
    summary.textContent = `${selected.length} municipios-período superan el filtro de robustez${period === "all" ? ` (${unique} municipios distintos)` : ""}; se muestran los ${Math.min(shown.length, CLIMATE_MUNICIPAL_MAX_ROWS)} de mayor |Pearson|.`;
  };
  periodInput.addEventListener("change", render);
  render();
}

document.addEventListener("DOMContentLoaded", () => {
  initClimateLags().catch((error) => {
    document.querySelector("#climate-source-summary").textContent = error.message;
  });
  initMunicipalClimate().catch((error) => {
    const summary = document.querySelector("#climate-municipal-summary");
    if (summary) summary.textContent = error.message;
  });
});
