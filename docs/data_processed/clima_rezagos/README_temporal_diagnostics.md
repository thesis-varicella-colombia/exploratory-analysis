# Tendencia y función de autocorrelación: especificaciones de los datos

## Archivo y uso en la sección 11

[climate_temporal_diagnostics.csv](climate_temporal_diagnostics.csv) alimenta «Tendencia y autocorrelación: diagnóstico descriptivo». Examina cada serie por separado, antes y después de retirar su tendencia lineal. Usa siempre la referencia común 2008–2019, con independencia del selector de referencia de los gráficos.

La versión actual contiene **1.776 filas y 14 columnas**.
Cada fila se identifica por `region`, `period`, `variable`, `stage`;
esta combinación es única. Los conteos describen la versión del repositorio y
pueden cambiar al regenerar los datos.

## Diccionario de datos

| Campo | Tipo lógico | Descripción |
| --- | --- | --- |
| `region` | Texto | CO = Colombia; código departamental de dos dígitos (incluido 88, San Andrés y Providencia); o PISO_FRIO, PISO_TEMPLADO, PISO_CALIDO. Conservar los ceros iniciales. |
| `period` | Texto | Período de las semanas de notificación: 2008–2014, 2015–2019, 2020–2021 y 2022–2025. |
| `variable` | Categoría | Código de la variable, según el diccionario de variables. |
| `stage` | Categoría | common_reference = anomalía común 2008–2019; linear_detrended = residuo después de restar una recta ajustada dentro del territorio, período y variable. |
| `n_weeks` | Entero | Semanas con valor válido en la serie y tratamiento indicados. |
| `slope_per_year` | Número o ausente | Pendiente de la regresión frente al tiempo, en unidades de la variable por año; para log_rate, unidades de ln(1 + tasa) por año. Tras retirar la recta debe ser aproximadamente cero. |
| `acf_1` | Número o ausente | Autocorrelación con separación exacta de 1 semana, adimensional; no es correlación entre clima y notificaciones. |
| `acf_1_pairs` | Entero | Parejas con ambos valores disponibles y fechas separadas 1 semana. |
| `acf_4` | Número o ausente | Autocorrelación con separación exacta de 4 semanas, adimensional; no es correlación entre clima y notificaciones. |
| `acf_4_pairs` | Entero | Parejas con ambos valores disponibles y fechas separadas 4 semanas. |
| `acf_13` | Número o ausente | Autocorrelación con separación exacta de 13 semanas, adimensional; no es correlación entre clima y notificaciones. |
| `acf_13_pairs` | Entero | Parejas con ambos valores disponibles y fechas separadas 13 semanas. |
| `acf_52` | Número o ausente | Autocorrelación con separación exacta de 52 semanas, adimensional; no es correlación entre clima y notificaciones. |
| `acf_52_pairs` | Entero | Parejas con ambos valores disponibles y fechas separadas 52 semanas. |

## Cálculo y requisitos

`trend_diagnostics` calcula la pendiente mediante mínimos cuadrados frente al
tiempo en años (días desde 2007-12-30 / 365,25). Se requieren al menos 30
observaciones finitas y fechas distintas. `linear_detrended` resta el intercepto
y la pendiente estimados a las anomalías; se vuelven a calcular pendiente y ACF.

Para una serie $z_t$, su media de valores válidos $\bar z$ y una separación $k$:

$$
\mathrm{ACF}(k)=\frac{\sum_{t:\,z_t,z_{t-k}\,\mathrm{válidos}}(z_t-\bar z)(z_{t-k}-\bar z)}
{\sum_{t:\,z_t\,\mathrm{válido}}(z_t-\bar z)^2}.
$$

Es una autocovarianza no ajustada dividida por la varianza, no el Pearson de
dos series recortadas. La media y el denominador usan todos los valores válidos
del período. Las parejas se buscan por fecha exacta, sin unir huecos.
Se requiere un mínimo de 30 parejas y denominador mayor a $10^{-20}$ para cada
ACF. En caso contrario queda vacía; su conteo de parejas se conserva.
Una serie constante no tiene ACF estimable. Residuos con desviación estándar
menor a $10^{-10}$ se fijan en cero para evitar ruido numérico.

## Interpretación

La pendiente resume un cambio lineal y la ACF mide persistencia temporal de
cada serie. El diagnóstico no calcula asociaciones entre clima y notificaciones,
no corrige automáticamente las correlaciones anteriores y no aporta p-valores
ni evidencia causal. Se exporta temperatura también para CO en el diagnóstico,
aunque la interfaz deshabilita esa selección para Colombia agregada.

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
