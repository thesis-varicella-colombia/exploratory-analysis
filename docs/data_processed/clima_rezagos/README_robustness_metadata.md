# Parámetros y alcance: especificaciones de los datos

## Archivo y uso en la sección 11

[`climate_robustness_metadata.json`](climate_robustness_metadata.json) registra la
configuración y algunos conteos de las salidas de robustez de la sección.
Es un objeto JSON UTF-8 con **21 campos de primer nivel**, no una tabla por
territorio. Respalda los criterios de referencia, diagnóstico y evaluación;
no alimenta directamente un gráfico ni cambia con los selectores de la página.

## Diccionario de campos

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `main_reference` | Texto | Referencia principal; common_2008_2019. |
| `reference_years` | Arreglo de enteros | Extremos inclusivos de la referencia principal: [2008, 2019], no una lista de solo dos años. |
| `minimum_reference_years` | Entero | Años válidos requeridos por semana y variable en la referencia principal: 8. |
| `sensitivity_reference_years` | Arreglo de enteros | Extremos inclusivos de la referencia alternativa: [2008, 2014]. |
| `sensitivity_minimum_years` | Entero | Años válidos requeridos por semana y variable en la referencia alternativa: 5. |
| `schemes` | Arreglo de textos | Cuatro tratamientos incluidos en los CSV de sensibilidad; consultar el diccionario de referencias. |
| `training_years` | Arreglo de enteros | Extremos inclusivos del ajuste final: [2008, 2019]. |
| `rolling_cv_years` | Arreglo de enteros | Extremos inclusivos de los años evaluados para seleccionar rezago: [2015, 2019]. |
| `assessment_years` | Arreglo de enteros | Extremos inclusivos de la evaluación posterior: [2022, 2025]. |
| `excluded_validation_years` | Arreglo de enteros | Lista de años de notificación excluidos del ajuste y evaluación: [2020, 2021]. |
| `assessment_kind` | Texto | retrospective_conditional_not_prospective_or_causal: alcance de la comprobación. |
| `lag_selection` | Texto | minimum_pooled_rolling_origin_mse_2015_2019_minimum_3_folds: menor ECM semanal agrupado, con al menos tres años evaluables. |
| `benchmark` | Texto | Modelo con referencia estacional y tendencia frente al mismo esquema más una variable climática observada. |
| `bootstrap_blocks_weeks` | Arreglo de enteros | Longitudes de bloque ofrecidas: 4, 13 y 26 semanas. |
| `bootstrap_repetitions` | Entero | Número de remuestreos por territorio, variable y longitud de bloque: 400. |
| `acf_lags` | Arreglo de enteros | Separaciones de ACF del diagnóstico: 1, 4, 13 y 52 semanas. |
| `acf_method` | Texto | Autocovarianza no ajustada / varianza, emparejada por calendario sin cerrar huecos. |
| `estimated_assessments` | Entero | Filas con status = estimated en el CSV de comprobación temporal. |
| `positive_mse_gain` | Entero | Filas estimadas cuya ganancia de ECM es estrictamente positiva. |
| `nominal_gain_interval_above_zero_block13` | Entero | Filas estimadas con límite inferior de ganancia >0 usando bloques de 13 semanas; sin ajuste múltiple. |
| `causal_effect` | Booleano | false: los resultados no son estimaciones de un efecto causal. |

## Referencias y tratamientos

| `reference` | Cálculo |
| --- | --- |
| `common_2008_2019` | Promedio por semana epidemiológica de 2008–2019; mínimo ocho años válidos. |
| `common_2008_2019_detrended` | La misma referencia; se resta además una recta por territorio, período y variable. |
| `common_2008_2014` | Promedio semanal de 2008–2014; mínimo cinco años válidos. |
| `period_reference` | Promedio de la misma semana dentro del período analizado, sin mínimo adicional de años. |

En todos los casos se resta primero la referencia de cada serie. La versión
sin tendencia es descriptiva: ajusta su recta utilizando el período completo,
incluidas sus semanas finales. No es la evaluación temporal separada de la
última tabla. En 2020–2021, la referencia por período produce anomalías opuestas
entre ambos años y correlaciones anuales a rezago cero iguales por construcción
cuando se comparan los mismos pares válidos.


## Construcción, verificación y límites

Generado por [`analyze_climate_robustness.py`](../../../scripts/analyze_climate_robustness.py), función `generate_outputs`, junto con los CSV.
Los tres conteos finales se calculan desde
[`climate_temporal_validation.csv`](climate_temporal_validation.csv), no contando
semanas o personas. En la versión actual hay 160 evaluaciones estimadas,
53 con ganancia positiva y 33 con límite nominal inferior positivo para bloques de
13 semanas. Son resultados descriptivos de múltiples combinaciones de territorio
y variable; no constituyen pruebas de causalidad ni tasas de éxito generalizables.

Los arreglos de fechas que indican extremos incluyen todos los años intermedios.
Las semanas 53, umbrales de cobertura y detalles de regresión no están todos
representados en el JSON: deben consultarse en la
[metodología de anomalías](README.md) y la
[metodología temporal](README_temporal_validation.md). Un JSON válido no garantiza
por sí solo que otros archivos pertenezcan a la misma ejecución; no incluye un
identificador de ejecución ni huellas de los datos de entrada.

Desde la raíz del repositorio:

```bash
python scripts/analyze_climate_robustness.py
```

El comando regenera el JSON y los CSV de robustez a partir del panel regional.
