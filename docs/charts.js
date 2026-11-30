"use strict";

const DATA_URL = "data_processed/varicela_totales_por_anio/annual_series_2007_2025.csv?v=20261023-notification";
const AGE_DATA_URL = "data_processed/varicela_grupo_edad/age_group_series_2007_2025.csv?v=20261023-notification";
const R0_AGE_DATA_URL = "data_processed/varicela_grupo_edad/r0_individual_age_2008_2025.csv?v=20261115-individual";
const WEEKLY_DATA_URL = "data_processed/evolucion_semanal/weekly_series_2007_2025.csv?v=20261023-notification";
const RT_DATA_URL = "data_processed/numero_reproductivo/rt_national_daily.csv?v=20261025-daily";
const RT_ONSET_DATA_URL = "data_processed/numero_reproductivo/rt_national_symptom_daily.csv?v=20261025-onset";
const LATITUDE_WEEK_DATA_URL = "data_processed/estacionalidad/latitude_week_heatmap.csv?v=20261023-notification";
const SEASONAL_TERRITORY_ROOT = "data_processed/estacionalidad/seasonal_territories";
const SEASONAL_PERIODS = [
  { label: "2008–2014", start: 2008, end: 2014 },
  { label: "2016–2019", start: 2016, end: 2019 },
  { label: "2022–2025", start: 2022, end: 2025 },
];
const SEASONAL_CHART_IDS = [
  "#chart-seasonal-total",
  "#chart-seasonal-2008-2014",
  "#chart-seasonal-2016-2019",
  "#chart-seasonal-2022-2025",
];
const NUMBER = new Intl.NumberFormat("es-CO");
const RATE = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SCHEMA = "https://vega.github.io/schema/vega-lite/v6.json";
const CHART_WIDTH = window.matchMedia("(max-width: 700px)").matches ? 650 : "container";
const AGE_LABELS = {
  under_1: "Menor de 1 año",
  "1_4": "1–4 años",
  "5_14": "5–14 años",
  "15_49": "15–49 años",
  "50_plus": "50 años o más",
  unknown: "Sin edad",
};
const AGE_ORDER = Object.values(AGE_LABELS);
const AGE_COLORS = ["#197f7a", "#d97736", "#7541a4", "#3569b0", "#b34b70"];
const EVENT_COLOR = "#596b75";
const PANDEMIC_COLOR = "#e8eef1";
const EMBED_OPTIONS = { renderer: "svg", actions: { export: true, source: false, compiled: false, editor: false } };
const ICONS = {
  expand: '<path d="M8 3H3v5m0-5 7 7m6 11h5v-5m0 5-7-7"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
};
const modal = document.querySelector("#chart-modal");
const modalChart = document.querySelector("#chart-modal-chart");
const modalControls = document.querySelector("#chart-modal-controls");
const modalTooltip = document.querySelector("#chart-modal-tooltip");
let modalView = null;

document.querySelector("#chart-modal-close").addEventListener("click", () => modal.close());
modal.addEventListener("close", () => {
  if (modalView) modalView.finalize();
  modalView = null;
  modalChart.replaceChildren();
  modalControls.replaceChildren();
  modalTooltip.hidden = true;
  modalTooltip.replaceChildren();
});

function showChartTooltip(tooltip, event, value) {
  if (value == null || value === "") {
    tooltip.hidden = true;
    return;
  }
  tooltip.replaceChildren();
  if (typeof value === "object" && !Array.isArray(value)) {
    const list = document.createElement("dl");
    for (const [label, content] of Object.entries(value)) {
      const name = document.createElement("dt");
      name.textContent = label;
      const detail = document.createElement("dd");
      detail.textContent = String(content);
      list.append(name, detail);
    }
    tooltip.append(list);
  } else {
    tooltip.textContent = String(value);
  }
  tooltip.hidden = false;
  const bounds = tooltip.getBoundingClientRect();
  tooltip.style.left = `${Math.max(8, Math.min(event.clientX + 12, window.innerWidth - bounds.width - 8))}px`;
  tooltip.style.top = `${Math.max(8, Math.min(event.clientY + 12, window.innerHeight - bounds.height - 8))}px`;
}

function showModalTooltip(handler, event, item, value) {
  showChartTooltip(modalTooltip, event, value);
}

async function visibleChartPng(view, chart, zoom) {
  const svgBounds = chart.querySelector("svg").getBoundingClientRect();
  const viewport = chart.getBoundingClientRect();
  const left = Math.max(svgBounds.left, viewport.left);
  const top = Math.max(svgBounds.top, viewport.top);
  const right = Math.min(svgBounds.right, viewport.left + chart.clientWidth);
  const bottom = Math.min(svgBounds.bottom, viewport.top + chart.clientHeight);
  if (right <= left || bottom <= top) throw new Error("The chart is outside the visible area");

  const source = await view.toCanvas(2 * zoom);
  const scaleX = source.width / svgBounds.width;
  const scaleY = source.height / svgBounds.height;
  const cropped = document.createElement("canvas");
  cropped.width = Math.round((right - left) * scaleX);
  cropped.height = Math.round((bottom - top) * scaleY);
  const context = cropped.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, cropped.width, cropped.height);
  context.drawImage(
    source,
    (left - svgBounds.left) * scaleX,
    (top - svgBounds.top) * scaleY,
    (right - left) * scaleX,
    (bottom - top) * scaleY,
    0, 0, cropped.width, cropped.height,
  );
  return new Promise((resolve, reject) => {
    cropped.toBlob((blob) => blob ? resolve(blob) : reject(new Error("PNG export failed")), "image/png");
  });
}

async function copyChartImage(view, status, visibleArea) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    status.textContent = "La copia de imágenes requiere HTTPS o localhost y un navegador compatible.";
    return;
  }
  try {
    const image = visibleArea
      ? visibleChartPng(view, visibleArea.chart, visibleArea.zoom)
      : view.toImageURL("png", 2)
        .then((url) => fetch(url))
        .then((response) => response.blob());
    await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]);
    status.textContent = "Imagen copiada";
  } catch (error) {
    status.textContent = "No se pudo copiar la imagen. Comprueba el permiso del portapapeles.";
    console.error(error);
  }
}

function addChartControls(container, chart, view, openModal) {
  const toolbar = document.createElement("div");
  toolbar.className = "chart-toolbar";
  const status = document.createElement("span");
  status.className = "chart-status";
  status.setAttribute("role", "status");
  const svg = chart.querySelector("svg");
  const baseWidth = Number(svg.getAttribute("width"));
  const baseHeight = Number(svg.getAttribute("height"));
  let zoom = 1;

  function button(label, title, action, icon, parent = toolbar) {
    const control = document.createElement("button");
    control.type = "button";
    control.setAttribute("aria-label", title);
    if (icon) {
      const graphic = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      graphic.setAttribute("class", "control-icon");
      graphic.setAttribute("viewBox", "0 0 24 24");
      graphic.setAttribute("aria-hidden", "true");
      graphic.innerHTML = ICONS[icon];
      control.append(graphic);
    }
    if (label) control.append(document.createTextNode(label));
    control.addEventListener("click", action);
    parent.append(control);
    return control;
  }

  let zoomOut;
  let zoomIn;
  let zoomValue;
  if (openModal) {
    button("Ampliar", "Ampliar gráfico", openModal, "expand").className = "expand-button";
  } else {
    const zoomGroup = document.createElement("span");
    zoomGroup.className = "zoom-group";
    zoomOut = button("−", "Alejar gráfico", () => changeZoom(-0.25), null, zoomGroup);
    zoomValue = document.createElement("output");
    zoomValue.className = "zoom-value";
    zoomValue.textContent = "100%";
    zoomGroup.append(zoomValue);
    zoomIn = button("+", "Acercar gráfico", () => changeZoom(0.25), null, zoomGroup);
    toolbar.append(zoomGroup);
  }
  button(openModal ? "" : "Copiar", "Copiar gráfico como imagen PNG", () => {
    const visibleArea = openModal ? null : { chart, zoom };
    copyChartImage(view, status, visibleArea);
  }, "copy");
  toolbar.append(status);
  container.append(toolbar);

  function changeZoom(step) {
    const next = Math.max(0.75, Math.min(2.5, zoom + step));
    if (next === zoom) return;
    svg.style.width = `${Math.round(baseWidth * next)}px`;
    svg.style.height = `${Math.round(baseHeight * next)}px`;
    zoom = next;
    zoomValue.textContent = `${Math.round(zoom * 100)}%`;
    zoomOut.disabled = zoom <= 0.75;
    zoomIn.disabled = zoom >= 2.5;
  }
}

