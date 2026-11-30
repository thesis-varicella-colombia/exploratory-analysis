# Correlaciones climáticas municipales: especificaciones de los datos

El [detalle municipal](climate_lag_correlations_municipal.csv) contiene 110.225
filas para 1.103 entidades del panel climático. Su clave es municipio, período,
variable y rezago. El [resumen](climate_lag_correlations_municipal_summary.csv)
alimenta «Municipios que destacan por su correlación» en la sección 11. Contiene
1.377 filas para 694 entidades y se identifica por municipio y período.

| Campo | Tipo lógico | Descripción |
| --- | --- | --- |
| `codigo_municipio` | Texto | Código DIVIPOLA de cinco dígitos. Conservar los ceros iniciales. |
| `name` | Texto | Nombre de la entidad en la cartografía municipal. Solo aparece en el resumen. |
| `period` | Texto | Período de notificación: 2008–2014, 2015–2019, 2020–2021 o 2022–2025. |
| `variable` | Categoría | Variable climática definida en las [especificaciones de correlaciones](README_lag_correlations.md). |
| `lag_weeks` | Entero | Semanas entre el valor climático y la notificación, de 0 a 4. |
| `n_weeks` | Entero | Parejas con ambas anomalías disponibles. |
| `pearson_r` | Número o ausente | Correlación lineal entre las anomalías emparejadas. |
| `spearman_r` | Número o ausente | Correlación de rangos entre las mismas anomalías. |
| `weeks_with_cases` | Entero | Semanas del período con al menos una notificación, independientemente de la disponibilidad de clima. |
| `weeks_observed` | Entero | Semanas del período con un conteo disponible, incluidos ceros. |
| `department` | Texto | Primeros dos dígitos del código municipal. |

Se aplica la referencia semanal fija de 2008–2019, con un mínimo de ocho años
válidos. Se empareja el clima de la semana anterior en el rezago indicado con
la anomalía de `ln(1 + tasa)` de la semana de notificación. Se excluyen las
semanas 53. Los coeficientes quedan vacíos con menos de 30 parejas o si alguna
serie es constante.

El resumen requiere Pearson estimable, al menos 52 semanas con notificaciones
y 100 parejas válidas. Entre los candidatos se conserva el mayor valor absoluto
de Pearson de cada municipio y período. La página presenta hasta 50 filas para
la selección. Estos filtros ayudan a identificar candidatos para revisión.
Seleccionar el máximo entre varias variables y rezagos puede producir
coeficientes altos por azar, por lo que el resumen es exploratorio.

Los CSV usan UTF-8, coma y punto decimal. Los campos vacíos indican datos
ausentes. Ambos se generan con
[`analyze_climate_lags.py`](../../../scripts/analyze_climate_lags.py).

```bash
python scripts/analyze_climate_lags.py --source-root ../data-processing/data/processed
```
