"use strict";

const secondaryAnnualUrl = "data_processed/analisis_secundarios/secondary_annual_2008_2025.csv?v=20261028-severity-v3";
const secondaryBreakdownUrl = "data_processed/analisis_secundarios/secondary_breakdown_2008_2025.csv?v=20261028-secondary-v2";
const secondarySeverityAgeUrl = "data_processed/analisis_secundarios/secondary_hospital_age_2008_2025.csv?v=20261028-death-age-v2";
const secondaryAgeGroups = [
  ["all", "Todos"],
  ["under_1", "Menores de 1 año"],
  ["1_4", "1–4 años"],
  ["5_14", "5–14 años"],
  ["15_49", "15–49 años"],
  ["50_plus", "50 años o más"],
];
const secondaryAgeColors = ["#173042", "#167f79", "#d07837", "#3268b3", "#7651a1", "#bd5174"];
const secondaryInteger = new Intl.NumberFormat("es-CO");
const secondaryDecimal = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 1, maximumFractionDigits: 1,
});
const delayFields = [
  ["0 días", "demora_0", "demora_0_pct"],
  ["1–3 días", "demora_1_3", "demora_1_3_pct"],
  ["4–7 días", "demora_4_7", "demora_4_7_pct"],
  [">7 días", "demora_mas_7", "demora_mas_7_pct"],
  ["Sin fecha o fecha inversa", "demora_sin_fecha_o_inversa", "demora_sin_fecha_o_inversa_pct"],
];

function secondaryCsv(source) {
  const [header, ...lines] = source.trim().split(/\r?\n/);
  const fields = header.split(",");
  return lines.map((line) => Object.fromEntries(
    line.split(",").map((value, index) => [fields[index], value])));
}

function secondaryLineSpec(rows, series, yTitle, valueFormat = ".2f") {
  const values = rows.flatMap((row) => series.map(([name, field]) => ({
    year: Number(row.year), metric: name, value: Number(row[field]),
  })));
  return {
    $schema: "https://vega.github.io/schema/vega-lite/v6.json",
    width: "container", height: 275,
    data: { values },
    mark: { type: "line", point: { filled: true, size: 55 }, strokeWidth: 2.5 },
    encoding: {
      x: { field: "year", type: "quantitative", title: "Año epidemiológico",
        scale: { domain: [2008, 2025] }, axis: { values: [2008, 2011, 2014, 2017, 2020, 2023, 2025], format: "d" } },
      y: { field: "value", type: "quantitative", title: yTitle,
        scale: { zero: true }, axis: { format: valueFormat } },
      color: { field: "metric", type: "nominal", title: null,
        scale: { domain: series.map(([name]) => name), range: ["#167f79", "#d07837"] } },
      tooltip: [
        { field: "year", type: "quantitative", title: "Año", format: "d" },
        { field: "metric", type: "nominal", title: "Serie" },
        { field: "value", type: "quantitative", title: yTitle, format: valueFormat },
      ],
    },
  };
}

