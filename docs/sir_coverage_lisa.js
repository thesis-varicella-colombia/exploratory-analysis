"use strict";

const TRIPLE_URL = "data_processed/sir_cobertura_lisa/sir_coverage_lisa_municipal_periods.csv?v=20261122-annual-cap-100";
const TRIPLE_BOUNDARIES_URL = "data_processed/cartografia/municipal_boundaries_dane.geojson";
const TRIPLE_PERIOD_DOSES = [
  ["2015-2019", "first_dose", "2015–2019 · primera dosis"],
  ["2020-2021", "first_dose", "2020–2021 · primera dosis"],
  ["2020-2021", "booster", "2020–2021 · refuerzo"],
  ["2022-2025", "first_dose", "2022–2025 · primera dosis"],
  ["2022-2025", "booster", "2022–2025 · refuerzo"],
];
const TRIPLE_CLASSES = {
  fdr: { label: "Triple cruce · HH ajustado", color: "#a51c30" },
  nominal: { label: "Triple cruce · solo HH nominal", color: "#e68a2e" },
  candidate: { label: "SIR ≥ 1 y cobertura baja · sin HH", color: "#e9c66b" },
  other: { label: "Otra combinación válida", color: "#afd0da" },
  missing: { label: "Sin cobertura válida", color: "#e1e5e7" },
};
const TRIPLE_CLASS_ORDER = [
  "fdr", "nominal", "candidate", "other", "missing",
];
const tripleNumber = new Intl.NumberFormat("es-CO");
const tripleDecimal = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const tripleProbability = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

function parseTripleCsv(source) {
  const lines = source.trim().split(/\r?\n/);
  const fields = lines.shift().split(",");
  return lines.map((line) => {
    const values = line.split(",");
    if (values.length !== fields.length) throw new Error("CSV del cruce incompleto");
    return Object.fromEntries(fields.map((field, index) => [field, values[index]]));
  });
}

function tripleClass(row, dose) {
  if (!row) return "missing";
  if (row["eligible_" + dose] !== "1") return "missing";
  if (row["triple_fdr_" + dose] === "1") return "fdr";
  if (row["triple_nominal_" + dose] === "1") return "nominal";
  if (row["candidate_" + dose] === "1") return "candidate";
  return "other";
}

function renderTripleTable(rows) {
  const body = document.querySelector("#sir-coverage-lisa-table");
  const fragment = document.createDocumentFragment();
  for (const [period, dose, label] of TRIPLE_PERIOD_DOSES) {
    const selected = rows.filter((row) => row.period === period);
    const totals = [
      selected.filter((row) => row["eligible_" + dose] === "1").length,
      selected.filter((row) => row["candidate_" + dose] === "1").length,
      selected.filter((row) => row["triple_nominal_" + dose] === "1").length,
      selected.filter((row) => row["triple_fdr_" + dose] === "1").length,
    ];
    const tr = document.createElement("tr");
    for (const value of [label, ...totals.map((count) => tripleNumber.format(count))]) {
      const td = document.createElement("td");
      td.textContent = value;
      tr.append(td);
    }
    fragment.append(tr);
  }
  body.replaceChildren(fragment);
}

function triplePopup(feature, row, dose) {
  const container = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = feature.properties.name + " (" + feature.properties.code + ")";
  container.append(title);
  const coverage = row["coverage_" + dose + "_mean"] === ""
    ? "sin dato"
    : tripleDecimal.format(Number(row["coverage_" + dose + "_mean"])) + " %";
  const lines = [
    feature.properties.department + " · " + row.period,
    "Casos observados (edad conocida): " +
      tripleNumber.format(Number(row.observed_known_age)),
    "Casos esperados: " + tripleDecimal.format(Number(row.expected_period)),
    "SIR: " + tripleDecimal.format(Number(row.sir_period)),
    "Cobertura media original: " + coverage,
    "Cobertura media con tope anual: " + (row["coverage_" + dose + "_valid_mean"] === "" ? "sin dato" : tripleDecimal.format(Number(row["coverage_" + dose + "_valid_mean"])) + " %"),
    "Años ajustados a 100 %: " + row["coverage_" + dose + "_above_100_years"],
    "LISA: " + row.cluster_nominal + " (p = " +
      tripleProbability.format(Number(row.p_two_sided)) + ")",
    "LISA ajustado: " + row.cluster_fdr + " (q = " +
      tripleProbability.format(Number(row.q_bh)) + ")",
    "Categoría del cruce: " + TRIPLE_CLASSES[tripleClass(row, dose)].label,
  ];
  for (const line of lines) {
    const element = document.createElement("div");
    element.textContent = line;
    container.append(element);
  }
  return container;
}

