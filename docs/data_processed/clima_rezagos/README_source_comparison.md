# Comparación de fuentes climáticas: especificaciones de los datos

## Archivo y uso en la sección 11

[climate_source_comparison.csv](climate_source_comparison.csv) alimenta el resumen de disponibilidad y diferencias entre CHIRPS y ERA5 al comienzo de la sección. Cambia con el selector principal de territorio y abarca 2008–2025, sin depender del período o la referencia de correlación.

La versión actual contiene **37 filas y 14 columnas**.
Cada fila se identifica por `region`;
esta combinación es única. Los conteos describen la versión del repositorio y
pueden cambiar al regenerar los datos.

## Diccionario de datos

| Campo | Tipo lógico | Descripción |
| --- | --- | --- |
| `region` | Texto | CO = Colombia; código departamental de dos dígitos (incluido 88, San Andrés y Providencia); o PISO_FRIO, PISO_TEMPLADO, PISO_CALIDO. Conservar los ceros iniciales. |
| `municipality_weeks` | Entero | Registros municipales-semanales del panel con población positiva; denominador de los porcentajes de disponibilidad. |
| `chirps_valid_pct` | Número | Porcentaje (0–100) de registros con lluvia CHIRPS no ausente tras exigir cobertura municipal de fuente ≥95 %. |
| `era5_valid_pct` | Número | Porcentaje (0–100) de registros con lluvia ERA5 no ausente tras exigir cobertura municipal de fuente ≥95 %. |
| `humidity_relative_valid_pct` | Número | Porcentaje (0–100) de registros con humedad relativa ERA5 no ausente tras exigir cobertura municipal de fuente ≥95 %. |
| `humidity_specific_valid_pct` | Número | Porcentaje (0–100) de registros con humedad específica ERA5 no ausente tras exigir cobertura municipal de fuente ≥95 %. |
| `temperature_valid_pct` | Número | Porcentaje (0–100) de registros con temperatura ERA5 no ausente tras exigir cobertura municipal de fuente ≥95 %. |
| `paired_weeks` | Entero | Registros de un mismo municipio y semana con lluvia disponible tanto en CHIRPS como en ERA5. |
| `era5_minus_chirps_median_mm` | Número o ausente | Mediana de ERA5 − CHIRPS en los registros emparejados, mm por semana. Positivo significa mayor estimación ERA5. |
| `mean_absolute_difference_mm` | Número o ausente | Media de |ERA5 − CHIRPS|, mm por semana. |
| `pearson_r` | Número o ausente | Pearson entre las estimaciones semanales de lluvia CHIRPS y ERA5, sin calcular anomalías. |
| `spearman_r` | Número o ausente | Spearman entre las mismas estimaciones de lluvia. |
| `selected_precipitation` | Texto | CHIRPS: fuente principal de precipitación del análisis. |
| `selected_humidity` | Texto | ERA5 specific humidity: humedad específica como medida principal de humedad. |

## Construcción y límites

`compare_sources` utiliza el panel municipal de `build_panel`, antes de la
agregación regional y de excluir las semanas 53: su universo puede incluirlas.
Los municipios se incorporan al panel cuando tienen clima y población positiva.
Cada registro municipal-semanal tiene el mismo peso en estos porcentajes y
comparaciones; no se pondera por población ni se promedian primero los municipios.

El promedio regional ponderado utilizado en las correlaciones es otro cálculo.
Aquí solo se exige dato municipal disponible después del filtro de cobertura
espacial ≥95 % de cada fuente. El 100 % expresa disponibilidad, no exactitud.
Las diferencias utilizan exclusivamente las parejas de lluvia disponibles.
Las correlaciones entre fuentes se calculan si hay más de dos parejas; una
serie constante puede producir un coeficiente ausente. No se aplica el mínimo
de 30 parejas de las correlaciones clima–notificaciones.

No intervienen notificaciones ni anomalías. Estos resultados no permiten saber
qué fuente es más precisa sin observaciones de referencia independientes.



## Formato y reproducción

CSV UTF-8, separado por comas, con punto decimal y sin índice de filas.
Los valores ausentes se exportan como campos vacíos; no equivalen a cero.
Los tipos del diccionario son lógicos: los conteos siguen siendo enteros aunque
el CSV los represente con decimales. Los valores de coma flotante se exportan
con seis decimales. Los códigos geográficos deben leerse como texto.

Generado por [`analyze_climate_lags.py`](../../../scripts/analyze_climate_lags.py). Desde la raíz del repositorio:

```bash
python scripts/analyze_climate_lags.py --source-root ../data-processing/data/processed
```

La ruta debe apuntar a los Parquet climáticos municipales. Este comando también
regenera el panel regional y las salidas de robustez.

La construcción de tasas, fuentes y anomalías está documentada en la
[metodología del cálculo](README.md).
