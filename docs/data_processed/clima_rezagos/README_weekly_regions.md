# Panel regional de tasas, clima y anomalías: especificaciones de los datos

## Archivo y uso en la sección 11

[climate_weekly_regions.csv](climate_weekly_regions.csv) es la base semanal del análisis. Permite inspeccionar los valores observados, coberturas, referencias y anomalías que dan origen a las correlaciones y comprobaciones de la sección.

La versión actual contiene **34.632 filas y 39 columnas**.
Cada fila se identifica por `region`, `inicio_semana`;
esta combinación es única. Los conteos describen la versión del repositorio y
pueden cambiar al regenerar los datos.

## Diccionario de datos

| Campo | Tipo lógico | Descripción |
| --- | --- | --- |
| `region` | Texto | CO = Colombia; código departamental de dos dígitos (incluido 88, San Andrés y Providencia); o PISO_FRIO, PISO_TEMPLADO, PISO_CALIDO. Conservar los ceros iniciales. |
| `ano_epidemiologico` | Entero | Año epidemiológico, 2008–2025; determina también la población anual usada. |
| `semana_epidemiologica` | Entero | Semana 1–52; las semanas 53 se excluyen. |
| `inicio_semana` | Fecha | Fecha de inicio de semana en formato YYYY-MM-DD; permite emparejar separaciones exactas de siete días. |
| `population` | Número | Suma de población municipal anual de los municipios incluidos, en habitantes; se repite en las semanas del año. |
| `cases` | Entero o ausente | Suma de notificaciones municipales. Sin observación nacional de la semana queda ausente. |
| `notification_week_observed` | Booleano | True si existe observación de notificaciones a escala nacional en esa semana; False si no existe. |
| `rate` | Número o ausente | 100000 × cases / population; notificaciones semanales por 100.000 habitantes. |
| `chirps` | Número o ausente | Promedio municipal ponderado por población de chirps, en mm por semana. Vacío si la cobertura poblacional no alcanza el 90 %. |
| `chirps_population_coverage` | Número | Fracción (0–1) de población del territorio en municipios con dato válido para chirps; no es porcentaje ni cobertura de estaciones. |
| `era5` | Número o ausente | Promedio municipal ponderado por población de era5, en mm por semana. Vacío si la cobertura poblacional no alcanza el 90 %. |
| `era5_population_coverage` | Número | Fracción (0–1) de población del territorio en municipios con dato válido para era5; no es porcentaje ni cobertura de estaciones. |
| `humidity_relative` | Número o ausente | Promedio municipal ponderado por población de humidity_relative, en %. Vacío si la cobertura poblacional no alcanza el 90 %. |
| `humidity_relative_population_coverage` | Número | Fracción (0–1) de población del territorio en municipios con dato válido para humidity_relative; no es porcentaje ni cobertura de estaciones. |
| `humidity_specific` | Número o ausente | Promedio municipal ponderado por población de humidity_specific, en g/kg. Vacío si la cobertura poblacional no alcanza el 90 %. |
| `humidity_specific_population_coverage` | Número | Fracción (0–1) de población del territorio en municipios con dato válido para humidity_specific; no es porcentaje ni cobertura de estaciones. |
| `temperature` | Número o ausente | Promedio municipal ponderado por población de temperature, en °C. Vacío si la cobertura poblacional no alcanza el 90 %. |
| `temperature_population_coverage` | Número | Fracción (0–1) de población del territorio en municipios con dato válido para temperature; no es porcentaje ni cobertura de estaciones. |
| `period` | Texto | Período de las semanas de notificación: 2008–2014, 2015–2019, 2020–2021 y 2022–2025. |
| `log_rate` | Número o ausente | Logaritmo natural de 1 + rate. |
| `log_rate_anomaly` | Número o ausente | Valor de log_rate menos su referencia de la misma semana de 2008–2019; unidades de ln(1 + tasa). Requiere valor y referencia disponibles. |
| `chirps_anomaly` | Número o ausente | Valor de chirps menos su referencia de la misma semana de 2008–2019; mm por semana. Requiere valor y referencia disponibles. |
| `era5_anomaly` | Número o ausente | Valor de era5 menos su referencia de la misma semana de 2008–2019; mm por semana. Requiere valor y referencia disponibles. |
| `humidity_relative_anomaly` | Número o ausente | Valor de humidity_relative menos su referencia de la misma semana de 2008–2019; %. Requiere valor y referencia disponibles. |
| `humidity_specific_anomaly` | Número o ausente | Valor de humidity_specific menos su referencia de la misma semana de 2008–2019; g/kg. Requiere valor y referencia disponibles. |
| `temperature_anomaly` | Número o ausente | Valor de temperature menos su referencia de la misma semana de 2008–2019; °C. Requiere valor y referencia disponibles. |
| `log_rate_baseline` | Número o ausente | Promedio histórico semanal de log_rate en 2008–2019; unidades de ln(1 + tasa). Requiere al menos ocho años válidos. |
| `chirps_baseline` | Número o ausente | Promedio histórico semanal de chirps en 2008–2019; mm por semana. Requiere al menos ocho años válidos. |
| `era5_baseline` | Número o ausente | Promedio histórico semanal de era5 en 2008–2019; mm por semana. Requiere al menos ocho años válidos. |
| `humidity_relative_baseline` | Número o ausente | Promedio histórico semanal de humidity_relative en 2008–2019; %. Requiere al menos ocho años válidos. |
| `humidity_specific_baseline` | Número o ausente | Promedio histórico semanal de humidity_specific en 2008–2019; g/kg. Requiere al menos ocho años válidos. |
| `temperature_baseline` | Número o ausente | Promedio histórico semanal de temperature en 2008–2019; °C. Requiere al menos ocho años válidos. |
| `log_rate_reference_years` | Entero | Años válidos (0–12) que aportan a la referencia semanal de log_rate. |
| `chirps_reference_years` | Entero | Años válidos (0–12) que aportan a la referencia semanal de chirps. |
| `era5_reference_years` | Entero | Años válidos (0–12) que aportan a la referencia semanal de era5. |
| `humidity_relative_reference_years` | Entero | Años válidos (0–12) que aportan a la referencia semanal de humidity_relative. |
| `humidity_specific_reference_years` | Entero | Años válidos (0–12) que aportan a la referencia semanal de humidity_specific. |
| `temperature_reference_years` | Entero | Años válidos (0–12) que aportan a la referencia semanal de temperature. |
| `baseline_reference` | Categoría | common_2008_2019 en la salida actual. |

