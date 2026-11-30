# Clasificación municipal por piso térmico: especificaciones de los datos

## Archivo y uso en la sección 11

[climate_thermal_floors.csv](climate_thermal_floors.csv) define los grupos usados en el selector territorial y en la matriz de pisos térmicos. Es una clasificación fija para todos los años, no una clasificación que cambie con el período mostrado.

La versión actual contiene **1.102 filas y 4 columnas**.
Cada fila se identifica por `codigo_municipio`;
esta combinación es única. Los conteos describen la versión del repositorio y
pueden cambiar al regenerar los datos.

## Diccionario de datos

| Campo | Tipo lógico | Descripción |
| --- | --- | --- |
| `codigo_municipio` | Texto | Código DIVIPOLA municipal de cinco dígitos; conservar ceros iniciales. |
| `temperature_baseline_c` | Número o ausente | Media aritmética de las temperaturas semanales ERA5 válidas de 2015–2019, °C; puede existir aun sin suficientes semanas para clasificar. |
| `valid_temperature_weeks` | Entero | Número de temperaturas semanales válidas durante 2015–2019. |
| `thermal_floor` | Categoría o ausente | PISO_FRIO si temperatura <18 °C; PISO_TEMPLADO si 18–24 °C, incluidos ambos extremos; PISO_CALIDO si >24 °C. Vacío si hay menos de 208 semanas válidas. |

## Cálculo y cobertura

`thermal_floors` toma el panel municipal con población positiva y promedia las
temperaturas válidas de 2015–2019 con igual peso por semana. Cada dato municipal
ya pasó el umbral de cobertura de fuente ≥95 %. Se requieren al menos 208 semanas,
el 80 % de las 260 semanas de referencia. No se pondera esta temperatura media
por población ni se usa directamente una categoría de altitud.

Si falta clasificación, el municipio se excluye de los grupos térmicos, pero
puede permanecer en la agregación nacional y departamental. La referencia
2015–2019 sirve para mantener los grupos fijos; no limita el análisis al mismo
período ni es la referencia 2008–2019 de las anomalías. No se ha documentado una
comparación de sensibilidad a otros períodos de clasificación.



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
