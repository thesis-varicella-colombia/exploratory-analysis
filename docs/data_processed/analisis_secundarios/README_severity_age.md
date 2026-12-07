# Hospitalizaciones y fallecimientos por edad

## Archivo y uso

[secondary_hospital_age_2008_2025.csv](secondary_hospital_age_2008_2025.csv) contiene 126 filas y 10 columnas. La clave única es year, age_group. Alimenta las seis gráficas de cantidad, tasa poblacional y proporción entre notificaciones de «Hospitalizaciones registradas» y «Fallecimientos registrados».

## Fuentes y cálculo

Se reconstruyen los cruces de edad y desenlace desde los CSV individuales de Sivigila. El script aplica exclusiones, homologación geográfica y año epidemiológico de FEC_NOT, y verifica los totales contra el Parquet integrado por notificación. Los grupos corresponden a menores de un año, 1–4, 5–14, 15–49, 50 o más y edad desconocida. all incluye unknown. Cada tasa usa la población del mismo grupo y año, y cada proporción sus notificaciones. unknown carece de población y tasas poblacionales. La condición final fallecido no identifica la causa de muerte.

## Diccionario de datos

| Campo | Descripción |
| --- | --- |
| `year` | Año epidemiológico de notificación, 2008–2025. |
| `age_group` | all, under_1, 1_4, 5_14, 15_49, 50_plus o unknown. |
| `cases` | Notificaciones del grupo y año. |
| `hospitalizations` | Notificaciones hospitalizadas del grupo y año. |
| `deaths` | Registros del grupo con condición final fallecido. |
| `population` | Población anual del grupo, en habitantes. Vacía para unknown. |
| `hospitalizations_per_100k` | 100000 × hospitalizations / population. |
| `hospitalizations_per_100_cases` | 100 × hospitalizations / cases. |
| `deaths_per_100k` | 100000 × deaths / population. |
| `deaths_per_100_cases` | 100 × deaths / cases. |

## Formato e interpretación

CSV UTF-8 separado por comas, con punto decimal. Año y conteos representan enteros. Las poblaciones se expresan en habitantes, las tasas por 100.000 habitantes y las proporciones en porcentajes. Las medidas calculadas se exportan con seis decimales. Los campos vacíos representan datos ausentes o medidas no calculables y se distinguen de cero. Las cifras describen registros de vigilancia.

## Generación

El [script generador](../../../scripts/generate_hospital_age_series.py) se ejecuta desde la raíz del repositorio.

```bash
.venv/bin/python scripts/generate_hospital_age_series.py
```