async function openChartModal(title, description, spec) {
  if (modal.open) return;
  document.querySelector("#chart-modal-title").textContent = title;
  modalChart.setAttribute("aria-label", description);
  modalChart.textContent = "Cargando gráfico…";
  modal.showModal();
  try {
    const nativeVega = spec.$schema?.includes("/schema/vega/");
    const modalSpec = nativeVega
      ? { ...spec, width: Math.max(650, modalChart.clientWidth - 32), height: Math.max(450, Math.min(650, window.innerHeight * .65)) }
      : { ...spec, width: CHART_WIDTH };
    const result = await vegaEmbed(modalChart, modalSpec, { ...EMBED_OPTIONS, tooltip: showModalTooltip });
    if (!modal.open) {
      result.view.finalize();
      return;
    }
    modalView = result.view;
    addChartControls(modalControls, modalChart, modalView, null);
  } catch (error) {
    modalChart.textContent = `No se pudo ampliar el gráfico: ${error.message}`;
    console.error(error);
  }
}

async function renderChart(selector, title, spec, { annualContext = true, modalSpec = () => spec, modalTitle = () => title } = {}) {
  const chart = document.querySelector(selector);
  if (annualContext && !chart.getAttribute("aria-label").includes("Marcas de contexto")) {
    chart.setAttribute("aria-label", `${chart.getAttribute("aria-label")}. Marcas de contexto: vacuna introducida en 2015, refuerzo introducido en 2019 y pandemia en 2020–2021.`);
  }
  const result = await vegaEmbed(chart, spec, EMBED_OPTIONS);
  const controls = document.createElement("div");
  controls.className = "chart-controls";
  chart.before(controls);
  addChartControls(controls, chart, result.view, () => openChartModal(modalTitle(), chart.getAttribute("aria-label"), modalSpec()));
  return result.view;
}

function csvObjects(text) {
  const lines = text.trim().split(/\r?\n/);
  const columns = lines.shift().split(",");
  return lines.map((line) => {
    const values = line.split(",");
    return Object.fromEntries(columns.map((column, index) => [column, values[index]]));
  });
}

function parseCsv(text) {
  return csvObjects(text).map((row) => ({
      year: Number(row.year),
      notifications: Number(row.notifications),
      reporting_entities: Number(row.reporting_entities),
      population: Number(row.population),
      notification_rate_per_100k: Number(row.notification_rate_per_100k),
      official_2007_cases: row.official_2007_cases ? Number(row.official_2007_cases) : null,
  }));
}

function parseAgeCsv(text) {
  return csvObjects(text).map((row) => ({
    year: Number(row.year),
    age_group: row.age_group,
    age_label: AGE_LABELS[row.age_group],
    notifications: Number(row.notifications),
    population: row.population ? Number(row.population) : null,
    notification_rate_per_100k: row.notification_rate_per_100k ? Number(row.notification_rate_per_100k) : null,
  }));
}

function parseR0AgeCsv(text) {
  return csvObjects(text).map((row) => ({
    year: Number(row.year),
    knownCases: Number(row.known_age_cases),
    unknownCases: Number(row.unknown_age_cases),
    ageSum: Number(row.age_sum_years),
    meanAge: Number(row.mean_age_years),
  }));
}

function parseWeeklyCsv(text) {
  return csvObjects(text).map((row) => ({
    year: Number(row.year),
    week: Number(row.week),
    week_position: Number(row.week_position),
    age_group: row.age_group,
    age_label: row.age_group === "all" ? "Todas las edades" : AGE_LABELS[row.age_group],
    notifications: row.notifications === "" ? null : Number(row.notifications),
    population: Number(row.population),
    notification_rate_per_100k: row.notification_rate_per_100k === ""
      ? null : Number(row.notification_rate_per_100k),
  }));
}

function parseLatitudeWeekCsv(text) {
  return csvObjects(text).map((row) => ({
    period: row.period,
    department: row.department,
    latitude: Number(row.latitude),
    week: Number(row.week),
    mean_rate_per_100k: row.mean_rate_per_100k === "" ? null : Number(row.mean_rate_per_100k),
    sd_rate: Number(row.sd_rate),
    z_score: row.z_score === "" ? null : Number(row.z_score),
    years_with_data: Number(row.years_with_data),
  }));
}

function latitudeWeekSpec(rows, period) {
  const values = rows.filter((row) => row.period === period);
  const departmentOrder = [...new Map(values.map((row) =>
    [row.department, { name: row.department, latitude: row.latitude }])).values()]
    .sort((a, b) => b.latitude - a.latitude).map((row) => row.name);
  return {
    $schema: SCHEMA,
    width: CHART_WIDTH,
    height: { step: 21 },
    background: "transparent",
    data: { values },
    mark: { type: "rect" },
    encoding: {
      x: {
        field: "week", type: "ordinal", title: "Semana epidemiológica", sort: "ascending",
        scale: { paddingInner: 0, paddingOuter: 0 },
        axis: {
          values: [1, 5, 9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49, 52],
          labelAngle: 0, labelColor: "#425c68", titleColor: "#425c68",
        },
      },
      y: {
        field: "department", type: "ordinal", title: "Departamento (sur abajo, norte arriba)",
        scale: { domain: departmentOrder, paddingInner: 0.08, paddingOuter: 0 },
        axis: { labelLimit: 190, labelColor: "#425c68", titleColor: "#425c68" },
      },
      color: {
        field: "z_score", type: "quantitative", title: "Anomalía Z",
        condition: { test: "datum.z_score === null", value: "#dfe7e9" },
        scale: { domain: [-2, 0, 2], range: ["#3569b0", "#f7f7f4", "#c6503f"], clamp: true },
        legend: { title: "Anomalía Z", orient: "right", gradientLength: 220 },
      },
      tooltip: [
        { field: "department", title: "Departamento" },
        { field: "latitude", title: "Latitud del centroide", format: ".2f" },
        { field: "week", title: "Semana" },
        { field: "mean_rate_per_100k", title: "Tasa semanal media por 100.000", format: ".2f" },
        { field: "z_score", title: "Anomalía Z", format: ".2f" },
        { field: "years_with_data", title: "Años con datos" },
      ],
    },
    config: { view: { stroke: null }, font: "system-ui, sans-serif" },
  };
}

