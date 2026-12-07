# Análisis espacio-temporal de la varicela en Colombia

> **Trabajo en desarrollo.** Esta página y sus análisis se están construyendo. Aún faltan contenidos por incorporar, y los resultados, gráficos y textos pueden cambiar a medida que avance el proyecto.

## Ver la página publicada

**Abrir los gráficos en línea:** [https://thesis-varicella-colombia.github.io/exploratory-analysis/](https://thesis-varicella-colombia.github.io/exploratory-analysis/)

La página se puede consultar directamente en el navegador. No hace falta descargar el repositorio ni instalar Python o DuckDB para verla.

En «Varicela totales por año», las gráficas de notificaciones y tasa anual tienen
un filtro compartido para el conjunto nacional, departamento o municipio, con
búsqueda por nombre o código. La selección actualiza ambas gráficas, su tabla y
la vista ampliada; los departamentos aparecen de norte a sur.

Este repositorio analiza las notificaciones de varicela (evento 831 de Sivigila) del dataset [`data/sivigila_integrado_notification_semanal_municipal.parquet/`](data/sivigila_integrado_notification_semanal_municipal.parquet/) y ofrece una página para explorarlas.

## Procedencia de los datos

Los cinco insumos locales se copiaron de [`data-processing`](https://github.com/thesis-varicella-colombia/data-processing). Sus archivos de datos no están publicados allí en Git; estos enlaces llevan a las fichas técnicas que documentan cómo se obtuvieron y procesaron:

| Copia en este repositorio | Documentación en `data-processing` |
| --- | --- |
| [Notificaciones por semana reportada (`source`)](data/sivigila_integrado_source_semanal_municipal.parquet/) | [Integración semanal municipal](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/integration_data/README.md) |
| [Dataset usado en los análisis: fecha de notificación (`notification`)](data/sivigila_integrado_notification_semanal_municipal.parquet/) | [Integración semanal municipal](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/integration_data/README.md) |
| [Notificaciones por inicio de síntomas (`symptom`)](data/sivigila_integrado_symptom_semanal_municipal.parquet/) | [Integración semanal municipal](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/integration_data/README.md) |
| [Población municipal anual](data/population_municipal_2007_2025.csv) | [Proyecciones municipales procesadas](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/population/README.md) |
| [GeoJSON municipal MGN 2025, comprimido](data/MGN_ADM_MPIO_GRAFICO.geojson.xz) | [Fuente geográfica y descarga](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/raw/municipios/README.md) |

El [README de datos](data/README.md) registra las rutas de origen, las sumas SHA-256 y el uso de cada insumo. La [ficha técnica de los tres Parquet](data/INTEGRATED_DATASETS.md) documenta sus 141 columnas y las diferencias entre variantes. El conjunto integrado también incorpora [cobertura de vacunación](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/vaccine_coverage/README.md) y [variables climáticas](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/climate/README.md).

El [análisis climático semanal](scripts/analyze_climate_lags.py) compara CHIRPS con ERA5 y relaciona anomalías climáticas con notificaciones a rezagos de 0–4 semanas, por departamento y piso térmico, con referencia común 2008–2019. La temperatura se evalúa dentro de pisos y departamentos, sin agregado nacional. La [segunda etapa](scripts/analyze_climate_robustness.py) añade sensibilidad de referencia y tendencia, diagnósticos de autocorrelación y comprobación temporal retrospectiva con ajuste hasta 2019 y evaluación 2022–2025. Los [resultados interactivos](docs/index.html#climate-lags-title), CSV y parámetros están en `docs/data_processed/`; el alcance y la regeneración se explican en [data/README.md](data/README.md).

La [sección de análisis secundarios y cierre](docs/index.html#secondary-title) muestra hospitalizaciones y fallecimientos registrados con series por grupo de edad y total, tasas de cabecera y rural, oportunidad de notificación, un desglose de vigilancia y una matriz de requisitos para el modelo espacio-temporal. Los CSV se regeneran con [`generate_secondary_analysis.py`](scripts/generate_secondary_analysis.py) y [`generate_hospital_age_series.py`](scripts/generate_hospital_age_series.py).

## Alcance de los datos

Cada fila corresponde a una entidad DIVIPOLA de **residencia** y una combinación de año y semana epidemiológicos calculados desde **`FEC_NOT`**. La entidad puede ser un municipio, un área no municipalizada o San Andrés (`Isla`). Solo aparecen combinaciones con al menos una notificación: una semana ausente no equivale automáticamente a cero casos.

`casos_total` cuenta registros notificados del evento 831, no personas enfermas deduplicadas ni tasas de incidencia. Los registros con `AJUSTE=6` o `AJUSTE=D` se excluyen en el procesamiento; no se aplica otra deduplicación. Para calcular tasas deben usarse denominadores de población adecuados y documentar la definición de caso.

`inicio_semana` y `fin_semana` delimitan la semana epidemiológica de `FEC_NOT` (domingo a sábado) en la variante `notification`. Las variantes `source` y `symptom` usan, respectivamente, la semana reportada en `ANO`/`SEMANA` y la semana de `INI_SIN`. Las diferencias entre esas fechas importan al cruzar notificaciones con clima y al interpretar la serie como indicador de transmisión.

## Exclusión de 2007

El periodo de análisis es **2008–2025**. El año 2007 aparece en los gráficos para diagnosticar una discrepancia importante entre la base consolidada y la cifra oficial disponible, pero se excluye de las conclusiones de tendencia y los modelos estadísticos:

| Fuente | Notificaciones o casos de varicela en 2007 |
| --- | ---: |
| Base consolidada (`SUM(casos_total)` para `ano_epidemiologico = 2007`) | 26.294 notificaciones |
| [Protocolo de vigilancia de varicela, sección 5.1.2, p. 4](https://minsalud.gov.co/Documentos%20y%20Publicaciones/PROTOCOLO%20VARICELA.pdf) | 69.695 |

La cifra de la base es **43.401 registros menor**, aproximadamente un **62 %** por debajo de la publicada en el protocolo. En 2007 solo aparecen **92 entidades DIVIPOLA de residencia** con notificaciones. Aquí el año se calcula desde `FEC_NOT`, que puede diferir del año de la cifra oficial. La comparación señala una discrepancia importante, pero no establece su causa: podrían influir las fuentes, los cortes, las definiciones o la cobertura de los registros. Las exclusiones documentadas por códigos de residencia no válidos suman 5.780 registros **en todos los años**, por lo que no explican por sí solas la diferencia de 2007.

Se excluye 2007 del periodo analítico principal para evitar que esa discrepancia distorsione las conclusiones sobre incidencia y tendencia anterior a la vacunación. Sus registros permanecen en el parquet y se muestran en los gráficos para auditar la fuente y el procesamiento. Si se aclara la diferencia, se reevaluará esta decisión.

## Cuadernos de Rₜ nacional

La página muestra dos series de **Rₜ estimado cada día** a partir de los registros individuales:
primero por fecha de notificación `FEC_NOT` y después por inicio de síntomas `INI_SIN`.
El método de la primera, sus supuestos y sus análisis de sensibilidad se explican en
[`notebooks/05_rt_nacional_diario.ipynb`](notebooks/05_rt_nacional_diario.ipynb). Los 19 CSV de entrada están
copiados localmente en `data/sivigila/csv/`; por su tamaño, esa carpeta se excluye de Git. El cálculo se
regenera con `python scripts/rt_daily_sivigila.py` y publica
[`docs/data_processed/numero_reproductivo/rt_national_daily.csv`](docs/data_processed/numero_reproductivo/rt_national_daily.csv). La semana
2008-S52 queda sin dato y se exige historia suficiente para cubrir al menos el 99 % del peso serial en
cada día de una ventana publicada.

El [cuaderno paralelo por inicio de síntomas](notebooks/06_rt_nacional_inicio_sintomas.ipynb)
usa `INI_SIN` de los mismos registros individuales y publica
[`rt_national_symptom_daily.csv`](docs/data_processed/numero_reproductivo/rt_national_symptom_daily.csv).
Reproduce los filtros y la posterior del análisis diario, interpreta el formato excepcional
de 2013 y reconcilia los conteos con el Parquet agregado por síntomas. Su auditoría encuentra
20 semanas sin dato, 18 de ellas en 2013; solo el 40,5 % de los registros elegibles del archivo
de 2013 tienen fecha de inicio interpretable. Por ello, las estimaciones de ese tramo se presentan
con un diagnóstico específico de calidad y no como evidencia aislada de transmisión extrema.

Los filtros compartidos de ambas gráficas ofrecen Rₜ nacional y por departamento o municipio
de residencia, siempre para todas las edades. El filtro por edad se retiró: el estimador univariado
no representa la transmisión entre grupos etarios. Las comparaciones por edad permanecen en
las series de casos e incidencia. Los artefactos anteriores por edad se conservan para trazabilidad. [`scripts/generate_rt_stratified.py`](scripts/generate_rt_stratified.py)
recalcula ambas fechas para seis categorías de edad (incluida edad desconocida), 32 departamentos y
Bogotá D.C., y 1.122 entidades municipales DIVIPOLA. Se ejecuta después de los dos scripts diarios
nacionales con `python scripts/generate_rt_stratified.py`. Los archivos comprimidos se cargan por selección
para evitar descargar todas las series; su formato y reglas están en
[`docs/data_processed/numero_reproductivo/rt_stratified/README.md`](docs/data_processed/numero_reproductivo/rt_stratified/README.md).
La página utiliza la versión de visualización generada por
[`scripts/reduce_rt_visualization.py`](scripts/reduce_rt_visualization.py), un paso separado que
resume bloques de hasta siete días con medias adaptativas y un límite de error visual de 0,75 píxeles
en la vista general. Conserva extremos, cruces de Rₜ = 1, huecos y el detalle diario de 2013–2014.
No cambia los originales ni estima nuevas posteriores; la banda resumida aproxima los límites diarios.
El formato, los parámetros y la trazabilidad están en
[`rt_visualization/README.md`](docs/data_processed/numero_reproductivo/rt_visualization/README.md).

La generación reconcilia las dos particiones con los conteos nacionales diarios y las edades por
notificación con la serie semanal publicada. Las ventanas sin exposición calculable no publican Rₜ;
los ceros locales se asignan solo dentro de semanas nacionales observadas.

[`notebooks/02_rt_nacional.ipynb`](notebooks/02_rt_nacional.ipynb) explica paso a paso la estimación exploratoria
semanal de Rₜ a partir de las notificaciones nacionales de 2008–2025: intervalo serial Gamma desplazado
discretizado por día, reconstrucción diaria desde conteos semanales, posterior Poisson–Gamma, intervalos
creíbles y sensibilidad a los parámetros supuestos.
En concordancia con el protocolo de auditoría de datos del proyecto, la semana 52 de 2008 se conserva
sin dato: no se imputan notificaciones. La serie publicada se regenera con
`python scripts/generate_rt_national.py` en `docs/data_processed/numero_reproductivo/rt_national_weekly.csv` y sirve como
comparación metodológica con la serie diaria mostrada en la página. Requiere `scipy` además de las dependencias del notebook anterior.

El [cuaderno comparativo de las tres rutas](notebooks/07_comparacion_rt_tres_series.ipynb)
alinea las estimaciones en cierres semanales comunes, compara las dos series diarias por fecha y
recalcula superposición de posteriores, pérdida predictiva y acuerdo de regímenes para los
escenarios de sensibilidad. Distingue el efecto de los faltantes de `INI_SIN` en 2013 de las
diferencias observadas entre métodos.

El [cuaderno de áreas de Rₜ por períodos](notebooks/08_areas_rt_inicio_sintomas.ipynb)
descompone la ruta diaria de `INI_SIN` en impulso por encima de 1, área por debajo de 1,
balances lineal y logarítmico y diagnóstico anual. Propaga incertidumbre con 4.000
extracciones de las posteriores Gamma diarias y excluye el tramo de calidad deficiente
de 2013–primer trimestre de 2014 de la comparación principal.

El [canal endémico nacional por cuartiles](notebooks/09_canal_endemico_nacional.ipynb)
compara las notificaciones semanales de 2016–2019 y 2022–2025 con los umbrales
prevacunales de 2008–2014. Distingue el método de mediana y cuartiles del método
geométrico de Bortman, y deja la semana 53 sin clasificar por falta de referencia.

Este Rₜ describe un modelo de las **notificaciones por semana de la fecha de notificación**; no es una estimación causal de la
vacunación ni una medida directa del número de infecciones secundarias. La previa Gamma de forma 1 y tasa 0,2
tiene media 5 y varianza 25: es relativamente difusa, pero no no informativa. El intervalo creíble publicado
es condicional a los pesos y al modelo. El CSV identifica el vacío con `missing_week = True` y las tres
semanas sin estimación alrededor de él (2008-S52–S53 y 2009-S01) con `missing_affected = True`.
`lambda_t` suma la infecciosidad diaria reconstruida dentro de la semana; no se lleva historia a través
del vacío. Las primeras estimaciones después del vacío dependen de la historia omitida y requieren cautela.

El intervalo serial se parametriza con la estimación de Simpson para varicela resumida en Vink et al. (2014):
media 14,1 días y desviación estándar 2,4 días (184 intervalos índice–caso en Inglaterra, 1947–1951).
El artículo estima una media agrupada de 14,0 días y reporta diferencias entre estudios. Por ello, estos
parámetros bibliográficos sirven como escenario de referencia, no como estimaciones para Colombia.

### Cálculo en Python según la lógica paramétrica de EpiEstim

[`scripts/epiestim_parametric_weekly.py`](scripts/epiestim_parametric_weekly.py) implementa en Python la
discretización Gamma desplazada de `discr_si()` y la reconstrucción iterativa diaria de la [ruta de incidencia
agregada de EpiEstim](https://mrc-ide.github.io/EpiEstim/articles/EpiEstim_aggregated_data.html), con `dt=7`
y reconstrucción inicial uniforme. La estimación publicada usa **ventanas de 14 días** (`dt_out=14`),
aproximadamente la media serial bibliográfica de varicela y dos períodos de agregación semanales. EpiEstim
sugiere comenzar con una ventana al menos tan larga como la media del intervalo serial y recomienda para
datos agregados no usar una ventana menor que la agregación. Vink et al. (2014) no proponen una ventana
para estimar Rₜ; la elección se compara con ventanas alternativas en el notebook.
Se trata de una implementación propia, no de una llamada al paquete R. La
[comparación reproducible con EpiEstim 2.4 en R](notebooks/04_comparacion_epiestim_r_python.ipynb)
coteja pesos, reconstrucción y posterior en tres tramos nacionales; esta comprobación
numérica no valida los supuestos epidemiológicos. La semana faltante de 2008
divide la serie y nunca se reemplaza por cero.

La pareja media 14,1 y desviación 2,4 corresponde a un estudio histórico de Inglaterra; otras dos muestras
de varicela de Australia y Taiwán reportan 13,1 ± 2,2 y 14,2 ± 1,3 días, respectivamente. Se incluyen en
el análisis de sensibilidad. Ninguna representa una estimación de varicela colombiana, y esta implementación
no infiere los parámetros seriales a partir de los conteos semanales.

El mismo notebook incluye una extensión territorial exploratoria para 2008–2014: edad media aproximada de
**notificaciones** por región departamental y clase de temperatura municipal, proxies ilustrativos de R₀ y
`p_c`, y un gráfico municipal de cobertura de primera dosis frente a SIR para 2016–2018. Los conteos por edad
no están cruzados con cabecera/rural, así que allí solo se presentan notificaciones y tasas; R₀ por esa
categoría no es identificable con estos insumos. La banda 88–95 % del gráfico es un escenario hipotético,
no un umbral estimado a partir de los datos territoriales.

## Notebook introductorio: I de Moran

El notebook [`notebooks/01_moran_global_knn.ipynb`](notebooks/01_moran_global_knn.ipynb) muestra, paso a paso, el cálculo de la I de Moran global para la tasa municipal de notificaciones de 2025. Construye una matriz de pesos con los ocho municipios más cercanos a un punto interior de cada geometría, explica cada término de la fórmula y compara el resultado con permutaciones aleatorias. Es una primera iteración para entender el procedimiento, no el análisis espacial final.

Desde la raíz del repositorio, con Python 3.12:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
jupyter lab
```

Abrir `notebooks/01_moran_global_knn.ipynb` y ejecutar las celdas en orden. El notebook usa `docs/data_processed/heterogeneidad_espacial/spatial_series_2008_2025.csv` y `docs/data_processed/cartografia/municipal_boundaries_dane.geojson`, incluidos en el repositorio; se puede abrir Jupyter desde la raíz o desde `notebooks/`.

La sección 6 incorpora una sensibilidad breve a cortes administrativos de
80 %, 90 %, 92,9 % y 95 % para el refuerzo 2022–2025, con el mismo universo válido
y la asociación continua como referencia. También revisa la estabilidad de los
contrastes de contexto de los grupos. Los
[métodos y límites](data/README.md#sensibilidad-de-los-grupos-a-los-cortes-administrativos)
explican por qué esos cortes no se aplican a la nueva razón sobre población de 5 años.

## Comparabilidad e incertidumbre

Las secciones correspondientes incluyen tasas municipales directamente ajustadas
con pesos de edad comunes de 2008–2014 (sensibilidad con pesos de 2025), diagnósticos
de precisión de Rₜ sobre los datos diarios originales, sensibilidad espacial con
4/8/12 vecinos y sensibilidad de fase con suavizados circulares de 3/5/9 semanas.
Se conservan los productos originales y se distinguen las comprobaciones de
estabilidad de una validación independiente. Los métodos, scripts, criterios y
límites están en el [README de datos](data/README.md#comparabilidad-temporal-precisión-de-rₜ-y-sensibilidad-espacialestacional).

## Gráficos y vista local

La [página estática](docs/index.html) muestra las notificaciones y tasas anuales, semanales y por edad, curvas estacionales, un mapa de calor ordenado por latitud, gráficos de acrofase y correlación anual, mapas departamentales de fase y amplitud, y un mapa municipal con años y periodos. El [README de `data/`](data/README.md) documenta las fuentes y los cálculos. Cada CSV publicado tiene su propio script generador.

La sección anual también incluye dos dispersiones municipales de casos e
incidencia frente a densidad poblacional (población del año / `mpio_narea` en km²
del GeoJSON original). Comparten filtro anual y animación con velocidades 0,5×,
1× y 2×, y aparecen antes de las conclusiones. El
[script generador](scripts/generate_population_density.py) y las
[reglas del cálculo](data/README.md#casos-e-incidencia-frente-a-densidad-poblacional)
permiten reproducirlas. Las conclusiones describen el aporte limitado de la
densidad y la diferencia entre un promedio territorial y el hacinamiento; su
utilidad ajustada para el modelo queda pendiente de evaluación.

La sección «Cobertura administrativa y dosis sobre población de referencia»,
anterior a «Anomalías (O/E) y cobertura», incluye un mapa municipal para comparar la cobertura administrativa
publicada con `100 × dosis / población de referencia`: población de 1 año para
primera dosis y población de exactamente 5 años para refuerzo. Conserva los años de análisis
2016–2025 y el desplazamiento metodológico ya aplicado a las dosis; usa la población
del mismo año de análisis. Los filtros permiten elegir año, dosis y medida, con
una escala común y datos faltantes en gris. Se regenera mediante
[`generate_vaccine_coverage_comparison.py`](scripts/generate_vaccine_coverage_comparison.py);
las [reglas y limitaciones](data/README.md#comparación-municipal-anual-de-coberturas)
distinguen esta razón poblacional de la cobertura del esquema.
También incluye **Cobertura Sobrevivientes**, solo para primera dosis: `100 × primeras dosis / sobrevivientes_edad_1` del mismo año de análisis. El denominador ya corresponde a nacimientos menos defunciones infantiles del año anterior, sin un segundo desplazamiento. El [dataset copiado y su README](data/births_mortality_dane/integration/README.md) documentan procedencia, faltantes y reproducción.
La misma sección incluye líneas anuales de cobertura e incidencia, con búsqueda
de municipio y filtros de grupo de edad de la incidencia, dosis y medida de
cobertura. El grupo de edad no cambia el denominador de vacunación. Los ejes
separan porcentajes y notificaciones por 100.000 habitantes; los filtros reutilizan
la gráfica y descargan únicamente la serie municipal seleccionada.

El [análisis de Moran/LISA](scripts/generate_moran_lisa.py) calcula cuatro períodos
con 1.102 municipios comparables y publica [Moran global](docs/data_processed/heterogeneidad_espacial/moran_global_periods.csv)
y [LISA municipal](docs/data_processed/heterogeneidad_espacial/moran_lisa_periods.csv). Los mapas permiten
alternar entre clústeres locales con valor p sin ajuste y clústeres que resisten
el ajuste de Benjamini–Hochberg. Nuevo Belén de Bajirá (27493) se excluye por
falta de tasa. La [metodología completa del cálculo](docs/data_processed/heterogeneidad_espacial/moran_lisa/README.md)
documenta las fórmulas, la vecindad por ocho vecinos más cercanos y el esquema de permutaciones.

Desde la raíz del repositorio, con Python 3, `shapely` y [DuckDB CLI](https://duckdb.org/docs/stable/clients/cli/overview.html) instalados:

```bash
python3 scripts/generate_annual_series.py
python3 scripts/generate_weekly_series.py
python3 scripts/generate_age_group_series.py
python3 scripts/generate_spatial_series.py
python3 scripts/prepare_spatial_boundaries.py
python3 scripts/generate_moran_lisa.py
python3 scripts/generate_latitude_week_heatmap.py
python3 scripts/generate_phase_analysis.py
python3 -m http.server 8000 --directory docs
```

Abrir `http://localhost:8000/` en el navegador. El servidor local es necesario para cargar los CSV y el GeoJSON mediante JavaScript; abrir `docs/index.html` directamente como archivo puede bloquear esa carga. Los gráficos usan Vega-Lite y el mapa usa Leaflet y teselas de OpenStreetMap, por lo que la vista local necesita conexión a Internet. Los cambios locales aparecerán en la [página publicada](https://thesis-varicella-colombia.github.io/exploratory-analysis/) después de incorporarlos y publicarlos mediante GitHub Pages.
