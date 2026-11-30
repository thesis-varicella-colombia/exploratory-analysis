# Datos de la comprobación temporal retrospectiva: especificaciones de los datos

## Archivo y uso en la sección 11

[climate_temporal_validation.csv](climate_temporal_validation.csv) alimenta la tabla de comprobación temporal. Resume el rezago elegido, los modelos ajustados, la evaluación de 2022–2025 y sus intervalos. Su territorio se elige con el selector propio de esa tabla.

La versión actual contiene **184 filas y 33 columnas**.
Cada fila se identifica por `region`, `variable`;
esta combinación es única. Los conteos describen la versión del repositorio y
pueden cambiar al regenerar los datos.

## Diccionario de datos

| Campo | Tipo lógico | Descripción |
| --- | --- | --- |
| `region` | Texto | CO = Colombia; código departamental de dos dígitos (incluido 88, San Andrés y Providencia); o PISO_FRIO, PISO_TEMPLADO, PISO_CALIDO. Conservar los ceros iniciales. |
| `variable` | Categoría | Código de la variable, según el diccionario de variables. |
| `training_period` | Texto | 2008-2019: años del ajuste final. |
| `cv_years` | Texto | 2015-2019: años evaluados para elegir el rezago. |
| `assessment_period` | Texto | 2022-2025: años de la comprobación posterior. |
| `assessment_kind` | Texto | retrospective_conditional: evaluación retrospectiva con clima observado. |
| `status` | Categoría | estimated = evaluación calculada; insufficient_training = sin candidato válido; insufficient_assessment = ajuste final inválido o menos de 30 parejas de evaluación. |
| `selected_lag` | Entero o ausente | Rezago ganador de 0 a 4 semanas, mantenido fijo en la evaluación posterior. |
| `cv_mse` | Número o ausente | ECM del modelo con clima para el rezago ganador, reuniendo errores semanales de 2015–2019; escala ln(1 + tasa) al cuadrado. |
| `cv_pairs` | Entero o ausente | Semanas reunidas en las evaluaciones anuales para el rezago ganador. |
| `cv_folds` | Entero o ausente | Años evaluables utilizados para el rezago ganador; mínimo 3, máximo 5. |
| `training_pairs` | Entero o ausente | Parejas válidas del ajuste final 2008–2019 para el rezago ganador. |
| `assessment_pairs` | Entero o ausente | Parejas válidas de evaluación en 2022–2025; columna Semanas evaluadas. |
| `training_pearson` | Número o ausente | Pearson de las anomalías emparejadas en 2008–2019. Adimensional, de −1 a 1; no correlaciona predicciones con observaciones. |
| `assessment_pearson` | Número o ausente | Pearson de las anomalías emparejadas en 2022–2025. Adimensional, de −1 a 1; no correlaciona predicciones con observaciones. |
| `assessment_spearman` | Número o ausente | Spearman de las anomalías emparejadas en 2022–2025; no se muestra en la tabla. Adimensional, de −1 a 1; no correlaciona predicciones con observaciones. |
| `baseline_rmse` | Número o ausente | RMSE sin clima en 2022–2025, en unidades de ln(1 + tasa). |
| `climate_rmse` | Número o ausente | RMSE con clima en 2022–2025, en unidades de ln(1 + tasa). |
| `relative_mse_gain` | Número o ausente | 1 − ECM con clima / ECM sin clima en 2022–2025; fracción que la página multiplica por 100. Vacío si ECM sin clima ≤10⁻²⁰. |
| `baseline_intercept` | Número o ausente | Intercepto del modelo sin clima, en unidades de ln(1 + tasa). |
| `baseline_trend` | Número o ausente | Pendiente del modelo sin clima, en unidades de ln(1 + tasa) por año. |
| `climate_intercept` | Número o ausente | Intercepto del modelo con clima, en unidades de ln(1 + tasa). |
| `climate_trend` | Número o ausente | Pendiente temporal del modelo con clima, en unidades de ln(1 + tasa) por año. |
| `climate_coefficient` | Número o ausente | Coeficiente de la anomalía climática, en unidades de ln(1 + tasa) por unidad climática. |
| `gain_lower_4` | Número o ausente | Percentil 2,5 de ganancia en fracción con bloques de 4 semanas; multiplicar por 100 para porcentaje. |
| `gain_upper_4` | Número o ausente | Percentil 97,5 de ganancia en fracción con bloques de 4 semanas; multiplicar por 100 para porcentaje. |
| `bootstrap_starts_4` | Entero o ausente | Posiciones de inicio de bloques completos de 4 semanas disponibles; no es el número de remuestreos. |
| `gain_lower_13` | Número o ausente | Percentil 2,5 de ganancia en fracción con bloques de 13 semanas; multiplicar por 100 para porcentaje. |
| `gain_upper_13` | Número o ausente | Percentil 97,5 de ganancia en fracción con bloques de 13 semanas; multiplicar por 100 para porcentaje. |
| `bootstrap_starts_13` | Entero o ausente | Posiciones de inicio de bloques completos de 13 semanas disponibles; no es el número de remuestreos. |
| `gain_lower_26` | Número o ausente | Percentil 2,5 de ganancia en fracción con bloques de 26 semanas; multiplicar por 100 para porcentaje. |
| `gain_upper_26` | Número o ausente | Percentil 97,5 de ganancia en fracción con bloques de 26 semanas; multiplicar por 100 para porcentaje. |
| `bootstrap_starts_26` | Entero o ausente | Posiciones de inicio de bloques completos de 26 semanas disponibles; no es el número de remuestreos. |