function secondaryAgeLineSpec(rows, field, yTitle, valueFormat = ".2f", selectedAges = new Set(secondaryAgeGroups.map(([key]) => key))) {
  const labels = Object.fromEntries(secondaryAgeGroups);
  const visibleGroups = secondaryAgeGroups.flatMap(([key, name], index) =>
    selectedAges.has(key) ? [[name, secondaryAgeColors[index]]] : []);
  const values = rows.filter((row) => selectedAges.has(row.age_group) && row[field] !== "")
    .map((row) => ({
      year: Number(row.year), metric: labels[row.age_group], value: Number(row[field]),
    }));
  const minimum = Math.min(...values.map((row) => row.value));
  const maximum = Math.max(...values.map((row) => row.value));
  const padding = Math.max((maximum - minimum) * 0.05, maximum * 0.01, 0.001);
  const yDomain = [Math.max(0, minimum - padding), maximum + padding];
  return {
    $schema: "https://vega.github.io/schema/vega-lite/v6.json",
    width: "container", height: 275,
    data: { values },
    mark: { type: "line", point: { filled: true, size: 45 }, strokeWidth: 2.2 },
    encoding: {
      x: { field: "year", type: "quantitative", title: "Año epidemiológico",
        scale: { domain: [2008, 2025] },
        axis: { values: [2008, 2011, 2014, 2017, 2020, 2023, 2025], format: "d" } },
      y: { field: "value", type: "quantitative", title: yTitle,
        scale: { domain: yDomain, zero: false, nice: false }, axis: { format: valueFormat } },
      color: { field: "metric", type: "nominal", title: "Grupo de edad",
        scale: { domain: visibleGroups.map(([name]) => name),
          range: visibleGroups.map(([, color]) => color) },
        legend: { orient: "bottom", columns: 2 } },
      tooltip: [
        { field: "year", type: "quantitative", title: "Año", format: "d" },
        { field: "metric", type: "nominal", title: "Grupo de edad" },
        { field: "value", type: "quantitative", title: yTitle, format: valueFormat },
      ],
    },
  };
}

function secondaryDelaySpec(rows) {
  const values = rows.flatMap((row) => delayFields.map(([category, count, share], order) => ({
    year: String(row.year), category, order, notifications: Number(row[count]),
    share: Number(row[share]),
  })));
  return {
    $schema: "https://vega.github.io/schema/vega-lite/v6.json",
    width: "container", height: 290,
    data: { values },
    mark: { type: "bar" },
    encoding: {
      x: { field: "year", type: "ordinal", title: "Año epidemiológico",
        axis: { labelAngle: -45 } },
      y: { field: "share", type: "quantitative", title: "% de todas las notificaciones",
        stack: "zero", scale: { domain: [0, 100] } },
      color: { field: "category", type: "nominal", title: "Demora desde síntomas",
        scale: { domain: delayFields.map(([name]) => name),
          range: ["#167f79", "#4d9ec1", "#d2ab50", "#c6674b", "#aeb7bf"] },
        legend: { orient: "bottom", columns: 3 } },
      order: { field: "order", type: "quantitative" },
      tooltip: [
        { field: "year", type: "nominal", title: "Año" },
        { field: "category", type: "nominal", title: "Demora" },
        { field: "notifications", type: "quantitative", title: "Notificaciones", format: ",d" },
        { field: "share", type: "quantitative", title: "% de todas", format: ".1f" },
      ],
    },
  };
}

async function embedSecondaryChart(selector, spec) {
  const element = document.querySelector(selector);
  try {
    if (typeof vegaEmbed !== "function") throw new Error("Vega-Lite no está disponible");
    await vegaEmbed(element, spec, {
      renderer: "svg", actions: { export: true, source: false, compiled: false, editor: false },
    });
  } catch (error) {
    element.textContent = "No se pudo mostrar el gráfico: " + error.message;
  }
}

function initSecondaryBreakdown(rows) {
  const dimension = document.querySelector("#secondary-dimension");
  const year = document.querySelector("#secondary-year");
  const body = document.querySelector("#secondary-breakdown-table");
  for (const value of [...new Set(rows.map((row) => row.dimension))]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    dimension.append(option);
  }
  for (const value of [...new Set(rows.map((row) => row.year))].reverse()) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    year.append(option);
  }
  function render() {
    const fragment = document.createDocumentFragment();
    for (const item of rows.filter((row) => row.dimension === dimension.value
        && row.year === year.value)) {
      const tr = document.createElement("tr");
      for (const text of [item.category,
        item.notifications === "" ? "Sin dato" : secondaryInteger.format(Number(item.notifications)),
        item.share_of_all_pct === "" ? "—" : secondaryDecimal.format(Number(item.share_of_all_pct))]) {
        const td = document.createElement("td");
        td.textContent = text;
        tr.append(td);
      }
      fragment.append(tr);
    }
    body.replaceChildren(fragment);
  }
  dimension.addEventListener("change", render);
  year.addEventListener("change", render);
  render();
}

