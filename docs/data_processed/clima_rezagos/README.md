# Anomalías climáticas y de notificaciones: metodología del cálculo

Esta metodología corresponde a la sección 11, «Clima y rezagos semanales». Se analizan 2008–2014, 2015–2019, 2020–2021 y 2022–2025 por separado; se excluyen las semanas 53. La referencia principal es común a todos los períodos: 2008–2019.

## Fuentes y territorios

[CHIRPS](https://www.chc.ucsb.edu/data/chirps) es un conjunto de estimaciones de lluvia desarrollado por el Climate Hazards Center de la Universidad de California en Santa Bárbara. Combina información infrarroja de satélites, que permite estimar lluvia a partir de las características de las nubes, con registros de pluviómetros y patrones históricos de precipitación. [ERA5](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels?tab=overview) es un reanálisis climático producido por el Centro Europeo de Previsiones Meteorológicas a Plazo Medio (ECMWF) para el Servicio de Cambio Climático de Copernicus: reconstruye el estado pasado de la atmósfera combinando observaciones de satélites e instrumentos meteorológicos con un modelo físico mediante asimilación de datos, un procedimiento que integra las observaciones y el modelo. A partir de esa reconstrucción se obtienen estimaciones de temperatura, humedad y precipitación. Ambas fuentes ofrecen datos en una cuadrícula geográfica, que en este análisis se agregan por municipio y semana; sus valores son estimaciones para un área y no requieren una estación de medición en cada municipio.

La precipitación CHIRPS y ERA5 se comparó en semanas municipales con ≥95 % de cobertura. Se eligió CHIRPS por su mayor cobertura y se conservó ERA5 como sensibilidad. También se analizan humedad específica ERA5 (principal), humedad relativa ERA5 (sensibilidad) y temperatura media ERA5.

Se muestran resultados para Colombia, departamentos y pisos térmicos. Cada municipio se clasifica por su temperatura media de 2015–2019 (mínimo 208 semanas válidas): frío (<18 °C), templado (18–24 °C) o cálido (>24 °C). Dado el peso de la altitud, la temperatura se correlaciona dentro de **cada piso o departamento**, pero no para Colombia agregada. La diferencia previa entre municipios High-High y otros comparados (19,8 frente a 22,0 °C) motiva estos estratos, sin explicar por sí misma los clústeres.

## De las semanas a los coeficientes

**Tasa semanal.** Para una región *R* y una semana *t*, sean *O*<sub>it</sub> las notificaciones del municipio *i* y *P*<sub>it</sub> su población anual correspondiente. La tasa por 100.000 habitantes es:

$$
r_t = 100000\times\frac{\sum_{i\in R}O_{it}}{\sum_{i\in R}P_{it}}
$$

**Promedio climático regional.** Para cada variable, *c*<sub>it</sub> es su valor municipal y *V*<sub>t</sub> es el conjunto de municipios de la región con datos válidos esa semana. El promedio se pondera por población y, como criterio de este análisis, solo se calcula si esos municipios reúnen al menos el 90 % de la población regional:

$$
C_t = \frac{\sum_{i\in V_t}P_{it}\,c_{it}}{\sum_{i\in V_t}P_{it}},\qquad \frac{\sum_{i\in V_t}P_{it}}{\sum_{i\in R}P_{it}}\geq 0{,}90
$$

**Datos ausentes.** Una fila municipal de notificaciones ausente se completa con cero solo si la semana tiene observación a escala nacional. En semanas sin observación nacional, como 2008-S52, las notificaciones, la tasa y su anomalía quedan sin dato; los valores climáticos observados se conservan. Si no se cumple el umbral poblacional anterior, el promedio climático regional de esa variable y semana queda sin dato.

**Transformación de las notificaciones.** Antes de calcular su anomalía, se aplica el logaritmo natural a uno más la tasa, para reducir la influencia de los picos altos:

$$
L_t = \ln(1+r_t)
$$

**Referencia estacional común.** Para saber si una semana presenta un valor alto o bajo, se compara con la misma semana de otros años. Por ejemplo, para la temperatura de la semana 10 de una región, se reúnen las temperaturas de la semana 10 de 2008, de 2009 y así hasta 2019, y se calcula su promedio. No se mezclan semanas distintas: la semana 10 tiene su propio promedio de referencia, la semana 11 tiene otro, y así sucesivamente.

El procedimiento se repite por separado para cada región y cada variable climática, y también para la tasa de notificaciones después de transformarla con el logaritmo. Los doce años de 2008–2019 pueden aportar hasta doce valores para cada semana. Si solo hay diez valores válidos, se suman esos diez y se divide entre diez. Si hay menos de ocho, no se calcula la referencia de esa semana para esa variable y región.

En la fórmula, *Z* representa la variable que se está promediando; *s*, el número de semana epidemiológica; *a*, el año; *B*(*Z*, *s*), los años de 2008–2019 con dato válido; y *n*<sub>Z,s</sub>, cuántos son. La referencia *μ*<sub>Z,s</sub> es la suma de esos valores dividida entre su número:

$$
\mu_{Z,s}=\frac{1}{n_{Z,s}}\sum_{a\in B(Z,s)}Z_{a,s},\qquad n_{Z,s}\geq 8
$$

**Anomalías semanales.** A cada valor semanal se le resta el promedio de la misma semana epidemiológica de **2008–2019**, calculado para esa región y variable. La notación *s*(*t*) indica el número de semana epidemiológica del valor analizado. Para las notificaciones, se transforma primero cada tasa con *ln(1 + tasa)* y luego se resta el promedio histórico de las tasas *ya transformadas* de esa misma semana:

$$
A_{C,t}=C_t-\mu_{C,s(t)},\qquad A_{L,t}=L_t-\mu_{L,s(t)}
$$

Una anomalía positiva indica un valor por encima de su referencia estacional; una negativa, por debajo. Si el valor semanal o su referencia no están disponibles, la anomalía queda sin dato. Este perfil fijo se aplica a todos los períodos y permite compararlos sin imponer que 2020 y 2021 sean opuestos; no elimina por sí solo tendencias ni cambios de vacunación o vigilancia.

En la comparación departamental, las correlaciones se calculan por separado para cada departamento seleccionado. Dentro de ese mismo departamento se compara la anomalía climática de la semana *t − k* con la anomalía de notificaciones de la semana *t*, para rezagos de *k = 0, 1, 2, 3, 4* semanas. Las semanas se emparejan por fecha exacta, incluso entre años. Con los pares que tienen ambos valores disponibles se calcula **un Pearson y un Spearman por departamento, período, variable y rezago**; no se promedian correlaciones anuales ni municipales.

Por ejemplo, al seleccionar un departamento, el período 2015–2019 y *k = 0*, cada par contiene la anomalía climática departamental y la anomalía de notificaciones departamental de la misma semana. Los cinco años pueden aportar hasta 260 pares (5 × 52 semanas) para calcular una correlación; las semanas con algún valor faltante no entran.

La comparación por departamentos o pisos térmicos permite examinar diferencias que un promedio nacional puede ocultar, aunque estos grupos también contienen heterogeneidad municipal. El resultado de Colombia describe únicamente la asociación entre las series agregadas del país: no representa necesariamente la relación dentro de sus departamentos o municipios. Restar el promedio histórico semanal no elimina esa heterogeneidad territorial. Por este motivo, la temperatura se analiza solo por departamento o piso térmico.

## Código y resultados

La agregación regional y la clasificación térmica se calculan en [`analyze_climate_lags.py`](../../../scripts/analyze_climate_lags.py). La referencia estacional común y las variantes de sensibilidad se calculan en [`analyze_climate_robustness.py`](../../../scripts/analyze_climate_robustness.py). El selector de la página permite cambiar la referencia o retirar una tendencia lineal; las fórmulas anteriores describen la referencia común 2008–2019 sin retirar tendencia.

Las series y anomalías se guardan en [`climate_weekly_regions.csv`](climate_weekly_regions.csv), las referencias en [`climate_seasonal_reference.csv`](climate_seasonal_reference.csv) y las correlaciones de las variantes en [`climate_lag_sensitivity.csv`](climate_lag_sensitivity.csv).

## Especificaciones de los archivos

Cada ficha documenta el formato, las columnas, las unidades, las claves y los
criterios de datos ausentes, e incluye el enlace de descarga del archivo:

- [Comparación de fuentes climáticas](README_source_comparison.md).
- [Panel regional de tasas, clima y anomalías](README_weekly_regions.md).
- [Referencias estacionales](README_seasonal_reference.md).
- [Clasificación municipal por piso térmico](README_thermal_floors.md).
- [Correlaciones por región y piso térmico](README_lag_correlations.md).
- [Sensibilidad por período](README_lag_sensitivity.md).
- [Sensibilidad anual](README_lag_sensitivity_annual.md).
- [Tendencia y función de autocorrelación](README_temporal_diagnostics.md).
- [Datos de la comprobación temporal](README_temporal_validation_data.md).
- [Parámetros y alcance](README_robustness_metadata.md).

El procedimiento de selección del rezago y la comparación de modelos se explica
en la [metodología para la estimación](README_temporal_validation.md).