## Generación, selección y ausencias

La [metodología para la estimación](README_temporal_validation.md) detalla las
regresiones y el calendario completo de selección y evaluación. Se prueban
rezagos de 0 a 4 con evaluaciones anuales de 2015–2019, ajustando cada vez solo
con años anteriores. Gana el menor ECM semanal agrupado, con al menos tres años
evaluables; los cinco candidatos se comparan en fechas comunes. El ajuste final
usa 2008–2019 y requiere al menos 30 parejas, variación climática y rango completo
de la matriz. La evaluación requiere al menos 30 parejas en 2022–2025.

Los años 2020–2021 no aportan notificaciones al ajuste ni a la puntuación; una
notificación de comienzos de 2022 puede usar clima de finales de 2021 según el
rezago. La referencia y los coeficientes quedan fijos antes de evaluar.
Los modelos con y sin clima usan las mismas semanas de evaluación por variable.

Los campos no estimables se dejan vacíos según `status`. No se exportan errores
por año y por cada candidato: `cv_mse`, `cv_pairs` y `cv_folds` solo resumen el
rezago ganador. Las correlaciones exigen 30 parejas y rango de ambas series
≥10⁻¹⁰. Los intervalos usan 400 remuestreos de bloques sin huecos de calendario;
no incorporan incertidumbre de selección o ajuste ni corrección múltiple.
Una ganancia positiva no demuestra causalidad ni validez prospectiva.

## Variables y unidades

| Código | Medida |
| --- | --- |
| `chirps` | Precipitación CHIRPS, mm por semana. |
| `era5` | Precipitación ERA5, mm por semana. |
| `humidity_specific` | Humedad específica ERA5, g/kg. |
| `humidity_relative` | Humedad relativa ERA5, %. |
| `temperature` | Temperatura media ERA5, °C. |

La variable `log_rate`, cuando aparece, es `ln(1 + tasa semanal de
notificaciones por 100.000 habitantes)`. Las anomalías son diferencias respecto
a una referencia semanal y conservan la escala de la variable transformada o
climática; no son porcentajes de variación.

## Formato y reproducción

CSV UTF-8, separado por comas, con punto decimal y sin índice de filas.
Los valores ausentes se exportan como campos vacíos; no equivalen a cero.
Los tipos del diccionario son lógicos: los conteos siguen siendo enteros aunque
el CSV los represente con decimales. Los valores de coma flotante se exportan
con ocho decimales. Los códigos geográficos deben leerse como texto.

Generado por [`analyze_climate_robustness.py`](../../../scripts/analyze_climate_robustness.py), a partir del panel semanal regional.
Desde la raíz del repositorio:

```bash
python scripts/analyze_climate_robustness.py
```

El comando regenera las salidas de robustez, no solo este archivo.

La construcción de tasas, fuentes y anomalías está documentada en la
[metodología del cálculo](README.md).