function initSeverityAgeCharts(rows, outcome) {
  const death = outcome === "death";
  const prefix = death ? "#secondary-death" : "#secondary-hospital";
  const options = document.querySelector(prefix + "-age-options");
  const label = death ? "Fallecimientos" : "Hospitalizaciones";
  const countField = death ? "deaths" : "hospitalizations";
  const populationField = death ? "deaths_per_100k" : "hospitalizations_per_100k";
  const caseField = death ? "deaths_per_100_cases" : "hospitalizations_per_100_cases";
  for (const [index, [key, name]] of secondaryAgeGroups.entries()) {
    const ageLabel = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = key;
    checkbox.checked = true;
    const swatch = document.createElement("span");
    swatch.className = "secondary-age-swatch";
    swatch.style.backgroundColor = secondaryAgeColors[index];
    swatch.setAttribute("aria-hidden", "true");
    ageLabel.append(checkbox, swatch, document.createTextNode(name));
    options.append(ageLabel);
  }
  let renderQueue = Promise.resolve();
  let latestRender = 0;
  function render() {
    const version = ++latestRender;
    const selectedAges = new Set([...options.querySelectorAll("input:checked")]
      .map((input) => input.value));
    renderQueue = renderQueue.then(async () => {
      if (version !== latestRender) return;
      if (selectedAges.size === 0) {
        for (const suffix of ["-count", "-pop", "-case"]) {
          document.querySelector(prefix + suffix).textContent = "Seleccione al menos un grupo de edad.";
        }
        return;
      }
      await Promise.all([
        embedSecondaryChart(prefix + "-count", secondaryAgeLineSpec(rows, countField,
          death ? "Fallecimientos registrados" : "Notificaciones hospitalizadas", ",d", selectedAges)),
        embedSecondaryChart(prefix + "-pop", secondaryAgeLineSpec(rows, populationField,
          label + " por 100.000 habitantes", death ? ".3f" : ".2f", selectedAges)),
        embedSecondaryChart(prefix + "-case", secondaryAgeLineSpec(rows, caseField,
          label + " por 100 notificaciones", death ? ".3f" : ".2f", selectedAges)),
      ]);
    });
    return renderQueue;
  }
  options.addEventListener("change", render);
  return render();
}

async function initSecondary() {
  const [annualResponse, breakdownResponse, severityAgeResponse] = await Promise.all([
    fetch(secondaryAnnualUrl), fetch(secondaryBreakdownUrl), fetch(secondarySeverityAgeUrl),
  ]);
  if (!annualResponse.ok || !breakdownResponse.ok || !severityAgeResponse.ok) {
    throw new Error("No se pudieron cargar los datos");
  }
  const [annual, breakdown, severityAge] = await Promise.all([
    annualResponse.text().then(secondaryCsv), breakdownResponse.text().then(secondaryCsv),
    severityAgeResponse.text().then(secondaryCsv),
  ]);
  initSecondaryBreakdown(breakdown);
  await Promise.all([
    initSeverityAgeCharts(severityAge, "hospital"),
    initSeverityAgeCharts(severityAge, "death"),
    embedSecondaryChart("#secondary-urban-rural", secondaryLineSpec(annual,
      [["Cabecera", "incidencia_cabecera_100k"], ["Rural", "incidencia_rural_100k"]],
      "Notificaciones por 100.000 habitantes")),
    embedSecondaryChart("#secondary-delay", secondaryDelaySpec(annual)),
  ]);
}

document.addEventListener("DOMContentLoaded", () => {
  initSecondary().catch((error) => {
    document.querySelector("#secondary-breakdown-table").textContent = error.message;
  });
});
