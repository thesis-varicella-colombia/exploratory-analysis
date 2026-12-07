"""Build annual severity, urban/rural and surveillance summaries for the EDA site.

Run from the repository root with .venv/bin/python scripts/generate_secondary_analysis.py.
All case counts use the notification-week integrated dataset; population comes
from the complete annual municipal population file, counted once per entity.
"""

from pathlib import Path

import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
CASES = ROOT / "data/sivigila_integrado_notification_semanal_municipal.parquet"
POPULATION = ROOT / "data/population_municipal_2007_2025.csv"
OUTPUT = ROOT / "docs/data_processed/analisis_secundarios"
YEARS = range(2008, 2026)

DELAY = {
    "0 días": "casos_notificados_mismo_dia",
    "1–3 días": "casos_notificados_1_3_dias",
    "4–7 días": "casos_notificados_4_7_dias",
    ">7 días": "casos_notificados_mas_7_dias",
    "Sin fecha o fecha inversa": (
        "casos_sin_fecha_para_demora", "casos_notificados_antes_inicio_sintomas"
    ),
}
BREAKDOWN = {
    "Fuente de notificación": {
        "Rutinaria": "casos_notificacion_rutinaria",
        "Búsqueda activa institucional (BAI)": "casos_busqueda_activa_institucional",
        "Vigilancia intensificada": "casos_vigilancia_intensificada",
        "Búsqueda activa comunitaria": "casos_busqueda_activa_comunitaria",
        "Investigaciones": "casos_investigaciones",
    },
    "Clasificación inicial": {
        "Sospechoso": "casos_clasificacion_inicial_sospechosos",
        "Probable": "casos_clasificacion_inicial_probables",
        "Confirmado por laboratorio": "casos_clasificacion_inicial_confirmados_laboratorio",
        "Confirmado por clínica": "casos_clasificacion_inicial_confirmados_clinica",
        "Confirmado por nexo": "casos_clasificacion_inicial_confirmados_nexo",
    },
    "Ajuste de caso": {
        "Sin ajuste": "casos_ajuste_sin_ajuste",
        "Confirmado por laboratorio": "casos_ajuste_confirmados_laboratorio",
        "Confirmado por clínica": "casos_ajuste_confirmados_clinica",
        "Confirmado por nexo": "casos_ajuste_confirmados_nexo",
        "Otro ajuste": "casos_ajuste_otro_ajuste",
    },
    "Régimen de afiliación": {
        "Contributivo": "casos_contributivo",
        "Subsidiado": "casos_subsidiado",
        "Excepción": "casos_excepcion",
        "Especial": "casos_especial",
        "No asegurado": "casos_no_asegurado",
    },
    "Estrato socioeconómico": {
        f"Estrato {number}": f"casos_estrato_{number}" for number in range(1, 7)
    },
    "Grupos especiales": {
        "Discapacidad": "casos_discapacidad",
        "Desplazamiento": "casos_desplazados",
        "Migrantes": "casos_migrantes",
        "Población carcelaria": "casos_carcelarios",
        "Gestantes": "casos_gestantes",
        "Indigencia": "casos_indigentes",
        "ICBF": "casos_icbf",
        "Madres comunitarias": "casos_madres_comunitarias",
        "Desmovilizados": "casos_desmovilizados",
        "Centros psiquiátricos": "casos_centros_psiquiatricos",
        "Víctimas de violencia": "casos_victimas_violencia",
        "Otros grupos": "casos_otros_grupos",
    },
}
BASE = (
    "casos_total", "casos_hospitalizados", "casos_fallecidos",
    "casos_condicion_desconocida", "casos_cabecera",
    "casos_centro_poblado", "casos_rural",
)
CASE_COLUMNS = sorted({"ano_epidemiologico", *BASE,
                       *(name for value in DELAY.values() for name in (value if isinstance(value, tuple) else (value,))),
                       *(column for group in BREAKDOWN.values() for column in group.values())})
POP_COLUMNS = ["codigo_municipio", "ano_epidemiologico", "poblacion_total",
               "poblacion_cabecera", "poblacion_rural"]


def annual_cases(data):
    data = data.loc[data.ano_epidemiologico.isin(YEARS)]
    if data[CASE_COLUMNS[1:]].isna().any().any() or data[CASE_COLUMNS[1:]].lt(0).any().any():
        raise ValueError("Case counts must be present and nonnegative")
    annual = data.groupby("ano_epidemiologico", as_index=False).sum(numeric_only=True)
    annual[CASE_COLUMNS[1:]] = annual[CASE_COLUMNS[1:]].astype("int64")
    if set(annual.ano_epidemiologico) != set(YEARS):
        raise ValueError("Missing notification year")
    return annual.rename(columns={"ano_epidemiologico": "year"})