function renderTripleLegend(selected, dose) {
  const counts = Object.fromEntries(TRIPLE_CLASS_ORDER.map((kind) => [kind, 0]));
  for (const row of selected.values()) counts[tripleClass(row, dose)] += 1;
  const legend = document.querySelector("#sir-coverage-lisa-legend");
  const fragment = document.createDocumentFragment();
  for (const kind of TRIPLE_CLASS_ORDER) {
    const item = document.createElement("span");
    const swatch = document.createElement("i");
    swatch.className = "lisa-swatch";
    swatch.style.backgroundColor = TRIPLE_CLASSES[kind].color;
    item.append(swatch, document.createTextNode(
      TRIPLE_CLASSES[kind].label + " (" + tripleNumber.format(counts[kind]) + ")",
    ));
    fragment.append(item);
  }
  legend.replaceChildren(fragment);
  return counts;
}

async function loadTripleMap() {
  const status = document.querySelector("#sir-coverage-lisa-status");
  try {
    if (typeof L === "undefined") throw new Error("Leaflet no está disponible");
    const responses = await Promise.all([
      fetch(TRIPLE_URL), fetch(TRIPLE_BOUNDARIES_URL),
    ]);
    if (responses.some((response) => !response.ok)) {
      throw new Error("No se pudieron cargar los datos municipales");
    }
    const [csv, boundaries] = await Promise.all([
      responses[0].text(), responses[1].json(),
    ]);
    const rows = parseTripleCsv(csv);
    if (rows.length !== 1102 * 3 || boundaries.type !== "FeatureCollection") {
      throw new Error("Panel o cartografía incompletos");
    }
    const byPeriod = new Map(
      ["2015-2019", "2020-2021", "2022-2025"].map((period) => [period, new Map()]),
    );
    for (const row of rows) {
      if (!byPeriod.has(row.period) || byPeriod.get(row.period).has(row.code)) {
        throw new Error("Período o municipio duplicado en el cruce");
      }
      byPeriod.get(row.period).set(row.code, row);
    }
    if ([...byPeriod.values()].some((selected) => selected.size !== 1102)) {
      throw new Error("Faltan municipios en un período");
    }
    renderTripleTable(rows);

    const periodSelect = document.querySelector("#sir-coverage-lisa-period");
    const doseSelect = document.querySelector("#sir-coverage-lisa-dose");
    const boosterOption = doseSelect.querySelector('option[value="booster"]');
    const map = L.map("sir-coverage-lisa-map", {
      scrollWheelZoom: false,
      preferCanvas: true,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    const selection = { period: periodSelect.value, dose: doseSelect.value };
    const style = (feature) => {
      const row = byPeriod.get(selection.period).get(feature.properties.code);
      return {
        color: "#617984",
        weight: 0.35,
        fillOpacity: 0.88,
        fillColor: TRIPLE_CLASSES[tripleClass(row, selection.dose)].color,
      };
    };
    const layer = L.geoJSON(boundaries, {
      filter: (feature) => feature.properties.kind === "MUNICIPIO"
        && byPeriod.get(selection.period).has(feature.properties.code),
      style,
      onEachFeature(feature, polygon) {
        polygon.bindPopup(() => triplePopup(
          feature,
          byPeriod.get(selection.period).get(feature.properties.code),
          selection.dose,
        ));
        polygon.on("mouseover", () => polygon.setStyle({ weight: 1.8, color: "#173042" }));
        polygon.on("mouseout", () => layer.resetStyle(polygon));
      },
    }).addTo(map);
    if (layer.getLayers().length !== 1102) {
      throw new Error("El mapa no coincide con el panel de 1.102 municipios");
    }
    map.fitBounds(layer.getBounds(), { padding: [10, 10] });
    const update = () => {
      selection.period = periodSelect.value;
      selection.dose = doseSelect.value;
      const selected = byPeriod.get(selection.period);
      const counts = renderTripleLegend(selected, selection.dose);
      layer.setStyle(style);
      status.textContent = "Cruce seleccionado: " + tripleNumber.format(counts.fdr) +
        " HH ajustados y " + tripleNumber.format(counts.nominal) +
        " HH solo nominales; " + tripleNumber.format(counts.candidate) +
        " municipios con SIR ≥ 1 y cobertura baja sin HH.";
    };
    periodSelect.addEventListener("change", () => {
      boosterOption.disabled = periodSelect.value === "2015-2019";
      if (boosterOption.disabled && doseSelect.value === "booster") {
        doseSelect.value = "first_dose";
      }
      update();
    });
    doseSelect.addEventListener("change", update);
    update();
  } catch (error) {
    status.textContent = "No se pudo mostrar el cruce espacial: " + error.message;
  }
}

loadTripleMap();
