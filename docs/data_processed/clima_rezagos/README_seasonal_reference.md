# Referencias estacionales: especificaciones de los datos

## Archivo y uso en la sección 11

[climate_seasonal_reference.csv](climate_seasonal_reference.csv) respalda la explicación de las anomalías y las referencias comunes del selector. Publica el perfil histórico semanal, no correlaciones ni resultados de evaluación.

La versión actual contiene **23.088 filas y 7 columnas**.
Cada fila se identifica por `region`, `semana_epidemiologica`, `reference`, `variable`;
esta combinación es única. Los conteos describen la versión del repositorio y
pueden cambiar al regenerar los datos.

## Diccionario de datos

| Campo | Tipo lógico | Descripción |
| --- | --- | --- |
| `region` | Texto | CO = Colombia; código departamental de dos dígitos (incluido 88, San Andrés y Providencia); o PISO_FRIO, PISO_TEMPLADO, PISO_CALIDO. Conservar los ceros iniciales. |
| `semana_epidemiologica` | Entero | Número de semana, de 1 a 52. |
| `seasonal_mean` | Número o ausente | Promedio de los valores válidos de esa semana en los años de referencia; mismas unidades que la variable. Vacío si no alcanza min_years. |
| `valid_years` | Entero | Número de años con valor válido para ese territorio, semana y variable, incluso si no alcanza el mínimo. |
| `reference` | Categoría | common_2008_2019 o common_2008_2014; no incluye rectas ni referencias por período. |
| `variable` | Categoría | Código de la variable, según el diccionario de variables. |
| `min_years` | Entero | Mínimo requerido: 8 en 2008–2019 y 5 en 2008–2014. |

## Cálculo y alcance

`fit_seasonal_reference` agrupa por territorio y número de semana, calcula media
y conteo por variable y deja la media sin dato si no alcanza el mínimo de años.
Las semanas 53 se excluyen. `log_rate` se promedia después de aplicar `ln(1 + tasa)`;
no se toma el logaritmo de una tasa promedio. La anomalía es el valor observado
menos esta media. La referencia sin tendencia utiliza el mismo perfil de
2008–2019 y posteriormente resta una recta, que no se almacena aquí.

Este archivo no contiene las referencias recalculadas en cada evaluación anual
de selección del rezago. Esas se calculan dentro de `temporal_validation` y no
se exportan individualmente. Tampoco incluye los perfiles de `period_reference`.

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
