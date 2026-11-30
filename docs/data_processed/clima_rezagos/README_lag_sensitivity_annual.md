# Sensibilidad anual de las correlaciones: especificaciones de los datos

## Archivo y uso en la sección 11

[climate_lag_sensitivity_annual.csv](climate_lag_sensitivity_annual.csv) alimenta la vista anual de «Comparación entre pisos térmicos y departamentos» al cambiar la referencia. Cada fila conserva el período del que proceden las semanas y el perfil utilizado.

La versión actual contiene **66.240 filas y 10 columnas**.
Cada fila se identifica por `region`, `period`, `variable`, `lag_weeks`, `reference`;
esta combinación es única. Los conteos describen la versión del repositorio y
pueden cambiar al regenerar los datos.

## Diccionario de datos

| Campo | Tipo lógico | Descripción |
| --- | --- | --- |
| `region` | Texto | CO = Colombia; código departamental de dos dígitos (incluido 88, San Andrés y Providencia); o PISO_FRIO, PISO_TEMPLADO, PISO_CALIDO. Conservar los ceros iniciales. |
| `period` | Texto | Año epidemiológico de las notificaciones, de 2008 a 2025. |
| `variable` | Categoría | Código de la variable, según el diccionario de variables. |
| `lag_weeks` | Entero | Separación entre clima y notificaciones, de 0 a 4 semanas; 2 usa clima de dos semanas antes de la notificación. |
| `n_weeks` | Entero | Número de parejas semanales con ambas anomalías disponibles para calcular la correlación. |
| `pearson_r` | Número o ausente | Pearson entre anomalías emparejadas; adimensional, de −1 a 1. |
| `spearman_r` | Número o ausente | Spearman entre anomalías emparejadas; adimensional, de −1 a 1. |
| `baseline_period` | Texto | 2008-2019 para las dos referencias comunes de doce años; 2008-2014 para la referencia prevacunal; período propio para period_reference. |
| `outcome_period` | Texto | Período de análisis que contiene el año de notificación: 2008–2014, 2015–2019, 2020–2021 y 2022–2025. |
| `reference` | Categoría | Referencia y tratamiento según el diccionario de referencias. |

## Cálculo y datos ausentes

Se correlacionan la anomalía climática en `t − k` y la anomalía de
`ln(1 + tasa)` en `t`. Se desplaza la fecha del clima exactamente `7 × k` días
y se conservan parejas con ambos datos disponibles. Se usan rezagos de 0 a 4
semanas. Las fechas se emparejan dentro del mismo período de análisis: pueden
cruzar años dentro de él, pero no los límites entre períodos. Se excluyen las
semanas 53 y no se unen huecos del calendario.

Se requiere un mínimo de 30 parejas y más de un valor distinto en ambas series.
Si no se cumple, los coeficientes quedan vacíos, aunque `n_weeks` conserva la
cantidad de parejas. La temperatura se omite para Colombia agregada. Pearson
mide asociación lineal y Spearman correlaciona rangos. No se promedian
correlaciones municipales ni anuales para obtener las del período.

Estos coeficientes son descriptivos. No se publican p-valores o intervalos que
supongan semanas independientes y no se identifica un efecto causal.

Se seleccionan las semanas de notificación del año indicado; el clima puede
proceder del año anterior dentro del mismo período. Las referencias comunes
permanecen fijas entre años; no se recalculan con un único año. Menos parejas
hacen que las estimaciones anuales puedan ser más inestables.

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
