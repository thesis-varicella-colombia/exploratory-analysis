# Series anuales de área de residencia y demora

## Archivo y uso

[secondary_annual_2008_2025.csv](secondary_annual_2008_2025.csv) contiene 18 filas y 29 columnas. La clave única es year. Alimenta las gráficas «Cabecera y rural» y «Oportunidad de notificación». También conserva agregados nacionales de hospitalización y fallecimientos. Las gráficas por edad utilizan el CSV descrito en [la ficha por edad](README_severity_age.md).

## Fuentes y cálculo

Los numeradores proceden del Parquet semanal por fecha de notificación. La población procede de data/population_municipal_2007_2025.csv. Las categorías de demora cubren todas las notificaciones, incluidos datos ausentes o fechas inversas. En 2013, el 58,7 % está en esta última categoría. Cabecera y rural tienen denominadores propios. La rural suma centro poblado y rural disperso.

## Diccionario de datos

| Campo | Descripción |
| --- | --- |
| `year` | Año epidemiológico de notificación, 2008–2025. |
| `casos_total` | Total de notificaciones. |
| `casos_hospitalizados` | Notificaciones con PAC_HOS = 1. |
| `casos_fallecidos` | Registros con condición final fallecido (CON_FIN = 2). |
| `casos_condicion_desconocida` | Registros sin condición final conocida. |
| `poblacion_total` | Población nacional anual, sumada una vez por municipio. |
| `hospitalizaciones_por_100k` | 100000 × casos_hospitalizados / poblacion_total. |
| `hospitalizaciones_por_100_casos` | 100 × casos_hospitalizados / casos_total. |
| `fallecimientos_por_100k` | 100000 × casos_fallecidos / poblacion_total. |
| `fallecimientos_por_100_casos` | 100 × casos_fallecidos / casos_total. |
| `casos_cabecera` | Notificaciones de cabecera municipal. |
| `casos_centro_poblado` | Notificaciones de centro poblado. |
| `casos_rural` | Notificaciones de rural disperso. |
| `casos_rural_total` | Suma de centro poblado y rural disperso. |
| `poblacion_cabecera` | Población anual de cabecera. |
| `poblacion_rural` | Población anual rural. |
| `incidencia_cabecera_100k` | 100000 × casos_cabecera / poblacion_cabecera. |
| `incidencia_rural_100k` | 100000 × casos_rural_total / poblacion_rural. |
| `demora_0` | Notificaciones mismo día. |
| `demora_1_3` | Notificaciones entre uno y tres días. |
| `demora_4_7` | Notificaciones entre cuatro y siete días. |
| `demora_mas_7` | Notificaciones más de siete días. |
| `demora_sin_fecha_o_inversa` | Notificaciones sin fecha interpretable o con notificación anterior a los síntomas. |
| `demora_0_pct` | Porcentaje de todas las notificaciones anuales en demora_0. |
| `demora_1_3_pct` | Porcentaje de todas las notificaciones anuales en demora_1_3. |
| `demora_4_7_pct` | Porcentaje de todas las notificaciones anuales en demora_4_7. |
| `demora_mas_7_pct` | Porcentaje de todas las notificaciones anuales en demora_mas_7. |
| `demora_sin_fecha_o_inversa_pct` | Porcentaje de todas las notificaciones anuales en demora_sin_fecha_o_inversa. |
| `demora_fecha_valida_pct` | 100 menos demora_sin_fecha_o_inversa_pct. |

## Formato e interpretación

CSV UTF-8 separado por comas, con punto decimal. Año y conteos representan enteros. Las poblaciones se expresan en habitantes, las tasas por 100.000 habitantes y las proporciones en porcentajes. Las medidas calculadas se exportan con seis decimales. Los campos vacíos representan datos ausentes o medidas no calculables y se distinguen de cero. Las cifras describen registros de vigilancia.

## Generación

El [script generador](../../../scripts/generate_secondary_analysis.py) se ejecuta desde la raíz del repositorio.

```bash
.venv/bin/python scripts/generate_secondary_analysis.py
```