## Fuentes y construcción

`region_weekly`, en [`analyze_climate_lags.py`](../../../scripts/analyze_climate_lags.py), suma población y notificaciones
por Colombia, departamento y piso térmico. Cada municipio debe tener población
positiva. Una fila municipal de notificaciones ausente se completa con cero
solo si esa semana tiene observación nacional. Una semana sin observación
nacional conserva casos y tasa sin dato; el clima observado se mantiene.

Por variable se ponderan los valores municipales por población. Solo se publica
el promedio si los municipios con clima válido reúnen al menos el 90 % de la
población del territorio. Antes de agregar, cada dato climático municipal debe
cumplir cobertura de fuente ≥95 %. Los municipios sin clasificación térmica no
entran en los pisos, pero pueden permanecer en Colombia o su departamento.

`prepare_weekly` excluye semanas 53 y revisa claves únicas. `generate_outputs`
aplica la referencia común de 2008–2019, con ocho años válidos por semana y
variable, y exporta esta versión. Los valores climáticos son medias regionales,
incluso la precipitación, que conserva unidades de mm por semana.

## Alcance

Las filas de Colombia, departamentos y pisos son agregaciones superpuestas:
no se deben sumar entre sí. La serie exportada conserva tendencias y no es la
versión sin tendencia ni las referencias anuales recalculadas para seleccionar
rezagos. El panel contiene temperatura nacional, aunque no se calcula su
correlación nacional con notificaciones. Los ceros y datos ausentes tienen
significados distintos y no deben intercambiarse.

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