function initLatitudeWeekPlayer(selector, renderFrame) {
  const play = document.querySelector("#latitude-week-play");
  const timeline = document.querySelector("#latitude-week-timeline");
  const output = document.querySelector("#latitude-week-frame");
  const speed = document.querySelector("#latitude-week-speed");
  let running = false;
  let timer = null;
  let generation = 0;

  function frames() {
    const annual = /^\d{4}$/.test(selector.value);
    return [...selector.options].map((option) => option.value)
      .filter((value) => /^\d{4}$/.test(value) === annual)
      .sort((a, b) => a.localeCompare(b));
  }
  function sync() {
    const sequence = frames();
    timeline.max = String(sequence.length - 1);
    timeline.value = String(sequence.indexOf(selector.value));
    output.textContent = selector.value + (selector.value === "2007" ? " · solo diagnóstico" : "");
    timeline.setAttribute("aria-valuetext", output.textContent);
  }
  function stop() {
    running = false;
    generation += 1;
    clearTimeout(timer);
    timer = null;
    play.textContent = "▶ Reproducir";
    play.setAttribute("aria-label", "Reproducir mapa de calor");
  }
  async function update() {
    for (const control of [selector, timeline, play, speed]) control.disabled = true;
    sync();
    try {
      await renderFrame();
    } catch (error) {
      stop();
      console.error(error);
    } finally {
      for (const control of [selector, timeline, play, speed]) control.disabled = false;
    }
  }
  function schedule() {
    const version = generation;
    timer = setTimeout(async () => {
      const sequence = frames();
      selector.value = sequence[(sequence.indexOf(selector.value) + 1) % sequence.length];
      await update();
      if (running && version === generation) schedule();
    }, 1200 / Number(speed.value));
  }
  function start() {
    running = true;
    play.textContent = "⏸ Pausar";
    play.setAttribute("aria-label", "Pausar mapa de calor");
    schedule();
  }
  play.addEventListener("click", () => running ? stop() : start());
  selector.addEventListener("change", () => { stop(); return update(); });
  timeline.addEventListener("input", () => {
    stop();
    selector.value = frames()[Number(timeline.value)];
    return update();
  });
  speed.addEventListener("change", () => {
    if (running) { stop(); start(); }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  window.addEventListener("pagehide", stop);
  sync();
  for (const control of [selector, timeline, play, speed]) control.disabled = false;
}

async function loadLatitudeHeatmap() {
  const chart = document.querySelector("#chart-latitude-week");
  const selector = document.querySelector("#latitude-week-period");
  let view = null;
  try {
    const response = await fetch(LATITUDE_WEEK_DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rows = parseLatitudeWeekCsv(await response.text());
    if (rows.length !== selector.options.length * 32 * 52 ||
        rows.some((row) => !Number.isFinite(row.latitude) || !Number.isFinite(row.week) ||
          !Number.isFinite(row.sd_rate) ||
          (row.years_with_data === 0
            ? row.mean_rate_per_100k !== null || row.z_score !== null
            : !Number.isFinite(row.mean_rate_per_100k) ||
              (row.z_score === null ? row.sd_rate !== 0 : !Number.isFinite(row.z_score))))) {
      throw new Error("Los datos departamentales del mapa de calor están incompletos");
    }
    if (typeof vegaEmbed !== "function") throw new Error("Vega-Lite no está disponible");

    async function renderSelected() {
      view?.finalize();
      if (chart.previousElementSibling?.classList.contains("chart-controls")) {
        chart.previousElementSibling.remove();
      }
      chart.replaceChildren();
      const title = `Anomalía semanal por departamento · ${selector.value}${selector.value === "2007" ? " (solo diagnóstico)" : ""}`;
      chart.setAttribute("aria-label", `${title}; 32 unidades continentales ordenadas de norte arriba a sur abajo`);
      view = await renderChart("#chart-latitude-week", title, latitudeWeekSpec(rows, selector.value),
        { annualContext: false });
    }

    await renderSelected();
    initLatitudeWeekPlayer(selector, async () => {
      try {
        await renderSelected();
      } catch (error) {
        chart.textContent = `No se pudo actualizar el mapa de calor: ${error.message}`;
        throw error;
      }
    });
  } catch (error) {
    chart.textContent = `No se pudo cargar el mapa de calor: ${error.message}`;
    console.error(error);
  }
}

function linearQuantile(sortedValues, probability) {
  const index = (sortedValues.length - 1) * probability;
  const lower = Math.floor(index);
  const fraction = index - lower;
  return sortedValues[lower] + fraction * (sortedValues[Math.ceil(index)] - sortedValues[lower]);
}

function seasonalSummaryRows(rows) {
  const result = [];
  for (const period of SEASONAL_PERIODS) {
    for (const ageGroup of ["all", "5_14", "15_49"]) {
      for (let week = 1; week <= 52; week += 1) {
        const values = rows.filter((row) => row.year >= period.start && row.year <= period.end &&
          row.week === week && row.age_group === ageGroup &&
          Number.isFinite(row.notification_rate_per_100k))
          .map((row) => row.notification_rate_per_100k).sort((a, b) => a - b);
        if (values.length === 0) continue;
        result.push({
          period: period.label,
          age_group: ageGroup,
          age_label: ageGroup === "all" ? "Todas las edades" : AGE_LABELS[ageGroup],
          week,
          p25: linearQuantile(values, 0.25),
          median: linearQuantile(values, 0.5),
          p75: linearQuantile(values, 0.75),
          years_with_data: values.length,
        });
      }
    }
  }
  return result;
}

function seasonalSpec(rows, mode) {
  const isTotal = mode === "total";
  const values = rows.filter((row) => isTotal ? row.age_group === "all" :
    row.period === mode && (row.age_group === "5_14" || row.age_group === "15_49"));
  const field = isTotal ? "period" : "age_label";
  const domain = isTotal ? SEASONAL_PERIODS.map((period) => period.label) :
    [AGE_LABELS["5_14"], AGE_LABELS["15_49"]];
  const range = isTotal ? ["#197f7a", "#d97736", "#7541a4"] : ["#3569b0", "#b34b70"];
  return {
    $schema: SCHEMA,
    width: CHART_WIDTH,
    height: 300,
    background: "transparent",
    data: { name: "seasonal_data", values },
    encoding: {
      x: {
        field: "week", type: "quantitative", title: "Semana epidemiológica",
        scale: { domain: [1, 52], nice: false, zero: false },
        axis: { values: [1, 5, 9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49, 52],
          labelColor: "#425c68", titleColor: "#425c68" },
      },
      color: {
        field, type: "nominal", scale: { domain, range },
        legend: { title: isTotal ? "Periodo" : "Grupo de edad", orient: "bottom" },
      },
    },
    layer: [
      {
        mark: { type: "area", opacity: 0.18 },
        encoding: {
          y: { field: "p25", type: "quantitative", title: "Tasa semanal por 100.000",
            scale: { zero: true }, axis: { gridColor: "#e4ecee" } },
          y2: { field: "p75" },
        },
      },
      {
        mark: { type: "line", strokeWidth: 2.5 },
        encoding: { y: { field: "median", type: "quantitative" } },
      },
      {
        mark: { type: "point", filled: true, opacity: 0.01, size: 130 },
        encoding: {
          y: { field: "median", type: "quantitative" },
          tooltip: [
            { field: "period", title: "Periodo" },
            { field: "age_label", title: "Grupo de edad" },
            { field: "week", title: "Semana" },
            { field: "median", title: "Mediana", format: ".2f" },
            { field: "p25", title: "Percentil 25", format: ".2f" },
            { field: "p75", title: "Percentil 75", format: ".2f" },
            { field: "years_with_data", title: "Años con tasa" },
          ],
        },
      },
    ],
    config: { view: { stroke: null }, font: "system-ui, sans-serif" },
  };
}

async function loadSeasonalCharts(rows) {
  const controls = document.querySelector("#seasonal-filters");
  const date = document.querySelector("#seasonal-date");
  const territory = document.querySelector("#seasonal-territory");
  const status = document.querySelector("#seasonal-filter-status");
  const titles = ["Curva estacional típica: tasa total", ...SEASONAL_PERIODS.map((period) =>
    `Curva estacional: escolares y adultos · ${period.label}`)];
  let views = [];
  let currentSpecs = [];
  try {
    const response = await fetch(`${SEASONAL_TERRITORY_ROOT}/manifest.json?v=20261115`);
    if (!response.ok) throw new Error(`HTTP ${response.status} al cargar el catálogo`);
    const manifest = await response.json();
    if (manifest.version !== 1 || !Array.isArray(manifest.weeks) || !Array.isArray(manifest.entities) ||
        manifest.weeks.length < 900 || manifest.entities.length !== 1156) {
      throw new Error("Catálogo de estacionalidad incompleto");
    }
    const entities = new Map(manifest.entities.map((entity) => [entity.id, entity]));
    const departments = new Map(manifest.entities.filter((entity) => entity.dimension === "department")
      .map((entity) => [entity.code, entity.name]));
    const labels = new Map();
    const options = document.querySelector("#seasonal-territory-options");
    for (const entity of manifest.entities) {
      const label = entity.dimension === "national" ? "Colombia" : entity.dimension === "department"
        ? `Departamento · ${entity.name} (${entity.code})`
        : `${entity.name} · ${departments.get(entity.department)} (${entity.code})`;
      if (labels.has(label)) throw new Error("Territorios duplicados en el catálogo");
      labels.set(label, entity.id);
      const option = document.createElement("option");
      option.value = label;
      options.append(option);
    }
    const cache = new Map();
    async function load(entityId) {
      if (!entities.has(entityId)) throw new Error("Territorio desconocido");
      if (!cache.has(entityId)) {
        const pending = fetch(`${SEASONAL_TERRITORY_ROOT}/${entityId}.json.gz?v=20261115`)
          .then(async (result) => {
            if (!result.ok) throw new Error(`HTTP ${result.status} al cargar el territorio`);
            const bytes = await result.arrayBuffer();
            const header = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
            const content = header[0] === 0x1f && header[1] === 0x8b
              ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text()
              : new TextDecoder().decode(bytes);
            const payload = JSON.parse(content);
            if (payload.id !== entityId || !payload.series) throw new Error("Serie territorial inválida");
            for (const method of ["notification", "symptom"]) {
              for (const group of ["all", "5_14", "15_49"]) {
                const values = payload.series[method]?.[group];
                if (!Array.isArray(values) || values.length !== manifest.weeks.length ||
                    values.some((value) => value !== null && (!Number.isFinite(value) || value < 0))) {
                  throw new Error("Serie semanal incompleta o inválida");
                }
              }
            }
            return payload;
          }).catch((error) => { cache.delete(entityId); throw error; });
        cache.set(entityId, pending);
        if (cache.size > 12) cache.delete([...cache.keys()].find((key) => key !== "national"));
      }
      return cache.get(entityId);
    }
    function summaryFor(payload, method) {
      const source = [];
      for (const group of ["all", "5_14", "15_49"]) {
        payload.series[method][group].forEach((value, index) => {
          const [year, week] = manifest.weeks[index];
          source.push({ year, week, age_group: group, notification_rate_per_100k: value });
        });
      }
      return seasonalSummaryRows(source);
    }
    const national = await load("national");
    const summary = summaryFor(national, "notification");
    if (summary.length !== SEASONAL_PERIODS.length * 3 * 52) {
      throw new Error("Faltan semanas o grupos en el resumen estacional");
    }
    if (typeof vegaEmbed !== "function") throw new Error("Vega-Lite no está disponible");
    currentSpecs = [seasonalSpec(summary, "total"), ...SEASONAL_PERIODS.map((period) =>
      seasonalSpec(summary, period.label))];
    views = await Promise.all(SEASONAL_CHART_IDS.map((id, index) =>
      renderChart(id, titles[index], currentSpecs[index], { annualContext: false,
        modalSpec: () => currentSpecs[index],
        modalTitle: () => `${titles[index]} · ${territory.value} · ${date.selectedOptions[0].textContent}` })));
    territory.value = "Colombia";
    controls.disabled = false;
    status.textContent = "Colombia · fecha de notificación · tasas semanales por 100.000 habitantes.";
    let selectedId = "national";
    let version = 0;
    let queue = Promise.resolve();
    function update() {
      const id = labels.get(territory.value.trim());
      if (!id) {
        status.textContent = "Busca y selecciona un municipio o departamento de la lista.";
        return;
      }
      const current = ++version;
      const method = date.value;
      status.textContent = `Cargando ${territory.value}…`;
      load(id).then((payload) => {
        if (current !== version) return;
        const nextSummary = summaryFor(payload, method);
        if (!nextSummary.length) throw new Error("No hay tasas disponibles para esta selección");
        queue = queue.then(async () => {
          if (current !== version) return;
          views.forEach((view) => view.change("seasonal_data",
            vega.changeset().remove(() => true)).run());
          await Promise.all(views.map((view, index) => view.change("seasonal_data",
            vega.changeset().insert(nextSummary.filter((row) =>
              index === 0 ? row.age_group === "all" :
                row.period === SEASONAL_PERIODS[index - 1].label && row.age_group !== "all"))).runAsync()));
          if (current !== version) return;
          currentSpecs = [seasonalSpec(nextSummary, "total"), ...SEASONAL_PERIODS.map((period) =>
            seasonalSpec(nextSummary, period.label))];
          selectedId = id;
          SEASONAL_CHART_IDS.forEach((chartId, index) => {
            document.querySelector(chartId).setAttribute("aria-label",
              `${titles[index]} · ${territory.value} · fecha de ${method === "notification" ? "notificación" : "inicio de síntomas"}`);
          });
          status.textContent = `${territory.value} · fecha de ${method === "notification" ? "notificación" : "inicio de síntomas"} · tasas semanales por 100.000 habitantes. ` +
            "Las semanas sin datos nacionales se excluyen; un municipio sin registros en una semana observada tiene tasa cero.";
        }).catch((error) => { if (current === version) status.textContent = `No se pudieron actualizar las curvas: ${error.message}`; console.error(error); });
      }).catch((error) => { if (current === version) status.textContent = `No se pudo cargar la selección: ${error.message}`; console.error(error); });
    }
    territory.addEventListener("input", update);
    territory.addEventListener("change", update);
    date.addEventListener("change", () => {
      if (!labels.has(territory.value.trim())) territory.value = [...labels].find(([, id]) => id === selectedId)[0];
      update();
    });
  } catch (error) {
    if (!views.length) {
      const summary = seasonalSummaryRows(rows);
      if (typeof vegaEmbed === "function") {
        views = await Promise.all(SEASONAL_CHART_IDS.map((id, index) => renderChart(id, titles[index],
          seasonalSpec(summary, index === 0 ? "total" : SEASONAL_PERIODS[index - 1].label),
          { annualContext: false })));
      }
    }
    status.textContent = `No se pudieron activar los filtros: ${error.message}. Se muestran las curvas nacionales por notificación.`;
    for (const id of SEASONAL_CHART_IDS) {
      const chart = document.querySelector(id);
      if (!chart.querySelector("svg")) chart.textContent = `No se pudieron cargar las curvas estacionales: ${error.message}`;
    }
    console.error(error);
  }
}

function sharedSpec(rows, yField, yTitle) {
  return {
    $schema: SCHEMA,
    width: CHART_WIDTH,
    height: 290,
    background: "transparent",
    data: { values: rows },
    encoding: {
      x: {
        field: "year", type: "ordinal", title: "Año epidemiológico",
        axis: { labelAngle: -45, labelColor: "#425c68", titleColor: "#425c68" },
      },
      y: {
        field: yField, type: "quantitative", title: yTitle,
        scale: { zero: true },
        axis: { gridColor: "#e4ecee", labelColor: "#425c68", titleColor: "#425c68" },
      },
    },
    config: { view: { stroke: null }, font: "system-ui, sans-serif" },
  };
}

function eventLabelMark() {
  return {
    type: "text", align: "left", dx: 5, baseline: "top", fontSize: 12, fontWeight: 700,
    color: "#173042",
  };
}

function annualEventLayers() {
  return [
    {
      data: { values: [{ year: 2020 }, { year: 2021 }] },
      mark: { type: "rect", color: PANDEMIC_COLOR, opacity: 0.7 },
      encoding: { x: { field: "year", type: "ordinal" }, y: { value: 0 }, y2: { value: 290 } },
    },
    {
      data: { values: [{ year: 2015 }, { year: 2019 }] },
      mark: { type: "rule", color: EVENT_COLOR, strokeDash: [4, 3], strokeWidth: 1.5 },
      encoding: { x: { field: "year", type: "ordinal" }, y: { value: 0 }, y2: { value: 290 } },
    },
    ...[
      { year: 2015, label: "Vacuna", y: 12 },
      { year: 2019, label: "Refuerzo", y: 30 },
      { year: 2020, label: "Pandemia 2020–21", y: 48 },
    ].map(({ year, label, y }) => ({
      data: { values: [{ year, label }] },
      mark: eventLabelMark(),
      encoding: { x: { field: "year", type: "ordinal" }, y: { value: y }, text: { field: "label" } },
    })),
  ];
}

function weeklyEventLayers(rows) {
  const start = (year) => rows.find((row) => row.year === year && row.week === 1).week_position;
  return [
    {
      data: { values: [{ start: start(2020), end: start(2022) }] },
      mark: { type: "rect", color: PANDEMIC_COLOR, opacity: 0.7 },
      encoding: {
        x: { field: "start", type: "quantitative" }, x2: { field: "end" },
        y: { value: 0 }, y2: { value: 300 },
      },
    },
    {
      data: { values: [{ position: start(2015) }, { position: start(2019) }] },
      mark: { type: "rule", color: EVENT_COLOR, strokeDash: [4, 3], strokeWidth: 1.5 },
      encoding: { x: { field: "position", type: "quantitative" }, y: { value: 0 }, y2: { value: 300 } },
    },
    ...[
      { year: 2015, label: "Vacuna", y: 12 },
      { year: 2019, label: "Refuerzo", y: 30 },
      { year: 2020, label: "Pandemia 2020–21", y: 48 },
    ].map(({ year, label, y }) => ({
      data: { values: [{ position: start(year), label }] },
      mark: eventLabelMark(),
      encoding: { x: { field: "position", type: "quantitative" }, y: { value: y }, text: { field: "label" } },
    })),
  ];
}

function casesSpec(rows) {
  const [eventBand, ...eventMarks] = annualEventLayers();
  return {
    ...sharedSpec(rows, "notifications", "Notificaciones"),
    data: {name:"annual_territory",values:rows},
    layer: [
      eventBand,
      {
        mark: { type: "bar", stroke: "#fff", strokeWidth: 1, cornerRadiusTopLeft: 2, cornerRadiusTopRight: 2 },
        encoding: {
          color: { condition: { test: "datum.year === 2007", value: "#d97736" }, value: "#197f7a" },
          tooltip: [
            {field:"territory_label",title:"Territorio"},
            { field: "year", title: "Año" },
            { field: "notifications", title: "Notificaciones", format: ",d" },
            { field: "reporting_entities", title: "Entidades con registros" },
            {field:"population",title:"Población disponible",format:",d"},
          ],
        },
      },
      {
        transform: [{ filter: "datum.year === 2007 && isValid(datum.official_2007_cases)" }],
        mark: { type: "point", shape: "diamond", filled: true, size: 240, color: "#7541a4" },
        encoding: {
          y: { field: "official_2007_cases", type: "quantitative" },
          tooltip: [
            {field:"territory_label",title:"Territorio"},
            { field: "year", title: "Año" },
            { field: "official_2007_cases", title: "Documento oficial: casos", format: ",d" },
          ],
        },
      },
      ...eventMarks,
    ],
  };
}

function ratesSpec(rows) {
  const [eventBand, ...eventMarks] = annualEventLayers();
  return {
    ...sharedSpec(rows, "notification_rate_per_100k", "Notificaciones por 100.000 habitantes"),
    data: {name:"annual_territory",values:rows},
    layer: [
      eventBand,
      {
        transform: [{ filter: "datum.year >= 2008" }],
        mark: { type: "line", color: "#197f7a", strokeWidth: 3, point: { filled: true, fill: "#197f7a", size: 65 } },
        encoding: {
          tooltip: [
            {field:"territory_label",title:"Territorio"},
            { field: "year", title: "Año" },
            { field: "notification_rate_per_100k", title: "Tasa por 100.000", format: ".2f" },
            {field:"population",title:"Población disponible",format:",d"},
            {field:"missing_population_entities",title:"Entidades sin población"},
            {field:"zero_population_entities",title:"Entidades con población cero"},
            { field: "notifications", title: "Notificaciones", format: ",d" },
          ],
        },
      },
      {
        transform: [{ filter: "datum.year === 2007" }],
        mark: { type: "point", filled: true, size: 170, color: "#d97736" },
        encoding: {
          tooltip: [
            {field:"territory_label",title:"Territorio"},
            { field: "year", title: "Año cuestionado" },
            { field: "notification_rate_per_100k", title: "Tasa observada", format: ".2f" },
          ],
        },
      },
      ...eventMarks,
    ],
  };
}

function weeklySpec(rows, field) {
  const isRate = field === "notification_rate_per_100k";
  const [eventBand, ...eventMarks] = weeklyEventLayers(rows);
  const yearTicks = [...new Set(rows.filter((row) => row.week === 1).map((row) => row.week_position))].sort((a, b) => a - b);
  const groups = ["Todas las edades", ...AGE_ORDER.slice(0, 5)];
  const colors = ["#173042", ...AGE_COLORS];
  const selectedLabels = [...new Set(rows.map((row) => row.age_label))];
  const groupColor = { field: "age_label", type: "nominal", title: "Grupo de edad",
    scale: { domain: groups, range: colors }, legend: { orient: "bottom" } };
  const tooltip = [
    { field: "age_label", title: "Grupo de edad" },
    { field: "year", title: "Año epidemiológico" },
    { field: "week", title: "Semana epidemiológica" },
    { field: "notifications", title: "Notificaciones", format: ",d" },
  ];
  if (isRate) tooltip.push({ field, title: "Tasa semanal por 100.000", format: ".2f" });
  return {
    $schema: SCHEMA,
    title: `${isRate ? "Incidencia notificada" : "Notificaciones"} por semana · ${selectedLabels.join(", ")}`,
    width: CHART_WIDTH,
    height: 300,
    background: "transparent",
    data: { values: rows },
    encoding: {
      x: {
        field: "week_position", type: "quantitative", title: "Año epidemiológico",
        scale: { domain: [1, Math.max(...rows.map((row) => row.week_position))], nice: false, zero: false },
        axis: {
          values: yearTicks,
          labelExpr: `2007 + indexof(${JSON.stringify(yearTicks)}, datum.value)`,
          labelAngle: -45, labelColor: "#425c68", titleColor: "#425c68",
        },
      },
      y: {
        field, type: "quantitative",
        title: isRate ? "Notificaciones semanales por 100.000" : "Notificaciones semanales",
        scale: { zero: true },
        axis: { gridColor: "#e4ecee", labelColor: "#425c68", titleColor: "#425c68" },
      },
    },
    layer: [
      eventBand,
      {
        transform: [{ filter: "datum.year >= 2008" }],
        mark: { type: "line", strokeWidth: 1.7 },
        encoding: { color: groupColor, detail: { field: "age_group" } },
      },
      {
        transform: [{ filter: "datum.year === 2007" }],
        mark: { type: "line", color: "#d97736", strokeWidth: 1.7, strokeDash: [4, 2] },
        encoding: { detail: { field: "age_group" } },
      },
      {
        transform: [{ filter: `datum.${field} != null` }],
        mark: { type: "point", filled: true, opacity: 0.01, size: 110 },
        encoding: { tooltip },
      },
      ...eventMarks,
    ],
    config: { view: { stroke: null }, font: "system-ui, sans-serif" },
  };
}

function rtSpec(rows, { onset = false, detail = false, label = null, fullScale = false } = {}) {
  const weekStart = (year, week) => {
    const first = new Date(Date.UTC(year, 0, 4));
    first.setUTCDate(first.getUTCDate() - first.getUTCDay() + 7 * (week - 1));
    return first.toISOString().slice(0, 10);
  };
  const afterWeek = (year, week) => {
    const start = new Date(`${weekStart(year, week)}T00:00:00Z`);
    start.setUTCDate(start.getUTCDate() + 7);
    return start.toISOString().slice(0, 10);
  };
  const gapStart = weekStart(2008, 52);
  const gapEnd = afterWeek(2008, 52);
  const plottedRows = detail
    ? (rows.detailRows || rows.filter((row) => row.date >= "2013-01-01" && row.date <= "2014-03-31")) : rows;
  const caseField = onset ? "cases" : "notifications";
  const dateTitle = onset ? "Fecha de inicio de síntomas" : "Fecha de notificación";
  const summarized = !detail && rows.some((row) => row.days > 1);
  const tooltip = [
    { field: "date", type: "temporal", title: dateTitle, format: "%d/%m/%Y" },
    ...(summarized ? [
      { field: "period_start", type: "temporal", title: "Desde", format: "%d/%m/%Y" },
      { field: "period_end", type: "temporal", title: "Hasta", format: "%d/%m/%Y" },
      { field: "days", title: "Días resumidos" },
    ] : []),
    { field: "year", title: "Año epidemiológico" },
    { field: "week", title: "Semana" },
    { field: caseField, title: summarized ? "Promedio diario de casos" : onset ? "Inicios de síntomas del día" : "Notificaciones del día", format: summarized ? ".2f" : ",d" },
    { field: "window_cases", title: summarized ? "Media de casos en ventanas de 14 días" : "Casos en ventana de 14 días", format: summarized ? ".2f" : ",d" },
    { field: "rt", title: summarized ? "Rₜ (promedio de medias diarias)" : "Rₜ (media posterior)", format: ".3f" },
    { field: "rt_lower_95", title: summarized ? "Media del límite inferior diario" : "Límite inferior 95%", format: ".3f" },
    { field: "rt_upper_95", title: summarized ? "Media del límite superior diario" : "Límite superior 95%", format: ".3f" },
  ];
  const background = detail ? [
    { data: { values: [{ start: "2013-01-01", end: "2014-01-01" }] },
      mark: { type: "rect", color: "#e9d5b5", opacity: .45 },
      encoding: { x: { field: "start", type: "temporal" }, x2: { field: "end" },
        y: { value: 0 }, y2: { value: 230 } } },
  ] : [
    { data: { values: [{ start: weekStart(2020, 12), end: afterWeek(2021, 52) }] },
      mark: { type: "rect", color: PANDEMIC_COLOR, opacity: .7 },
      encoding: { x: { field: "start", type: "temporal" }, x2: { field: "end" },
        y: { value: 0 }, y2: { value: 300 } } },
    { data: { values: [{ start: gapStart, end: gapEnd }] },
      mark: { type: "rect", color: "#f5e4d3", opacity: .7 },
      encoding: { x: { field: "start", type: "temporal" }, x2: { field: "end" },
        y: { value: 0 }, y2: { value: 300 } } },
    ...(onset ? [{ data: { values: [{ start: "2013-01-01", end: "2014-01-01" }] },
      mark: { type: "rect", color: "#e9d5b5", opacity: .45 },
      encoding: { x: { field: "start", type: "temporal" }, x2: { field: "end" },
        y: { value: 0 }, y2: { value: 300 } } }] : []),
  ];
  return {
    $schema: SCHEMA,
    title: (detail ? "Inicio de síntomas · 2013–marzo de 2014 · escala completa"
      : onset ? "Rₜ por inicio de síntomas · 2008–2025"
        : "Rₜ por fecha de notificación · 2008–2025") + ` · ${label || "Colombia · todas las edades"}`,
    width: CHART_WIDTH, height: detail ? 230 : 300,
    background: "transparent", data: { values: plottedRows },
    encoding: {
      x: { field: "date", type: "temporal", title: dateTitle,
        scale: { domain: detail ? ["2013-01-01", "2014-03-31"]
          : [rows[0].date, rows.at(-1).date], nice: false },
        axis: { format: detail ? "%b %Y" : "%Y", tickCount: detail ? 6 : 18, labelAngle: -45,
          labelColor: "#425c68", titleColor: "#425c68" } },
      y: { field: "rt", type: "quantitative",
        title: onset && !detail && !fullScale ? "Rₜ estimado (vista 0–2)" : "Rₜ estimado",
        scale: onset && !detail && !fullScale ? { domain: [0, 2], nice: false } : { zero: true },
        axis: { gridColor: "#e4ecee", labelColor: "#425c68", titleColor: "#425c68" } },
    },
    layer: [
      ...background,
      { data: { values: [{ level: 1 }] }, mark: { type: "rule", color: "#334b5c", strokeDash: [5, 4] },
        encoding: { y: { field: "level" } } },
      { mark: { type: "area", color: "#197f7a", opacity: .2, clip: onset && !detail && !fullScale },
        encoding: { y: { field: "rt_lower_95" }, y2: { field: "rt_upper_95" },
          detail: { field: "segment" } } },
      { mark: { type: "line", color: "#197f7a", strokeWidth: 1.8, clip: onset && !detail && !fullScale },
        encoding: { y: { field: "rt" }, detail: { field: "segment" } } },
      ...(!detail ? [{ data: { values: [{ position: weekStart(2015, 27) }, { position: weekStart(2019, 27) }] },
        mark: { type: "rule", color: EVENT_COLOR, strokeDash: [4, 3], strokeWidth: 1.5 },
        encoding: { x: { field: "position", type: "temporal" },
          y: { value: 0 }, y2: { value: 300 } } }] : []),
      { transform: [{ filter: "datum.rt != null" }],
        mark: { type: "point", filled: true, opacity: .01, size: 110, clip: onset && !detail && !fullScale },
        encoding: { y: { field: "rt" }, tooltip } },
    ],
  };
}

function parseRtDailyRows(csv, caseField) {
  const rows = csvObjects(csv).map((row) => ({
    date: row.date, year: Number(row.year), week: Number(row.week),
    [caseField]: row[caseField] === "" ? null : Number(row[caseField]),
    rt: row.rt === "" ? null : Number(row.rt),
    rt_lower_95: row.rt_lower_95 === "" ? null : Number(row.rt_lower_95),
    rt_upper_95: row.rt_upper_95 === "" ? null : Number(row.rt_upper_95),
  }));
  let segment = 0;
  let previousFinite = false;
  for (const row of rows) {
    if (row.rt === null) {
      row.segment = null;
      previousFinite = false;
    } else {
      if (!previousFinite) segment += 1;
      row.segment = segment;
      previousFinite = true;
    }
  }
  return rows;
}

async function loadRtChart() {
  const chart = document.querySelector("#chart-rt-national");
  try {
    const response = await fetch(RT_DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rows = parseRtDailyRows(await response.text(), "notifications");
    if (rows.length !== 6580 || rows[0].date !== "2007-12-30" ||
        rows.at(-1).date !== "2026-01-03" || rows.filter((row) => row.notifications === null).length !== 7)
      throw new Error("La serie diaria de Rₜ está incompleta");
    if (typeof vegaEmbed !== "function") throw new Error("Vega-Lite no está disponible");
    await renderChart("#chart-rt-national", "Rₜ nacional diario", rtSpec(rows));
  } catch (error) {
    chart.textContent = `No se pudo cargar el gráfico de Rₜ: ${error.message}`;
    console.error(error);
  }
}

async function loadOnsetRtChart() {
  const chart = document.querySelector("#chart-rt-onset");
  const detail = document.querySelector("#chart-rt-onset-detail");
  try {
    const response = await fetch(RT_ONSET_DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rows = parseRtDailyRows(await response.text(), "cases");
    if (rows.length !== 6580 || rows[0].date !== "2007-12-30" ||
        rows.at(-1).date !== "2026-01-03" || rows.filter((row) => row.cases === null).length !== 140 ||
        rows.filter((row) => row.rt !== null).length !== 6180)
      throw new Error("La serie diaria por inicio de síntomas está incompleta");
    if (typeof vegaEmbed !== "function") throw new Error("Vega-Lite no está disponible");
    await renderChart("#chart-rt-onset", "Rₜ nacional por inicio de síntomas", rtSpec(rows, { onset: true }));
    await renderChart("#chart-rt-onset-detail", "Rₜ por inicio de síntomas en 2013–2014",
                      rtSpec(rows, { onset: true, detail: true }), { annualContext: false });
  } catch (error) {
    chart.textContent = `No se pudo cargar el Rₜ por inicio de síntomas: ${error.message}`;
    detail.textContent = `No se pudo cargar el detalle 2013–2014: ${error.message}`;
    console.error(error);
  }
}

function annualAgePopulationRows(rows) {
  const totals = new Map();
  for (const row of rows.filter((item) => item.age_group !== "unknown")) {
    const total = totals.get(row.year) ?? { year: row.year, age_group: "all",
      age_label: "Todas las edades", population: 0 };
    total.population += row.population;
    totals.set(row.year, total);
  }
  return [...rows.filter((row) => row.age_group !== "unknown")
    .map(({ year, age_group, age_label, population }) => ({ year, age_group, age_label, population })),
  ...totals.values()];
}

function ageSpec(rows, field, { includeAll = false, visibleGroups = null, yDomain = null } = {}) {
  const isRate = field === "notification_rate_per_100k";
  const isPopulation = field === "population";
  const eventLayers = isPopulation ? [] : annualEventLayers();
  const ageColors = includeAll
    ? [["Todas las edades", "#173042"], ...AGE_ORDER.slice(0, 5).map((name, index) => [name, AGE_COLORS[index]])]
    : AGE_ORDER.slice(0, 5).map((name, index) => [name, AGE_COLORS[index]]);
  const visibleColors = visibleGroups === null ? ageColors
    : ageColors.filter(([name]) => visibleGroups.has(name));
  return {
    $schema: SCHEMA,
    width: CHART_WIDTH,
    height: 290,
    background: "transparent",
    data: { values: rows.filter((row) => row.age_group !== "unknown") },
    encoding: {
      x: {
        field: "year", type: "ordinal", title: "Año epidemiológico",
        axis: { labelAngle: -45, labelColor: "#425c68", titleColor: "#425c68" },
      },
      y: {
        field, type: "quantitative",
        title: isPopulation ? "Población (habitantes)" : isRate ? "Notificaciones por 100.000" : "Notificaciones",
        scale: yDomain === null ? { zero: true } : { domain: yDomain, zero: false, nice: false },
        axis: { gridColor: "#e4ecee", labelColor: "#425c68", titleColor: "#425c68",
          ...(isPopulation ? { format: "~s" } : {}) },
      },
    },
    layer: [
      ...(isPopulation ? [] : [eventLayers[0]]),
      {
        mark: { type: "line", strokeWidth: 2.5, point: { filled: true, size: 55 } },
        encoding: {
          color: {
            field: "age_label", type: "nominal",
            scale: { domain: visibleColors.map(([name]) => name),
              range: visibleColors.map(([, color]) => color) },
            legend: { title: null, orient: "bottom", direction: "horizontal", columns: 3 },
          },
          tooltip: isPopulation
            ? [
                { field: "year", title: "Año" },
                { field: "age_label", title: "Grupo de edad" },
                { field: "population", title: "Habitantes", format: ",d" },
              ]
            : isRate
            ? [
                { field: "year", title: "Año" },
                { field: "age_label", title: "Grupo de edad" },
                { field: "notification_rate_per_100k", title: "Tasa por 100.000", format: ".2f" },
                { field: "notifications", title: "Notificaciones", format: ",d" },
                { field: "population", title: "Población", format: ",d" },
              ]
            : [
                { field: "year", title: "Año" },
                { field: "age_label", title: "Grupo de edad" },
                { field: "notifications", title: "Notificaciones", format: ",d" },
              ],
        },
      },
      ...eventLayers.slice(1),
    ],
    config: { view: { stroke: null }, font: "system-ui, sans-serif" },
  };
}

function ageChartDomain(rows, field) {
  const values = rows.map((row) => row[field]);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const padding = Math.max((maximum - minimum) * 0.05, 1);
  return [Math.max(0, minimum - padding), maximum + padding];
}

function initSelectableAgeChart(rows, { selector, optionsSelector, field, title, includeAll = false }) {
  const chart = document.querySelector(selector);
  const options = document.querySelector(optionsSelector);
  const plottedRows = includeAll ? annualAgePopulationRows(rows)
    : rows.filter((row) => row.age_group !== "unknown");
  const ageGroups = Object.entries(AGE_LABELS).filter(([key]) => key !== "unknown")
    .map(([key, name], index) => [key, name, AGE_COLORS[index]]);
  const groups = includeAll ? [["all", "Todas las edades", "#173042"], ...ageGroups] : ageGroups;
  for (const [key, name, color] of groups) {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = key;
    checkbox.checked = true;
    const swatch = document.createElement("span");
    swatch.className = "secondary-age-swatch";
    swatch.style.backgroundColor = color;
    swatch.setAttribute("aria-hidden", "true");
    label.append(checkbox, swatch, document.createTextNode(name));
    options.append(label);
  }
  let view = null;
  let renderQueue = Promise.resolve();
  let latestRender = 0;
  function render() {
    const version = ++latestRender;
    const selected = new Set([...options.querySelectorAll("input:checked")]
      .map((input) => input.value));
    renderQueue = renderQueue.then(async () => {
      if (version !== latestRender) return;
      view?.finalize();
      view = null;
      if (chart.previousElementSibling?.classList.contains("chart-controls")) {
        chart.previousElementSibling.remove();
      }
      chart.replaceChildren();
      const visibleRows = plottedRows.filter((row) => selected.has(row.age_group));
      if (visibleRows.length === 0) {
        chart.textContent = "Seleccione al menos un grupo de edad.";
        return;
      }
      const visibleGroups = new Set(groups.filter(([key]) => selected.has(key)).map(([, name]) => name));
      view = await renderChart(selector, title,
        ageSpec(visibleRows, field, { includeAll,
          visibleGroups, yDomain: ageChartDomain(visibleRows, field) }),
        { annualContext: field !== "population" });
    }).catch((error) => {
      chart.textContent = `No se pudo mostrar el gráfico por edad: ${error.message}`;
      console.error(error);
    });
    return renderQueue;
  }
  options.addEventListener("change", render);
  return render();
}

function ageShiftSpec(rows) {
  const totals = new Map();
  for (const row of rows) totals.set(row.year, (totals.get(row.year) ?? 0) + row.notifications);
  const values = rows.map((row) => ({
    year: row.year,
    age_label: row.age_label,
    age_order: AGE_ORDER.indexOf(row.age_label),
    notifications: row.notifications,
    total: totals.get(row.year),
    share: row.notifications / totals.get(row.year),
  }));
  const [eventBand, ...eventMarks] = annualEventLayers();
  return {
    $schema: SCHEMA,
    width: CHART_WIDTH,
    height: 290,
    background: "transparent",
    data: { values },
    encoding: {
      x: {
        field: "year", type: "ordinal", title: "Año epidemiológico",
        axis: { labelAngle: -45, labelColor: "#425c68", titleColor: "#425c68" },
      },
      y: {
        field: "share", type: "quantitative", title: "Porcentaje de notificaciones",
        stack: "zero", scale: { domain: [0, 1] },
        axis: { format: ".0%", gridColor: "#e4ecee", labelColor: "#425c68", titleColor: "#425c68" },
      },
    },
    layer: [
      eventBand,
      {
        mark: { type: "bar", opacity: 0.9 },
        encoding: {
          color: {
            field: "age_label", type: "nominal",
            scale: { domain: AGE_ORDER, range: [...AGE_COLORS, "#91a0a8"] },
            legend: { title: "Grupo de edad", orient: "bottom", direction: "horizontal", columns: 3 },
          },
          order: { field: "age_order", type: "quantitative" },
          tooltip: [
            { field: "year", title: "Año" },
            { field: "age_label", title: "Grupo de edad" },
            { field: "notifications", title: "Notificaciones", format: ",d" },
            { field: "total", title: "Total anual", format: ",d" },
            { field: "share", title: "Participación", format: ".1%" },
          ],
        },
      },
      ...eventMarks,
    ],
    config: { view: { stroke: null }, font: "system-ui, sans-serif" },
  };
}

function ageShiftRatioRows(rows) {
  const byYear = new Map();
  for (const row of rows) {
    if (!byYear.has(row.year)) byYear.set(row.year, new Map());
    byYear.get(row.year).set(row.age_group, row);
  }
  return [...byYear].map(([year, groups]) => {
    const adult = groups.get("15_49");
    const child = groups.get("1_4");
    const adultIncidence = adult.notifications / adult.population * 100000;
    const childIncidence = child.notifications / child.population * 100000;
    return {
      year,
      adult_incidence: adultIncidence,
      child_incidence: childIncidence,
      asr: adultIncidence / childIncidence,
      inverse: childIncidence / adultIncidence,
    };
  });
}

function ageShiftRatioSpec(rows) {
  const [eventBand, ...eventMarks] = annualEventLayers();
  return {
    $schema: SCHEMA,
    width: CHART_WIDTH,
    height: 290,
    background: "transparent",
    data: { values: rows },
    encoding: {
      x: {
        field: "year", type: "ordinal", title: "Año epidemiológico",
        axis: { labelAngle: -45, labelColor: "#425c68", titleColor: "#425c68" },
      },
      y: {
        field: "asr", type: "quantitative", title: "ASR: incidencia 15–49 / incidencia 1–4",
        scale: { zero: true },
        axis: { gridColor: "#e4ecee", labelColor: "#425c68", titleColor: "#425c68", format: ".2f" },
      },
    },
    layer: [
      eventBand,
      {
        transform: [{ filter: "datum.year >= 2008" }],
        mark: { type: "line", color: "#197f7a", strokeWidth: 3, point: { filled: true, size: 65 } },
        encoding: {
          tooltip: [
            { field: "year", title: "Año" },
            { field: "asr", title: "ASR 15–49 / 1–4", format: ".3f" },
            { field: "inverse", title: "Inversa 1–4 / 15–49", format: ".2f" },
            { field: "adult_incidence", title: "Incidencia 15–49 por 100.000", format: ".2f" },
            { field: "child_incidence", title: "Incidencia 1–4 por 100.000", format: ".2f" },
          ],
        },
      },
      {
        transform: [{ filter: "datum.year === 2007" }],
        mark: { type: "point", filled: true, size: 170, color: "#d97736" },
        encoding: {
          tooltip: [
            { field: "year", title: "Año diagnóstico" },
            { field: "asr", title: "ASR 15–49 / 1–4", format: ".3f" },
            { field: "inverse", title: "Inversa 1–4 / 15–49", format: ".2f" },
          ],
        },
      },
      ...eventMarks,
    ],
    config: { view: { stroke: null }, font: "system-ui, sans-serif" },
  };
}

function ageR0Proxy(annual) {
  if (annual.length !== 18 || annual.some((row, index) =>
    row.year !== 2008 + index || row.knownCases <= 0 || row.unknownCases < 0 ||
    !Number.isFinite(row.meanAge) || !Number.isFinite(row.ageSum) ||
    Math.abs(row.ageSum / row.knownCases - row.meanAge) > 0.000001)) {
    throw new Error("The individual-age summary is incomplete or inconsistent");
  }
  const baseline = annual.filter((row) => row.year <= 2014);
  const baselineMeanAge = baseline.reduce((total, row) => total + row.meanAge, 0) / baseline.length;
  const lifeExpectancy = 75;
  const r0Proxy = 1 + lifeExpectancy / baselineMeanAge;
  const criticalImmuneFraction = 1 - 1 / r0Proxy;
  return {
    annual,
    baselineMeanAge,
    r0Proxy,
    oneDoseCoverage: criticalImmuneFraction / 0.82,
    twoDoseCoverage: criticalImmuneFraction / 0.92,
  };
}

function fillAgeR0Proxy(summary) {
  document.querySelector("#r0-age-before").textContent = `${RATE.format(summary.baselineMeanAge)} años`;
  document.querySelector("#r0-proxy").textContent = RATE.format(summary.r0Proxy);
  document.querySelector("#r0-pc-one").textContent = `${RATE.format(100 * summary.oneDoseCoverage)} %`;
  document.querySelector("#r0-pc-two").textContent = `${RATE.format(100 * summary.twoDoseCoverage)} %`;
  const body = document.querySelector("#r0-age-table");
  const fragment = document.createDocumentFragment();
  for (const row of summary.annual) {
    const tr = document.createElement("tr");
    for (const value of [row.year, NUMBER.format(row.knownCases), NUMBER.format(row.unknownCases), RATE.format(row.meanAge)]) {
      const td = document.createElement("td");
      td.textContent = value;
      tr.append(td);
    }
    fragment.append(tr);
  }
  body.replaceChildren(fragment);
}

function ageR0ThresholdSpec(summary) {
  const doseOrder = ["1 dosis", "2 dosis"];
  const reference = doseOrder.map((dose) => ({ dose, start: 90, end: 95 }));
  const thresholds = [
    { dose: "1 dosis", coverage: 100 * summary.oneDoseCoverage,
      label: `${RATE.format(100 * summary.oneDoseCoverage)} %` },
    { dose: "2 dosis", coverage: 100 * summary.twoDoseCoverage,
      label: `${RATE.format(100 * summary.twoDoseCoverage)} %` },
  ];
  const y = { field: "dose", type: "nominal", sort: doseOrder, title: null,
    axis: { labelColor: "#425c68" } };
  const x = { type: "quantitative", scale: { domain: [0, 110] },
    title: "Cobertura teórica de vacunación (%)",
    axis: { gridColor: "#e4ecee", labelColor: "#425c68", titleColor: "#425c68" } };
  return {
    $schema: SCHEMA,
    width: CHART_WIDTH,
    height: 150,
    background: "transparent",
    layer: [
      {
        data: { values: reference },
        mark: { type: "bar", size: 48, color: "#dcefd7" },
        encoding: { y, x: { ...x, field: "start" }, x2: { field: "end" } },
      },
      {
        data: { values: [{}] },
        mark: { type: "rule", strokeDash: [4, 3], color: "#6d7880" },
        encoding: { x: { datum: 100, type: "quantitative" } },
      },
      {
        data: { values: thresholds },
        mark: { type: "point", filled: true, size: 190 },
        encoding: {
          y,
          x: { ...x, field: "coverage" },
          color: { field: "dose", type: "nominal", scale: { domain: doseOrder,
            range: ["#b85f44", "#176b68"] }, legend: null },
          tooltip: [
            { field: "dose", title: "Esquema" },
            { field: "coverage", title: "Cobertura teórica (%)", format: ".2f" },
          ],
        },
      },
      {
        data: { values: thresholds },
        mark: { type: "text", align: "left", dx: 11, fontWeight: "bold", color: "#173042" },
        encoding: { y, x: { ...x, field: "coverage" }, text: { field: "label" } },
      },
    ],
    config: { view: { stroke: null }, font: "system-ui, sans-serif" },
  };
}

function infantProtectionSpec(rows) {
  const [eventBand, ...eventMarks] = annualEventLayers();
  return {
    $schema: SCHEMA,
    width: CHART_WIDTH,
    height: 290,
    background: "transparent",
    data: { values: rows.filter((row) => row.year >= 2008 && ["under_1", "1_4"].includes(row.age_group)) },
    encoding: {
      x: {
        field: "year", type: "ordinal", title: "Año epidemiológico",
        axis: { labelAngle: -45, labelColor: "#425c68", titleColor: "#425c68" },
      },
      y: {
        field: "notification_rate_per_100k", type: "quantitative",
        title: "Notificaciones por 100.000 habitantes",
        scale: { zero: true },
        axis: { gridColor: "#e4ecee", labelColor: "#425c68", titleColor: "#425c68" },
      },
    },
    layer: [
      eventBand,
      {
        mark: { type: "line", strokeWidth: 3, point: { filled: true, size: 65 } },
        encoding: {
          color: {
            field: "age_label", type: "nominal",
            scale: { domain: [AGE_LABELS.under_1, AGE_LABELS["1_4"]], range: ["#197f7a", "#3569b0"] },
            legend: { title: "Grupo de edad", orient: "bottom", direction: "horizontal" },
          },
          tooltip: [
            { field: "year", title: "Año" },
            { field: "age_label", title: "Grupo de edad" },
            { field: "notification_rate_per_100k", title: "Tasa por 100.000", format: ".2f" },
            { field: "notifications", title: "Notificaciones", format: ",d" },
            { field: "population", title: "Población", format: ",d" },
          ],
        },
      },
      ...eventMarks,
    ],
    config: { view: { stroke: null }, font: "system-ui, sans-serif" },
  };
}

async function loadAgeCharts() {
  const chartIds = ["#chart-annual-age-population", "#chart-age-cases", "#chart-age-rates", "#chart-age-shift", "#chart-age-shift-ratio", "#chart-r0-threshold", "#chart-infant-protection"];
  try {
    const [response, r0Response] = await Promise.all([fetch(AGE_DATA_URL), fetch(R0_AGE_DATA_URL)]);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    if (!r0Response.ok) throw new Error(`HTTP ${r0Response.status}`);
    const rows = parseAgeCsv(await response.text());
    const individualAges = parseR0AgeCsv(await r0Response.text());
    if (rows.length !== 114 || rows.some((row) => !row.age_label) || rows[0].year !== 2007 || rows.at(-1).year !== 2025) {
      throw new Error("The age-group series is incomplete");
    }
    for (const row of individualAges) {
      const sameYear = rows.filter((item) => item.year === row.year);
      if (sameYear.reduce((sum, item) => sum + (item.age_group === "unknown" ? 0 : item.notifications), 0) !== row.knownCases ||
          sameYear.find((item) => item.age_group === "unknown")?.notifications !== row.unknownCases) {
        throw new Error(`Individual/grouped age totals differ in ${row.year}`);
      }
    }
    const ratioRows = ageShiftRatioRows(rows);
    const r0Summary = ageR0Proxy(individualAges);
    fillAgeR0Proxy(r0Summary);
    const unknown = rows.filter((row) => row.age_group === "unknown")
      .reduce((total, row) => total + row.notifications, 0);
    document.querySelector("#age-unknown-note").textContent =
      `Entre 2007 y 2025 hay ${NUMBER.format(unknown)} notificaciones sin edad registrada.`;
    if (typeof vegaEmbed !== "function") throw new Error("Vega-Lite could not be loaded");
    await Promise.all([
      initSelectableAgeChart(rows, { selector: chartIds[0], optionsSelector: "#annual-age-population-options",
        field: "population", title: "Población anual por grupo de edad y total", includeAll: true }),
      initSelectableAgeChart(rows, { selector: chartIds[1], optionsSelector: "#age-cases-options",
        field: "notifications", title: "Casos notificados por grupo de edad" }),
      initSelectableAgeChart(rows, { selector: chartIds[2], optionsSelector: "#age-rates-options",
        field: "notification_rate_per_100k", title: "Incidencia notificada por grupo de edad" }),
      renderChart(chartIds[3], "Composición etaria de las notificaciones", ageShiftSpec(rows)),
      renderChart(chartIds[4], "Razón de incidencias 15–49 / 1–4", ageShiftRatioSpec(ratioRows)),
      renderChart(chartIds[5], "Cobertura crítica del escenario R₀", ageR0ThresholdSpec(r0Summary)),
      renderChart(chartIds[6], "Incidencia en menores de 1 año y de 1–4 años", infantProtectionSpec(rows)),
    ]);
  } catch (error) {
    showError(error);
  }

  function showError(error) {
    for (const id of chartIds) {
      const chart = document.querySelector(id);
      if (!chart.querySelector("svg")) chart.textContent = `No se pudieron cargar los gráficos por edad: ${error.message}`;
    }
    console.error(error);
  }
}

async function loadWeeklyCharts() {
  const chartIds = ["#chart-weekly-cases", "#chart-weekly-rates"];
  const options = document.querySelector("#weekly-age-options");
  let views = [];

  async function renderSelected(rows) {
    for (const [index, id] of chartIds.entries()) {
      views[index]?.finalize();
      views[index] = null;
      const chart = document.querySelector(id);
      if (chart.previousElementSibling?.classList.contains("chart-controls")) {
        chart.previousElementSibling.remove();
      }
      chart.replaceChildren();
      if (!rows.length) {
        chart.textContent = "Selecciona al menos un grupo de edad.";
        continue;
      }
      const field = index === 0 ? "notifications" : "notification_rate_per_100k";
      const title = `${index === 0 ? "Notificaciones por semana" : "Incidencia notificada por semana"} · ${[...new Set(rows.map((row) => row.age_label))].join(", ")}`;
      chart.setAttribute("aria-label", `${title}, 2007–2025; 2007 es diagnóstico`);
      views[index] = await renderChart(id, title, weeklySpec(rows, field));
    }
  }

  try {
    const response = await fetch(WEEKLY_DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rows = parseWeeklyCsv(await response.text());
    if (rows.length < 5880 || rows[0].year !== 2007 || rows[0].week !== 1 ||
        rows.at(-1).year !== 2025 || rows.at(-1).week !== 53 ||
        rows.filter((row) => row.week === 1 && row.age_group === "all").length !== 19 ||
        rows.some((row) => !row.age_label)) {
      throw new Error("The weekly series is incomplete");
    }
    const groups = [["all", "Todas las edades", "#173042"],
      ...Object.entries(AGE_LABELS).filter(([key]) => key !== "unknown")
        .map(([key, label], index) => [key, label, AGE_COLORS[index]])];
    for (const [key, name, color] of groups) {
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = key;
      checkbox.checked = key === "all";
      const swatch = document.createElement("span");
      swatch.className = "secondary-age-swatch";
      swatch.style.backgroundColor = color;
      swatch.setAttribute("aria-hidden", "true");
      label.append(checkbox, swatch, document.createTextNode(name));
      options.append(label);
    }
    let renderQueue = Promise.resolve();
    let latestRender = 0;
    function update() {
      const version = ++latestRender;
      const selected = new Set([...options.querySelectorAll("input:checked")].map((input) => input.value));
      renderQueue = renderQueue.then(async () => {
        if (version !== latestRender) return;
        const selectedRows = rows.filter((row) => selected.has(row.age_group));
        await renderSelected(selectedRows);
      }).catch((error) => console.error(error));
      return renderQueue;
    }
    options.addEventListener("change", update);
    if (typeof vegaEmbed !== "function") throw new Error("Vega-Lite could not be loaded");
    await Promise.all([update(), loadSeasonalCharts(rows)]);
    options.disabled = false;
  } catch (error) {
    for (const id of chartIds) {
      const chart = document.querySelector(id);
      if (!chart.querySelector("svg")) chart.textContent = `No se pudieron cargar los gráficos semanales: ${error.message}`;
    }
    options.disabled = true;
    for (const id of SEASONAL_CHART_IDS) {
      const chart = document.querySelector(id);
      if (!chart.querySelector("svg")) chart.textContent = `No se pudieron cargar las curvas estacionales: ${error.message}`;
    }
    console.error(error);
  }
}

async function main() {
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rows = parseCsv(await response.text());
    if (rows.length !== 19 || rows[0].year !== 2007 || rows.at(-1).year !== 2025) {
      throw new Error("The annual series does not contain all expected years");
    }
    annualTerritoryState.rows = rows.map(row=>({...row,territory_label:annualTerritoryState.label}));
    if (typeof vegaEmbed !== "function") throw new Error("Vega-Lite could not be loaded");
    const views = await Promise.all([
      renderChart("#chart-cases", "Notificaciones por año", casesSpec(annualTerritoryState.rows), {
        modalSpec:()=>casesSpec(annualTerritoryState.rows),modalTitle:()=>`Notificaciones por año · ${annualTerritoryState.label}`}),
      renderChart("#chart-rates", "Tasa anual de notificación", ratesSpec(annualTerritoryState.rows), {
        modalSpec:()=>ratesSpec(annualTerritoryState.rows),modalTitle:()=>`Tasa anual de notificación · ${annualTerritoryState.label}`}),
    ]);
    await initAnnualTerritoryFilter(views);
  } catch (error) {
    for (const id of ["#chart-cases", "#chart-rates"]) {
      const chart = document.querySelector(id);
      if (!chart.querySelector("svg")) chart.textContent = `No se pudieron cargar los gráficos: ${error.message}`;
    }
    console.error(error);
  }
}

main();
loadWeeklyCharts();
loadAgeCharts();
loadLatitudeHeatmap();