def annual_population(data):
    data = data.loc[data.ano_epidemiologico.isin(YEARS)]
    if data.duplicated(["codigo_municipio", "ano_epidemiologico"]).any():
        raise ValueError("Duplicate municipality-year population")
    if data[POP_COLUMNS[2:]].isna().any().any() or data[POP_COLUMNS[2:]].lt(0).any().any():
        raise ValueError("Population must be present and nonnegative")
    if not data.poblacion_total.eq(data.poblacion_cabecera + data.poblacion_rural).all():
        raise ValueError("Area populations do not sum to total")
    annual = data.groupby("ano_epidemiologico", as_index=False)[POP_COLUMNS[2:]].sum()
    if set(annual.ano_epidemiologico) != set(YEARS):
        raise ValueError("Missing population year")
    return annual.rename(columns={"ano_epidemiologico": "year"})


def build_annual(cases, population):
    annual = cases.merge(population, on="year", validate="one_to_one")
    annual["casos_rural_total"] = annual.casos_centro_poblado + annual.casos_rural
    if not annual.casos_total.eq(annual.casos_cabecera + annual.casos_rural_total).all():
        raise ValueError("Area case categories do not sum to total")
    if not annual.casos_hospitalizados.le(annual.casos_total).all():
        raise ValueError("Hospitalized notifications exceed all notifications")
    if not (annual.casos_fallecidos + annual.casos_condicion_desconocida).le(
            annual.casos_total).all():
        raise ValueError("Final-condition counts exceed all notifications")
    annual["hospitalizaciones_por_100k"] = (
        100_000 * annual.casos_hospitalizados / annual.poblacion_total
    )
    annual["hospitalizaciones_por_100_casos"] = (
        100 * annual.casos_hospitalizados / annual.casos_total
    )
    annual["fallecimientos_por_100k"] = (
        100_000 * annual.casos_fallecidos / annual.poblacion_total
    )
    annual["fallecimientos_por_100_casos"] = (
        100 * annual.casos_fallecidos / annual.casos_total
    )
    annual["incidencia_cabecera_100k"] = (
        100_000 * annual.casos_cabecera / annual.poblacion_cabecera
    )
    annual["incidencia_rural_100k"] = (
        100_000 * annual.casos_rural_total / annual.poblacion_rural
    )
    for label, columns in DELAY.items():
        column = "demora_" + ({"0 días": "0", "1–3 días": "1_3", "4–7 días": "4_7",
                              ">7 días": "mas_7", "Sin fecha o fecha inversa": "sin_fecha_o_inversa"}[label])
        names = columns if isinstance(columns, tuple) else (columns,)
        annual[column] = annual[list(names)].sum(axis=1)
        annual[column + "_pct"] = 100 * annual[column] / annual.casos_total
    delay_counts = ["demora_0", "demora_1_3", "demora_4_7", "demora_mas_7",
                    "demora_sin_fecha_o_inversa"]
    if not annual[delay_counts].sum(axis=1).eq(annual.casos_total).all():
        raise ValueError("Delay categories do not sum to all notifications")
    annual["demora_fecha_valida_pct"] = 100 - annual.demora_sin_fecha_o_inversa_pct
    columns = ["year", "casos_total", "casos_hospitalizados", "casos_fallecidos",
               "casos_condicion_desconocida", "poblacion_total",
               "hospitalizaciones_por_100k", "hospitalizaciones_por_100_casos",
               "fallecimientos_por_100k", "fallecimientos_por_100_casos",
               "casos_cabecera", "casos_centro_poblado", "casos_rural",
               "casos_rural_total", "poblacion_cabecera", "poblacion_rural",
               "incidencia_cabecera_100k", "incidencia_rural_100k",
               *delay_counts, *(name + "_pct" for name in delay_counts),
               "demora_fecha_valida_pct"]
    return annual[columns]


def build_breakdown(cases):
    rows = []
    for year in cases.itertuples(index=False):
        for dimension, categories in BREAKDOWN.items():
            # The raw 2008–2017 CSV fields `fuente` and `estrato` are empty.
            # Their aggregate zeros represent unavailable classification.
            available = not (year.year < 2018 and dimension in
                             {"Fuente de notificación", "Estrato socioeconómico"})
            for category, column in categories.items():
                count = int(getattr(year, column)) if available else None
                rows.append({"year": int(year.year), "dimension": dimension,
                             "category": category, "notifications": count,
                             "share_of_all_pct": 100 * count / year.casos_total
                             if available else None,
                             "all_notifications": int(year.casos_total),
                             "available": available})
    return pd.DataFrame(rows)


def main():
    case_data = pd.read_parquet(CASES, columns=CASE_COLUMNS)
    population_data = pd.read_csv(POPULATION, dtype={"codigo_municipio": str},
                                  usecols=POP_COLUMNS)
    cases = annual_cases(case_data)
    population = annual_population(population_data)
    annual = build_annual(cases, population)
    breakdown = build_breakdown(cases)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, frame in (("secondary_annual_2008_2025.csv", annual),
                        ("secondary_breakdown_2008_2025.csv", breakdown)):
        path = OUTPUT / name
        frame.to_csv(path, index=False, float_format="%.6f")
        print(f"{path.relative_to(ROOT)}: {len(frame)} rows")


if __name__ == "__main__":
    main()
