# Datos de entrada

Esta carpeta guarda **copias locales** de los insumos necesarios para regenerar los datos publicados por este repositorio. Los scripts que generan los CSV de la página leen estas copias locales. La extracción opcional de clima anual acepta explícitamente la ruta de la fuente procesada mediante `--source-root`. Los CSV que consume la página se generan en `docs/data_processed/` y se publican con GitHub Pages; los insumos de esta carpeta no forman parte de esa carpeta publicada.

## Procedencia

Los insumos proceden de [`thesis-varicella-colombia/data-processing`](https://github.com/thesis-varicella-colombia/data-processing). Los tres directorios Parquet locales coinciden archivo por archivo con los del repositorio de origen; el CSV de población se copió de allí el 16 de octubre de 2026. En esa fecha, la copia local de origen tenía `HEAD` en `cca6bec23ad449563d569e28ac064fdba6b25a39`. Los archivos de datos no estaban registrados en Git en ese repositorio; por ello el commit **no identifica por sí solo** su contenido. Los SHA-256 de abajo identifican las copias exactas utilizadas aquí. El GeoJSON MGN 2025 se copió del mismo repositorio a `data/` comprimido con XZ, sin modificar el contenido descomprimido.

Las notificaciones originales proceden de los [microdatos de Sivigila publicados por el Instituto Nacional de Salud (INS)](https://portalsivigila.ins.gov.co/Paginas/Buscador.aspx); `data-processing` los convirtió, procesó e integró antes de producir el Parquet usado aquí.

| Insumo local | Ruta y ficha en `data-processing` | Contenido |
| --- | --- | --- |
| [`sivigila_integrado_source_semanal_municipal.parquet/`](sivigila_integrado_source_semanal_municipal.parquet/) | `data/processed/integration_data/sivigila_integrado_source_semanal_municipal.parquet/` · [ficha técnica local](INTEGRATED_DATASETS.md) | Notificaciones de varicela (evento 831) por entidad DIVIPOLA de residencia y semana epidemiológica reportada, con variables de población y otras fuentes integradas. |
| [`sivigila_integrado_notification_semanal_municipal.parquet/`](sivigila_integrado_notification_semanal_municipal.parquet/) | `data/processed/integration_data/sivigila_integrado_notification_semanal_municipal.parquet/` · [ficha técnica local](INTEGRATED_DATASETS.md) | **Fuente de los análisis publicados.** Registros agregados por semana de la fecha de notificación (`FEC_NOT`). |
| [`sivigila_integrado_symptom_semanal_municipal.parquet/`](sivigila_integrado_symptom_semanal_municipal.parquet/) | `data/processed/integration_data/sivigila_integrado_symptom_semanal_municipal.parquet/` · [ficha técnica local](INTEGRATED_DATASETS.md) | Registros agregados por semana de inicio de síntomas (`INI_SIN`); omite registros sin fecha interpretable. |
| [`population_municipal_2007_2025.csv`](population_municipal_2007_2025.csv) | `data/processed/population/population_municipal_2007_2025.csv` · [ficha de población](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/population/README.md) | Población municipal anual. Cada clave `codigo_municipio`–`ano_epidemiologico` aparece una vez. |
| [`population_vaccine_ages_municipal_2016_2025.csv`](population_vaccine_ages_municipal_2016_2025.csv) | Extracto de los dos Excel de `data-processing/data/raw/population/`, mediante `scripts/extract_vaccine_age_population.py` | Edades simples 1, 4, 5 y 6, ambos sexos y área Total; incluye la suma 4+5+6. Los metadatos registran los SHA-256 de los Excel. La cobertura usa solo edades 1 y 5; la suma 4+5+6 se conserva como auxiliar histórico. |
| [`vaccine_coverage_municipal_lagged_2016_2025.csv`](vaccine_coverage_municipal_lagged_2016_2025.csv) | `data/processed/vaccine_coverage/coberturas_municipales_2016_2025.csv` · [ficha de cobertura](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/vaccine_coverage/README.md) | Cobertura administrativa municipal de primera dosis y refuerzo. El año de análisis ya es el año de la hoja PAI más uno; no debe aplicarse otro rezago. |
| [`climate_municipal_annual_2015_2025.csv`](climate_municipal_annual_2015_2025.csv) | Extracto generado el 26 de octubre de 2026 de los Parquet semanales de [ERA5](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/climate/README.md) y [CHIRPS](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/chirps_precipitation/README.md) mediante [`extract_climate_municipal_annual.py`](../scripts/extract_climate_municipal_annual.py) | Resúmenes por municipio y año epidemiológico de humedad específica, temperatura y precipitación, con número de semanas válidas. Se extrae de la serie climática completa, sin condicionar a semanas con casos. |
| [`MGN_ADM_MPIO_GRAFICO.geojson.xz`](MGN_ADM_MPIO_GRAFICO.geojson.xz) | `data/raw/municipios/MGN_ADM_MPIO_GRAFICO.geojson` · [ficha geográfica](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/raw/municipios/README.md) | Geometría DANE MGN 2025 de municipios, áreas no municipalizadas e Isla; copia íntegra comprimida. |

Los Parquet integrados contienen además columnas de [cobertura municipal de vacunación](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/vaccine_coverage/README.md), [precipitación CHIRPS](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/chirps_precipitation/README.md) y [temperatura, humedad y precipitación ERA5](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/climate/README.md). Estas fichas describen las fuentes originales, la preparación y las limitaciones de las variables integradas.

## Mapa climático municipal

[`generate_climate_map.py`](../scripts/generate_climate_map.py) agrega los Parquet semanales de 2007–2025 en 4 períodos y 19 años para cinco variables. Los [archivos JSON, su esquema y la metodología](../docs/data_processed/heterogeneidad_espacial/climate_map/README.md) están en `docs/data_processed/heterogeneidad_espacial/climate_map/`. Cada archivo contiene promedios semanales municipales, semanas válidas y totales, línea base 2007–2019, anomalías y límites fijos de color por variable. El navegador recibe solo esos agregados, no las series semanales.

```bash
.venv/bin/python scripts/generate_climate_map.py --source-root ../data-processing/data/processed
```

## Comparación climática y rezagos semanales

`scripts/analyze_climate_lags.py` lee los Parquet climáticos semanales completos de
`data-processing/data/processed`, no únicamente las semanas con casos del Parquet
integrado. Para regenerar los CSV publicados:

```bash
.venv/bin/python scripts/analyze_climate_lags.py --source-root ../data-processing/data/processed
```

El script exige ≥95 % de cobertura de área y días por municipio y variable.
Compara CHIRPS y ERA5 en las mismas semanas municipales (cobertura, diferencia
ERA5 − CHIRPS, diferencia absoluta y correlaciones). CHIRPS es la precipitación
principal por cobertura y por ser una estimación satelital independiente de ERA5;
ERA5 es sensibilidad. La humedad específica ERA5 es la variable de humedad
principal; la humedad relativa ERA5 es sensibilidad, no otra fuente independiente.
La temperatura media semanal ERA5 (°C) define pisos térmicos a partir del promedio
municipal de 2015–2019, con al menos 208 de 260 semanas válidas: frío &lt;18 °C,
templado 18–24 °C (incluidos los límites) y cálido &gt;24 °C. Sus rezagos se
evalúan dentro de cada piso y departamento, no en el agregado nacional.

Las notificaciones se unen al calendario climático completo de 2008–2025; una
semana municipal sin fila de notificación se cuenta como cero únicamente si hay
notificaciones en algún municipio del país durante esa semana. La disponibilidad
nacional se determina antes de filtrar por cobertura climática o población.
Las semanas nacionales sin observaciones, como 2008-S52, conservan casos, tasa y
anomalía de notificaciones ausentes; la suma regional no los convierte en cero.
El campo `notification_week_observed` identifica esta disponibilidad en el CSV
regional. Los valores climáticos observados se mantienen para la comparación de
fuentes y las exposiciones rezagadas. Se agrega por
departamento, Colombia y piso térmico, con clima ponderado por población
municipal y un mínimo de 90 % de cobertura poblacional semanal.

La vista principal aplica una referencia estacional fija de **2008–2019** a todos
los períodos: para cada región y semana epidemiológica se calcula la media del
clima y de `log(1 + tasa semanal por 100.000)`, con al menos ocho años válidos por
variable. Los datos de 2020–2025 no intervienen en ese perfil. Se calculan Pearson
y Spearman para clima en `t − k` frente a notificaciones en `t`, con rezagos de
0–4 semanas y emparejamiento por fecha exacta. Se excluyen las semanas 53 y se
exigen 30 parejas para estimar un coeficiente. El cambio de referencia no elimina
las tendencias ni identifica efectos de clima, vacunación o vigilancia.

`analyze_climate_lags.py` invoca además
[`analyze_climate_robustness.py`](../scripts/analyze_climate_robustness.py).
Para repetir esta segunda etapa desde el panel regional ya extraído:

```bash
.venv/bin/python scripts/analyze_climate_robustness.py
```

El selector de sensibilidad compara cuatro tratamientos: referencia común
2008–2019; la misma retirando una tendencia lineal por región, período y variable;
referencia común prevacunal 2008–2014 (mínimo cinco años válidos); y la referencia
anterior calculada dentro de cada período. Esta última se conserva para comparar,
no como evidencia independiente de estabilidad: con dos años de referencia,
las anomalías de 2020 y 2021 son opuestas y sus correlaciones anuales a rezago cero
coinciden por construcción. El detrendido por período usa todo el período y es
una sensibilidad descriptiva, no la evaluación temporal reservada.

Los resultados principales son `climate_weekly_regions.csv`,
`climate_lag_correlations.csv` y `climate_lag_correlations_annual.csv`. En el archivo
anual, `baseline_period` identifica la referencia fija y `outcome_period` el período
de las semanas de notificación. Los archivos `climate_lag_sensitivity.csv` y
`climate_lag_sensitivity_annual.csv` añaden la columna `reference` para los cuatro
tratamientos. `climate_seasonal_reference.csv` conserva medias y número de años
válidos por semana y variable. Las fuentes y pisos térmicos siguen en
`climate_source_comparison.csv` y `climate_thermal_floors.csv`.

`climate_temporal_diagnostics.csv` publica pendientes por año y ACF a 1, 4, 13 y
52 semanas de las anomalías comunes, antes y después del detrendido lineal. La
ACF usa la covarianza no ajustada dividida por la varianza: los pares se buscan
por diferencia exacta de fechas, conservando huecos, y la media/varianza usan las
observaciones válidas del período. No es simplemente el Pearson entre dos series
recortadas ni se publican p-valores que supongan semanas independientes.

`climate_temporal_validation.csv` separa el ajuste de la evaluación. Por variable
y territorio, se elige el rezago de 0–4 por el menor ECM agrupado en orígenes
móviles 2015–2019, con al menos tres años evaluables: cada referencia y ajuste de
un año usa solo 2008 hasta el año anterior. Todos los rezagos se comparan sobre
las mismas fechas evaluables. Se fija después el perfil y los coeficientes con
2008–2019 y se evalúa 2022–2025, excluyendo 2020–2021 del ajuste y de la puntuación.
El modelo de referencia combina estacionalidad fija y tendencia lineal; el
alternativo añade una variable climática observada. Se conservan RMSE en escala
log(1 + tasa), Pearson de las anomalías y ganancia relativa de ECM, junto con
los coeficientes ajustados. La comparación usa las mismas parejas para ambos
modelos; un cambio de correlación no sustituye la comparación de errores.

Los intervalos nominales de la ganancia usan 400 remuestreos de bloques pareados
de 4, 13 y 26 semanas consecutivas, con semillas reproducibles. No unen semanas
separadas por huecos o por una semana 53 excluida. No incorporan incertidumbre
del ajuste o selección del rezago ni corrección por comparaciones múltiples;
ninguna longitud de bloque garantiza cubrir toda la dependencia temporal.

Esta es una **comprobación retrospectiva condicional con clima observado**, sobre
años que el proyecto ya había explorado. No es una validación prospectiva
independiente, pronóstico operativo ni efecto causal ajustado. Un referente lineal
puede fallar ante cambios de etapa; las variables climáticas se evalúan por
separado y no se controla toda la confusión. Los parámetros, particiones y
recuentos están en `climate_robustness_metadata.json`.

Definiciones de ACF y separación temporal consultadas:
[documentación de statsmodels](https://www.statsmodels.org/stable/generated/statsmodels.tsa.stattools.acf.html)
y [Hyndman y Athanasopoulos, evaluación temporal](https://otexts.com/fpp3/tscv.html).

Al generar el extracto climático el 26 de octubre de 2026, la copia local de
`data-processing` tenía `HEAD` en `9f3c872d250eff5b196a935e11fe7524d34b0ef0`.
Ese commit no identifica por sí solo los Parquet climáticos; el SHA-256 del
extracto local está registrado abajo.

### Integridad de las copias

| Archivo | SHA-256 |
| --- | --- |
| `sivigila_integrado_source_semanal_municipal.parquet/part-00000-28a93b17-ad5a-4e7c-aa6c-0f91af7c65d8-c000.snappy.parquet` | `683648606247556885945becbf8b5981f37ab14b6a8bae1f9fb653b5624039ae` |
| `sivigila_integrado_source_semanal_municipal.parquet/part-00001-28a93b17-ad5a-4e7c-aa6c-0f91af7c65d8-c000.snappy.parquet` | `2e84e5eb0b6c6e84ee43a34de522dec742a9c627ea531d0cd44407dd9cd94fe7` |
| `sivigila_integrado_source_semanal_municipal.parquet/part-00002-28a93b17-ad5a-4e7c-aa6c-0f91af7c65d8-c000.snappy.parquet` | `84c46566ae14be86c251d4bc2e72c056888a6751e88e8b1e38ff2bdd35d6611d` |
| `sivigila_integrado_notification_semanal_municipal.parquet/part-00000-c421289c-3950-478c-974a-0c56e15bbae6-c000.snappy.parquet` | `a2158dfe01f45150c9624dbdef4bafd6364e8b0e18d97b6a2045a4f20700bbed` |
| `sivigila_integrado_notification_semanal_municipal.parquet/part-00001-c421289c-3950-478c-974a-0c56e15bbae6-c000.snappy.parquet` | `b03d98e97103982e187488fbb05167dd1083a6cb6b5686b67f7925bc3eac3423` |
| `sivigila_integrado_notification_semanal_municipal.parquet/part-00002-c421289c-3950-478c-974a-0c56e15bbae6-c000.snappy.parquet` | `fb0c6293bae1d102aebce8bd18a4e4b1124c67be668956cc0562a73d07ff06ea` |
| `sivigila_integrado_symptom_semanal_municipal.parquet/part-00000-6b73ec1d-f6b9-4902-8788-cd51daa073c5-c000.snappy.parquet` | `f01f1c5fb54b721a243d9d9401ba58e53726cbbbffad1ac82d27ae0f09e1cb92` |
| `sivigila_integrado_symptom_semanal_municipal.parquet/part-00001-6b73ec1d-f6b9-4902-8788-cd51daa073c5-c000.snappy.parquet` | `f5fda2586479a953e454b2e4eb4f0f525ce00fa1a62e1ec87ac645580e370140` |
| `sivigila_integrado_symptom_semanal_municipal.parquet/part-00002-6b73ec1d-f6b9-4902-8788-cd51daa073c5-c000.snappy.parquet` | `1a5130ab6473bd63730fae6e63a5406fcc0a03597ce3cf80cc2e830e7498e6aa` |
| `population_municipal_2007_2025.csv` | `8b8392c3c9d03f130018ad895fab252ca5fd3bb1c37494c8367e515f3b8343f8` |
| `vaccine_coverage_municipal_lagged_2016_2025.csv` | `beda95da6407fb52f6c2b089a22dbd85f4efe40dbc8a12934c11fd0701831ff3` |
| `climate_municipal_annual_2015_2025.csv` | `3c33d224694748804ea44eac791b719660816ac7df268297a591357ca00c670d` |
| `MGN_ADM_MPIO_GRAFICO.geojson.xz` | `86d527cd493b2a8bc1513dc84dc775a7c52973f75528873dfa64f2b9d3f7b4e6` |

SHA-256 del GeoJSON descomprimido: `e5bce5de037c0b5de0d20ccef291ddc274cfc09f29c509500bb8359bd551d7f7`.

La [documentación de población del repositorio de origen](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/population/README.md) explica cómo se construyó el CSV a partir de las proyecciones municipales. La [documentación del dataset integrado](https://github.com/thesis-varicella-colombia/data-processing/blob/main/data/processed/integration_data/README.md) describe las uniones y su unidad de observación.

La [ficha técnica local](INTEGRATED_DATASETS.md) documenta las 141 columnas, tipos, unidad de observación, uniones, cobertura y diferencias de calendario entre las tres variantes. Los gráficos publicados usan `notification` y se limitan a 2007–2025 porque la serie local de población termina en 2025.
La variante `symptom` conserva 1.195.823 casos, 55.701 menos que `notification` (4,45 %). Permite comparar series agregadas por semana de inicio de síntomas, pero no identifica pares transmisor–caso secundario y no permite estimar la distribución del intervalo serial.

## Análisis secundarios y cierre

[`generate_secondary_analysis.py`](../scripts/generate_secondary_analysis.py) genera las series
anuales de hospitalización, fallecimientos registrados, cabecera/rural y oportunidad de notificación y el desglose
complementario para 2008–2025:

```bash
.venv/bin/python scripts/generate_secondary_analysis.py
```

Lee los conteos de la variante `notification` y suma una sola vez la población anual
de cada municipio. `hospitalizaciones_por_100k` divide los registros con `PAC_HOS=1`
por población total; `hospitalizaciones_por_100_casos` los divide por todas las
notificaciones. `casos_fallecidos` cuenta registros con condición final fallecido
(`CON_FIN=2`); `fallecimientos_por_100k` y `fallecimientos_por_100_casos`
usan esos mismos denominadores. La condición final no identifica la causa de
muerte y algunos registros tienen condición desconocida. Las tasas de cabecera y rural usan sus respectivas poblaciones;
la categoría rural suma centro poblado y rural disperso. El desglose de demora
usa todas las notificaciones como denominador e incluye fechas faltantes o
inversas, particularmente numerosas en 2013. El CSV complementario da conteos
y porcentajes del total anual para fuente de notificación (incluida BAI),
clasificación inicial, ajuste, régimen, estrato y grupos especiales. Los grupos
especiales pueden superponerse y las categorías de otras dimensiones pueden
estar incompletas. Los campos originales de fuente de notificación y estrato
están vacíos en 2008–2017; sus categorías se marcan como no disponibles en vez
de presentar ceros. Salidas:
[`secondary_annual_2008_2025.csv`](../docs/data_processed/analisis_secundarios/secondary_annual_2008_2025.csv) y
[`secondary_breakdown_2008_2025.csv`](../docs/data_processed/analisis_secundarios/secondary_breakdown_2008_2025.csv).

Las series por edad de hospitalización y fallecimientos registrados usan
[`generate_hospital_age_series.py`](../scripts/generate_hospital_age_series.py):

```bash
.venv/bin/python scripts/generate_hospital_age_series.py
```

El agregado semanal no cruza estos desenlaces con la edad. Este script lee los CSV
individuales de [`sivigila/csv/`](sivigila/csv/), aplica las mismas exclusiones,
homologaciones geográficas, fecha de notificación y conversión de edad que el
procesamiento original, y verifica por año que casos, hospitalizaciones y
fallecimientos registrados sumen exactamente los totales integrados. Para cada
grupo etario, la tasa usa su
población anual y la proporción usa sus notificaciones; los registros de edad
desconocida permanecen en el total. La misma regla se aplica a los fallecimientos;
el indicador procede de la condición final registrada, no de una causa de muerte
atribuida a varicela. Salida:
[`secondary_hospital_age_2008_2025.csv`](../docs/data_processed/analisis_secundarios/secondary_hospital_age_2008_2025.csv).

## Uso en los gráficos anuales

`scripts/generate_annual_series.py` suma `casos_total` por año epidemiológico. Estas son **notificaciones**, no personas enfermas deduplicadas. El script divide ese total entre la suma de `poblacion_total` de **todos** los municipios del CSV anual y multiplica por 100.000. No suma la población integrada del Parquet: esta se repite en cada semana y solo está presente donde hubo notificaciones. La salida se llama *tasa anual de notificación por 100.000 habitantes* y describe lo registrado en la fuente procesada. El CSV de población contiene algunas filas con valor cero: se conservan en la suma y su cantidad se informa por año en `zero_population_entities`.

Para 2007, el [protocolo de vigilancia de varicela, sección 5.1.2, página 4](https://www.minsalud.gov.co/Documentos%20y%20Publicaciones/PROTOCOLO%20VARICELA.pdf) informa **69.695 casos**. Ese valor se conserva como referencia en el script y en el CSV derivado. La variante `notification` suma **26.294 notificaciones** y registra **92 entidades de residencia** ese año. La diferencia señala una discrepancia de cobertura o definición aún no resuelta; por eso 2007 se muestra como diagnóstico y se excluye de la línea de tasas 2008–2025. El periodo actualizado de trabajo es 2008–2025, aunque la propuesta original terminaba en 2023. Véase también el [README principal](../README.md).

Para regenerar el CSV desde la raíz de este repositorio, con Python 3 y DuckDB CLI instalado:

```bash
python3 scripts/generate_annual_series.py
```

El script produce `docs/data_processed/varicela_totales_por_anio/annual_series_2007_2025.csv` sin leer archivos externos al repositorio.

### Filtros nacionales, departamentales y municipales

Las gráficas «Notificaciones por año» y «Tasa anual de notificación» comparten
un buscador con la opción predeterminada «Todos los municipios y departamentos»,
los 32 departamentos y Bogotá D.C., y las 1.122 entidades de la cartografía.
Los departamentos se ordenan de norte a sur y los municipios se agrupan en ese
mismo orden. La búsqueda acepta nombre, código o la opción completa de la lista.

[`generate_annual_territorial.py`](../scripts/generate_annual_territorial.py)
publica un JSON por selección y un [catálogo](../docs/data_processed/varicela_totales_por_anio/manifest.json)
en `varicela_totales_por_anio/`. Reutiliza las notificaciones, poblaciones y banderas de
registro de `population_density_2007_2025.csv`; no usa el área ni la densidad para
estas gráficas. La homologación histórica ya incluye Mapiripana en Barrancominas.
La opción nacional conserva exactamente los valores del CSV anual original,
que permanece sin modificar.

Por departamento se suman notificaciones y población anual disponible y luego
se calcula `100000 × suma de notificaciones / suma de población`. No se promedian
tasas municipales. El detalle conserva cuántas entidades tienen población ausente
o cero; una población total ausente o no positiva deja la tasa sin dato. Se conserva la convención
de asignar cero cuando no hay fila municipal de notificaciones, con su límite:
no demuestra ausencia de enfermedad o vigilancia completa.

El filtro modifica los datos de las mismas dos gráficas, sin recrearlas; descarga
solo la selección solicitada y conserva una caché de hasta 16 series. La vista
ampliada utiliza la selección actual. El marcador oficial de 69.695 casos de 2007
se muestra únicamente para el conjunto nacional, y 2007 continúa como diagnóstico
para todos los territorios. Las conclusiones de las series anuales siguen
identificadas como nacionales. El [README de la serie anual](../docs/data_processed/varicela_totales_por_anio/README_annual_series.md),
enlazado antes de las gráficas de densidad, reúne las fuentes, el diccionario y las
descargas del CSV nacional y del catálogo territorial.

```bash
.venv/bin/python scripts/generate_annual_territorial.py
```

## Serie semanal nacional

Las dos gráficas semanales enlazan a las [Especificaciones de los datos](../docs/data_processed/evolucion_semanal/README.md),
con descripción, fuentes, diccionario y descarga del CSV compartido.

El indicador exploratorio de reproducción semanal se genera a partir de este CSV con
`python3 scripts/generate_rt_national.py` y se guarda en
`docs/data_processed/numero_reproductivo/rt_national_weekly.csv`. Se selecciona `all` para 2008–2025; la semana sin registro
52 de 2008 se conserva sin dato; no se aplican imputaciones ad hoc. La columna `missing_week` identifica
esa semana y `missing_affected` marca 2008-S52–S53 y 2009-S01, sin estimación al reiniciar
la reconstrucción después del vacío. La ventana móvil de 14 días también deja 2009-S02 sin estimación;
Rₜ se reanuda en 2009-S03. `lambda_t` suma la infecciosidad diaria
reconstruida dentro de cada semana y no arrastra casos a través de la semana faltante.
Las estimaciones iniciales de 2009, en especial 2009-S03, son sensibles a esa historia omitida.
Usa la discretización diaria de una Gamma desplazada para el intervalo serial de referencia de Vink et al.
(2014), con los parámetros de Simpson para varicela (media 14,1 días, desviación 2,4 días), reconstrucción
iterativa de incidencia diaria y ventanas de estimación de 14 días. Esta ventana aproxima la media serial
agrupada de 14 días del artículo y contiene dos períodos de agregación semanales; EpiEstim sugiere empezar
con una ventana al menos tan larga como la media serial y recomienda no usar menos que el período de
agregación. La previa Gamma de forma 1 y tasa 0,2
(media 5, varianza 25) es
relativamente difusa, no completamente no informativa. Los límites creíbles al 95% son condicionales al modelo.
Los parámetros seriales provienen de una muestra histórica inglesa, no son estimaciones colombianas: la demora
entre síntomas y notificación de cada caso no identifica el intervalo entre dos casos vinculados por transmisión.
El procedimiento se explica paso a paso en
[`notebooks/02_rt_nacional.ipynb`](../notebooks/02_rt_nacional.ipynb). Las fechas son semanas
epidemiológicas de la **fecha de notificación**, por lo que el resultado no mide directamente la transmisión biológica.

`scripts/generate_weekly_series.py` produce `docs/data_processed/evolucion_semanal/weekly_series_2007_2025.csv`. Suma `casos_total` y los cinco conteos por grupo de edad del Parquet para cada año y semana epidemiológicos de la fecha de notificación, entre 2007 y 2025. Cada fila identifica el grupo mediante `age_group`; `all` representa todas las edades e incluye las notificaciones sin edad registrada. No se ofrece `unknown` como grupo seleccionable porque carece de denominador de población.

Cada tasa semanal divide las notificaciones de la semana entre la población anual nacional del grupo correspondiente, tomada del mismo CSV de población utilizado en los gráficos anuales, y multiplica por 100.000. Por tanto, representa notificaciones **de esa semana** por 100.000 habitantes, no una tasa anual ni una tasa anualizada. Las tasas semanales redondeadas no se suman para obtener la tasa anual. El script comprueba que, en cada semana registrada, los cinco grupos y la categoría sin edad sumen el total nacional.

`week_position` ordena las semanas consecutivamente y permite mostrar los años epidemiológicos en el eje horizontal, incluso cuando la fecha de inicio de una semana cae en el año calendario anterior. Si no existe registro nacional para una semana intermedia, el CSV deja vacíos el conteo y la tasa de todos los grupos, y la línea se interrumpe: no se imputa cero. Esto ocurre en la semana 52 de 2008. Si hay registros en una semana pero un grupo de edad no registra casos, su conteo es cero. El tramo de 2007 se presenta como referencia diagnóstica por la discrepancia descrita arriba.

```bash
python3 scripts/generate_weekly_series.py
```

## Serie diaria nacional de varicela

[`sivigila/csv/`](sivigila/csv/) contiene una copia local de los 19 CSV individuales
`Datos_2007_831.csv`–`Datos_2025_831.csv` de `data-processing/data/raw/sivigila/csv/`.
También se copiaron su [README](sivigila/README.md), [diccionario](sivigila/dic_datos.md)
y la [tabla DIVIPOLA](sivigila/DIVIPOLA-_Códigos_municipios_20261007.csv) usada para
reproducir los filtros de residencia. Los 19 CSV se compararon con las fuentes
mediante SHA-256 después de copiarlos. Por su tamaño (568 MB), el directorio
`sivigila/csv/` está excluido de Git: quien clone el repositorio debe copiarlo
desde el origen a esa ruta antes de ejecutar el análisis.

`python scripts/rt_daily_sivigila.py` genera
[`docs/data_processed/numero_reproductivo/rt_national_daily.csv`](../docs/data_processed/numero_reproductivo/rt_national_daily.csv)
desde la fecha individual `FEC_NOT`, sin reconstruir conteos diarios desde totales
semanales. Reproduce los filtros y la asignación de semanas de la serie agregada:
cada suma semanal observada debe coincidir, y los siete días de 2008-S52 quedan
sin dato. El método, las comprobaciones y la interpretación se presentan en
[`notebooks/05_rt_nacional_diario.ipynb`](../notebooks/05_rt_nacional_diario.ipynb).
Esta es la primera de las dos series de Rₜ que carga la página web. El estimador reinicia la infectividad
después de 2008-S52 y publica una ventana diaria solo cuando todos sus días tienen
disponible al menos el 99 % de la masa del intervalo serial supuesto; con los parámetros
principales, las primeras fechas con Rₜ son 2008-02-01 y 2009-01-30.

### Serie diaria por inicio de síntomas

[`notebooks/06_rt_nacional_inicio_sintomas.ipynb`](../notebooks/06_rt_nacional_inicio_sintomas.ipynb)
repite el análisis con la fecha individual `INI_SIN`. El script
[`scripts/rt_symptom_sivigila.py`](../scripts/rt_symptom_sivigila.py) aplica los mismos filtros de
residencia y ajuste, interpreta `INI_SIN` del archivo de 2013 como mes/día/año y contrasta cada
suma semanal con el [Parquet `symptom`](sivigila_integrado_symptom_semanal_municipal.parquet/).
Produce [`rt_national_symptom_daily.csv`](../docs/data_processed/numero_reproductivo/rt_national_symptom_daily.csv)
y la [referencia semanal auditada](../docs/data_processed/numero_reproductivo/weekly_series_symptom_2008_2025.csv).
La página muestra esta serie inmediatamente después del Rₜ por notificación, con una vista
adicional de 2013–inicios de 2014 en escala completa.
Hay 20 semanas sin total por inicio de síntomas, 18 de ellas en 2013. En ese archivo fuente,
solo 37.920 de 93.606 registros elegibles (40,5 %) tienen `INI_SIN` interpretable. Las semanas
faltantes permanecen sin dato y las estimaciones alrededor de 2013 requieren especial cautela.

## Serie por grupo de edad

Las tres gráficas enlazan a las [Especificaciones de los datos](../docs/data_processed/varicela_grupo_edad/README.md),
que reúnen descripción, fuentes, diccionario y descarga del CSV compartido.

`scripts/generate_age_group_series.py` produce `docs/data_processed/varicela_grupo_edad/age_group_series_2007_2025.csv`. Para cada año suma las notificaciones de los cinco grupos de edad disponibles en el Parquet: menor de 1, 1–4, 5–14, 15–49 y 50 años o más. Las notificaciones con edad desconocida se incluyen en el CSV como `unknown`, pero no forman una línea; no se les calcula una tasa porque no existe un denominador de población para esa categoría. En 2008 hay 1.183 notificaciones sin edad registrada; el script comprueba que los cinco grupos y esa categoría sumen el total anual.

La tasa de cada grupo divide sus notificaciones anuales entre la suma de la población municipal anual de ese mismo grupo y multiplica por 100.000. La fuente y la convención son las mismas que para la serie nacional. Los gráficos por edad incluyen 2007 como referencia diagnóstica, aunque el total de ese año en la base integrada está cuestionado; el periodo analítico principal sigue siendo 2008–2025.

```bash
python3 scripts/generate_age_group_series.py
```

## Mapa municipal

`scripts/generate_spatial_series.py` produce `docs/data_processed/heterogeneidad_espacial/spatial_series_2008_2025.csv` para los años 2008–2025 y cuatro periodos: 2008–2014, 2015–2019, 2020–2021 y 2022–2025. Suma `casos_total` del Parquet por municipio y año y usa la población municipal del CSV local una sola vez por año. Cuando no hay filas de notificaciones para un municipio-año con población, registra cero notificaciones; esto describe la base y no prueba ausencia de enfermedad. Si falta población, la tasa queda vacía.

La tasa anual es `notificaciones / población anual × 100.000`. La tasa de cada periodo es `suma de notificaciones / suma de poblaciones anuales × 100.000`: una tasa promedio anual ponderada por población, comparable entre periodos de distinta duración. Si un municipio no tiene población en todos los años de un periodo, el denominador incluye solo los años disponibles; la columna `years` indica cuántos son.

El mapa usa `docs/data_processed/cartografia/municipal_boundaries_dane.geojson`, generado desde la copia comprimida en `data/`. El [GeoJSON MGN 2025 del DANE](https://geoportal.dane.gov.co/mparcgis/rest/services/MGN2025/Serv_CapasMGN_2025/FeatureServer/317) se simplifica para la web conservando código DIVIPOLA, nombre, departamento y tipo de unidad. Contiene 1.122 polígonos: 1.103 municipios, 18 áreas no municipalizadas y una Isla. Todos sus códigos están en el CSV de población de 2025. Mapiripana (`94663`), antigua área no municipalizada y hoy centro poblado de Barrancominas (`94343`), no tiene polígono independiente en esta geometría de 2025; el mapa usa los límites de 2025 para todos los años, por lo que los cambios territoriales históricos no se representan.

```bash
python3 scripts/generate_spatial_series.py
python3 scripts/prepare_spatial_boundaries.py
```

## Diagnóstico municipal de ceros y anomalías ajustadas por edad

[`scripts/diagnose_municipal_zero_inflation.py`](../scripts/diagnose_municipal_zero_inflation.py)
genera [`municipal_zero_diagnostics_2008_2014.csv`](../docs/data_processed/anomalias_cobertura/municipal_zero_diagnostics_2008_2014.csv)
para las 1.122 entidades de la cartografía. En las 363 semanas nacionales observadas de 2008–2014,
una fila municipal ausente se representa como cero **solo a efectos del diagnóstico**; no demuestra
que la vigilancia municipal haya sido completa. El script cuenta, por entidad, la fracción de semanas
sin notificaciones y cuántas de las 52 posiciones semanales tienen los tres cuartiles iguales a cero
entre los años disponibles. El cálculo no ajusta 1.122 canales endémicos ni 1.122 modelos ARIMA.

[`scripts/generate_age_standardized_sir.py`](../scripts/generate_age_standardized_sir.py)
genera [`age_standardized_sir_municipal_periods.csv`](../docs/data_processed/anomalias_cobertura/age_standardized_sir_municipal_periods.csv)
y [`age_standardized_reference_rates.csv`](../docs/data_processed/anomalias_cobertura/age_standardized_reference_rates.csv)
para los 1.102 municipios con población anual completa de 2008–2025. La estandarización indirecta
usa los cinco grupos de edad del Parquet: para cada municipio y período suma la población de cada
año y grupo, la multiplica por la tasa conjunta de los 1.102 municipios del panel y suma los cinco casos esperados.
Los casos de edad desconocida se excluyen tanto del observado como de la tasa de referencia.
`sir_period` compara con las tasas del panel del mismo período; `sir_pre` fija las tasas del panel
de 2008–2014. Son preguntas distintas y no se deben intercambiar al interpretar el umbral SIR = 1.
Una fila municipio-año ausente en el Parquet se representa como cero notificaciones observadas, no
como evidencia de ausencia de enfermedad.

[`scripts/generate_sir_coverage_panel.py`](../scripts/generate_sir_coverage_panel.py)
cruza los SIR con la copia local de PAI y escribe
[`age_standardized_sir_coverage_periods.csv`](../docs/data_processed/anomalias_cobertura/age_standardized_sir_coverage_periods.csv).
Para 2015–2019 solo hay cobertura etiquetada 2016–2019; los años 2020–2021 y 2022–2025
coinciden con sus períodos de SIR. Se conserva el porcentaje administrativo original y se
registran los años faltantes o superiores a 100 %. La matriz 2 × 2 solo debe clasificar
municipios con porcentajes finitos y no negativos en **todos** los años requeridos.
Se limita cada porcentaje anual a 100 % antes de calcular su media; los originales
y los años ajustados se conservan para auditoría.
La cobertura de dosis al año de edad o de refuerzo a los cinco años no es la fracción inmune
de toda la población: compararla con un umbral teórico es descriptivo y no prueba causalidad.
El script no estima un umbral SVEIR; la función `classify_quadrants` exige que se le proporcione
un `critical_coverage` derivado y justificado de un modelo especificado.
La página utiliza inicialmente 92,9 %, obtenido del
[escenario R₀ con edades individuales](../docs/data_processed/varicela_grupo_edad/README_r0_individual_age.md):
`100 × (1 - 1/6.8636) / 0.92 ≈ 92.86 %`. Se redondea a una cifra decimal y
se utiliza 92,9 % en la clasificación, el cruce espacial y el seguimiento.
Es un escenario ilustrativo, no un umbral estimado mediante SVEIR. Al seleccionar primera dosis, el 92,9 % es solo un corte
descriptivo común; la misma fórmula con eficacia supuesta de 0,82 da 104,2 %.
El control permite examinar otros cortes.
El diagrama municipal de la página utiliza el mismo panel y una curva LOESS de ancho de banda
0,3 calculada con todos los municipios de cobertura completa, incluidos los ajustados
a 100 % por año. Los puntos muestran la media con tope; el detalle conserva la
media original. El mapa usa las mismas cuatro categorías y reserva el gris claro
para los faltantes o valores inválidos.

[`scripts/generate_sir_coverage_lisa.py`](../scripts/generate_sir_coverage_lisa.py)
une ese panel con [`moran_lisa_periods.csv`](../docs/data_processed/heterogeneidad_espacial/moran_lisa_periods.csv)
por código municipal y período, sin desplazar de nuevo la cobertura, y produce
[`sir_coverage_lisa_municipal_periods.csv`](../docs/data_processed/sir_cobertura_lisa/sir_coverage_lisa_municipal_periods.csv).
Con el corte fijo ilustrativo de 92,9 %, registra por separado si cada municipio
tiene SIR ≥ 1 y cobertura válida inferior al corte, si además es HH con p local
≤ 0,05 sin ajuste y si conserva HH tras Benjamini–Hochberg (q ≤ 0,05).
El valor q se calcula en el análisis LISA entre las 1.102 pruebas del período;
no es un valor p del cruce triple. LISA usa tasas sin ajuste de edad y SIR usa
estandarización indirecta por edad, aunque ambos proceden de las mismas notificaciones.
El mapa de la sección 6 distingue HH ajustados de los HH solo nominales.

[`scripts/generate_sir_lisa_followup.py`](../scripts/generate_sir_lisa_followup.py)
revisa 2022–2025 por año para grupos municipales fijados por el cruce del período.
Calcula SIR anual con tasas por edad del mismo año, cruza la cobertura de refuerzo
ya rezagada y resume demora de notificación y lugar de notificación de los conteos
semanales integrados. También calcula Moran global anual sobre tasas brutas con
la misma geometría y ocho vecinos, 9.999 permutaciones y semilla 2026.
Los resúmenes climáticos independientes se extraen de los Parquet semanales de
ERA5 y CHIRPS, reteniendo semanas con al menos 95 % de fracción espacial/temporal
válida; en la comparación se exige información de las tres variables en todas
las semanas salvo, como máximo, cuatro por año. El resultado se publica en
[`sir_lisa_followup_annual_municipal.csv`](../docs/data_processed/sir_cobertura_lisa/sir_lisa_followup_annual_municipal.csv),
[`sir_lisa_followup_group_year.csv`](../docs/data_processed/sir_cobertura_lisa/sir_lisa_followup_group_year.csv),
[`sir_lisa_followup_groups.csv`](../docs/data_processed/sir_cobertura_lisa/sir_lisa_followup_groups.csv)
y [`sir_lisa_followup_moran_annual.csv`](../docs/data_processed/sir_cobertura_lisa/sir_lisa_followup_moran_annual.csv).
La selección de grupos y las comparaciones anuales usan los mismos años; no son
validación externa ni una estimación causal. No hay medidas directas de contactos
o susceptibles en estos insumos.

```bash
.venv/bin/python scripts/diagnose_municipal_zero_inflation.py
.venv/bin/python scripts/generate_age_standardized_sir.py
.venv/bin/python scripts/generate_sir_coverage_panel.py
.venv/bin/python scripts/generate_sir_coverage_lisa.py
.venv/bin/python scripts/generate_sir_lisa_followup.py
```

Para regenerar el extracto climático local desde el repositorio de origen antes
del último comando, se requiere su directorio de datos procesados:

```bash
.venv/bin/python scripts/extract_climate_municipal_annual.py --source-root /ruta/data-processing/data/processed
```

## Mapiripana dentro de Barrancominas: población histórica corregida

Mapiripana (`94663`) es un centro poblado de Barrancominas y fue un área no
municipalizada; no se considera un municipio adicional del panel actual.
Para usar la geografía MGN 2025, sus registros históricos se integran en
Barrancominas (`94343`). La población por cada grupo de edad se suma **antes**
de filtrar los códigos de los municipios de la cartografía.

En `population_municipal_2007_2025.csv`, ambos territorios tienen registros
poblacionales separados hasta 2019. El total de 2008 se obtiene como
5.159 + 1.055 = **6.214 habitantes**. Desde 2020, el registro `94663` tiene cero
en todos los grupos de edad y el total de Barrancominas ya se conserva sin
ninguna adición positiva. La función `harmonize_age_population()` valida ese
comportamiento; si apareciera población positiva posterior a 2020 para ese
código, exige revisar la superposición antes de sumarla. No se convierte una
población faltante de una edad histórica en una suma parcial.

Se corrigieron los generadores del panel por edad/SIR y de las tasas brutas
espaciales, usando la misma normalización de códigos que densidad y cobertura.
Las notificaciones se homologan antes de agruparse y conservan sus totales.
Se regeneraron SIR y referencias por edad, comparación temporal con pesos fijos,
tasas del mapa, Moran/LISA, sensibilidad a 4/8/12 vecinos, cruce SIR/cobertura/LISA
y seguimiento anual. La densidad ya tenía el denominador correcto y se usó
como comprobación independiente de coherencia para cada municipio y año.
Los insumos originales de población, vacunación y casos permanecieron intactos.

La cadena completa de regeneración es:

```bash
.venv/bin/python scripts/generate_age_standardized_sir.py
.venv/bin/python scripts/analyze_comparable_incidence.py
.venv/bin/python scripts/generate_spatial_series.py
.venv/bin/python scripts/generate_moran_lisa.py
.venv/bin/python scripts/generate_sir_coverage_panel.py
.venv/bin/python scripts/generate_sir_coverage_lisa.py
.venv/bin/python scripts/generate_sir_lisa_followup.py
.venv/bin/python scripts/analyze_spatial_seasonal_sensitivity.py
```

Las reglas quedan registradas en
[`age_standardized_sir_municipal_periods.metadata.json`](../docs/data_processed/anomalias_cobertura/age_standardized_sir_municipal_periods.metadata.json).
Los períodos, el número de municipios y las convenciones de vacunación se
conservan. Esta homologación fija la geografía de comparación; no reconstruye
las divisiones administrativas de cada año.

## Reglas compartidas de códigos y cobertura

[`municipal_coverage.py`](../scripts/municipal_coverage.py) centraliza la
homologación utilizada en densidad, el mapa comparativo de cobertura y los
cruces SIR/cobertura/LISA, incluido su seguimiento anual. Bogotá `11` o `00011`
se convierte en `11001`; los demás alias están declarados en el módulo.
Cuando se unen códigos históricos, se suman dosis y metas y se ponderan los
porcentajes publicados por las metas PAI originales, igual que en el mapa.
Los faltantes no se sustituyen por sumas parciales. El año de análisis ya
rezagado se conserva.

Los promedios de cobertura y las comparaciones con el umbral usan precisión de
**ocho decimales porcentuales**, igual al CSV. Se comparan unidades enteras de
10⁻⁸ puntos porcentuales (`floor(valor × 10⁸ + 0,5)` en Python y `Math.round` en
JavaScript). Así, `92.89999999999999` y `92.9` pertenecen al mismo lado del corte,
sin absorber diferencias que sean distinguibles a esa precisión.

La regeneración debe seguir el orden panel → cruce → seguimiento:

```bash
.venv/bin/python scripts/generate_sir_coverage_panel.py
.venv/bin/python scripts/generate_sir_coverage_lisa.py
.venv/bin/python scripts/generate_sir_lisa_followup.py
```

El escenario de refuerzo 2022–2025 incluye los 1.102 municipios tras aplicar
el tope anual: 267 tienen SIR ≥ 1 y cobertura <92,9 %, de los que 63 son HH
nominales y 204 no lo son. Los 474 municipios con algún porcentaje original
>100 % se incluyen; no quedan excluidos por faltantes en este escenario.

## Casos e incidencia frente a densidad poblacional

[`generate_population_density.py`](../scripts/generate_population_density.py)
produce el panel y sus metadatos en `docs/data_processed/varicela_totales_por_anio/`.
El [README del conjunto](../docs/data_processed/varicela_totales_por_anio/README.md)
reúne las descargas, fuentes, esquema, diccionario y reglas de cálculo.
Extrae directamente `mpio_narea`, en km², del GeoJSON original comprimido en
`data/MGN_ADM_MPIO_GRAFICO.geojson.xz`; no calcula áreas desde las coordenadas
ni usa `shape_Area`. La estructura del atributo está descrita en el
[manual del MGN del DANE](https://geoportal.dane.gov.co/descargas/mgn_2023/MGN2023_ManualDeUso.pdf).
Para cada entidad y año calcula:

- Densidad: población total de ese año / área en km².
- Incidencia notificada: 100.000 × casos de ese año / población total de ese año.

La población procede de `population_municipal_2007_2025.csv` y los casos del
Parquet por fecha de notificación. Se usan los 1.122 códigos de la geografía MGN
2025, incluyendo áreas no municipalizadas y San Andrés. Los códigos históricos
se homologan y sus poblaciones se suman antes de calcular las razones. El área
es fija en todos los años; no se reconstruyen límites históricos. Una entidad
sin fila de notificaciones se considera cero solo si existe información nacional
en ese año; el CSV retiene si había registro. Una población o área ausente o no
positiva impide representar la entidad. Los casos anuales agregados coinciden
con los totales publicados en la sección anual.

Las dos dispersiones aparecen antes de las conclusiones anuales. Comparten
selector, barra de año y animación 0,5×, 1× y 2×, actualizando solo los datos de
las vistas existentes. La animación recorre 2008–2025; 2007 se puede seleccionar
manualmente como diagnóstico. Se pausa al cambiar manualmente el año y al
ocultar la pestaña. El eje horizontal es logarítmico y el vertical usa raíz
cuadrada para conservar ceros y distinguir magnitudes. Los dominios de ambos
ejes permanecen fijos entre años, calculados sobre el panel completo; los valores mostrados
siguen siendo densidades, casos e incidencias originales. No hay agregación o
muestreo de puntos: cada entidad válida aparece una vez por año. La relación
es descriptiva, con población compartida entre los cálculos de densidad e
incidencia, y no estima un efecto causal ni hacinamiento.

```bash
.venv/bin/python scripts/generate_population_density.py
```

### Diagnóstico territorial de registros y denominadores

En «Datos y método», la subsección «Entidades representadas, registros de
notificación y denominadores» resume 2008–2025 a partir del panel municipal
`population_density_2007_2025.csv`, ya cargado para las dispersiones. Usa todas
las entidades antes de excluir denominadores: `notification_record_present`
identifica si hubo una fila de notificación en la fuente integrada; su ausencia
identifica el cero asignado para completar un año nacional observado. No se
infiere presencia de registro a partir del número de casos, ni disponibilidad
de vigilancia a partir de la presencia de un punto en el mapa.

La tabla incluye entidades del panel, registros presentes, ceros asignados,
población ausente/no positiva y área ausente/no positiva. Registros presentes
y ceros asignados suman el universo anual. Las dos columnas de denominadores
son diagnósticos superpuestos, no categorías adicionales de esa partición.
Una entidad puede tener registro y carecer de denominador. Se preservan las
mismas homologaciones territoriales del panel y la geografía fija MGN 2025.
Los conteos con registro coinciden con `reporting_entities` de la serie anual.

Este diagnóstico describe la disponibilidad de datos; no acredita completitud,
representatividad o suficiencia de la vigilancia. La falta de notificación
negativa impide identificar con certeza los ceros verdaderos. La tabla no
reintroduce la conclusión de distribución generalizada ni el bloque de
profundización estadística de densidad retirados del tablero.

### Resúmenes auxiliares de densidad conservados fuera del tablero

[`analyze_population_density.py`](../scripts/analyze_population_density.py)
produce [`population_density_summary_2008_2025.csv`](../docs/data_processed/varicela_totales_por_anio/population_density_summary_2008_2025.csv)
y sus [metadatos](../docs/data_processed/varicela_totales_por_anio/population_density_summary_2008_2025.metadata.json).
Se conservan como análisis auxiliar reproducible; el 2 de noviembre de 2026 se
retiró el bloque «Respaldo numérico y comparación entre grupos» del tablero para
limitar la profundización de una variable con aporte descriptivo adicional limitado.
La página mantiene las dos gráficas animadas y sus conclusiones para 2008–2025,
con la advertencia sobre falacia ecológica. Ya no carga el CSV de resúmenes ni
presenta sus tablas. Los resúmenes auxiliares contienen 810 filas con los mismos
puntos válidos y ceros de las dispersiones y distinguen la mediana municipal de
la incidencia agrupada.

Los grupos predefinidos son departamento (norte a sur), población total
(<10.000, 10.000–<50.000, 50.000–<100.000, ≥100.000), proporción de menores de 15
(<20 %, 20–<30 %, ≥30 %) y densidad (<10, 10–<100, 100–<1.000, ≥1.000 hab/km²).
La proporción de menores de 15 suma los grupos <1, 1–4 y 5–14 de la población
anual, tras la misma homologación de códigos. Si falta alguna edad, la entidad
queda fuera del estrato etario, pero permanece en las otras comparaciones;
la tabla documenta cuántas tienen composición etaria disponible.

La mediana da el mismo peso a cada entidad y la tasa agrupada se calcula como
`100000 × suma(casos) / suma(población)` del grupo. Q1–Q3 es dispersión municipal,
no un intervalo de confianza. Spearman no se calcula con menos de cinco entidades
ni si falta variación; el mínimo de cinco es operativo y no garantiza precisión.
La estratificación no estandariza por edad ni estima efectos ajustados. No se
publican valores p ni se tratan años o territorios como réplicas independientes.
El año 2007 sigue disponible en las gráficas como diagnóstico, pero no entra
en estos resúmenes. Los CSV incluyen conteos, denominadores, disponibilidad del
registro de notificación y motivos de correlación no estimable.

```bash
.venv/bin/python scripts/analyze_population_density.py
```

## Comparación municipal anual de coberturas

[`generate_vaccine_coverage_comparison.py`](../scripts/generate_vaccine_coverage_comparison.py)
genera [`vaccine_coverage_comparison.csv`](../docs/data_processed/cobertura_vacunacion/vaccine_coverage_comparison.csv)
y sus [metadatos](../docs/data_processed/cobertura_vacunacion/vaccine_coverage_comparison.metadata.json).
Conserva el año de análisis de la fuente, **2016–2025**, que ya corresponde al año
de la hoja PAI más uno. No elimina ni duplica ese desplazamiento metodológico.
La población utilizada es la del mismo año de análisis: primera dosis dividida
entre población de exactamente 1 año, y refuerzo dividido entre población de
exactamente 5 años,
ambos multiplicados por 100. El refuerzo se ofrece desde 2019; ese año no tiene
dosis en la fuente rezagada y permanece sin dato. Las primeras dosis de 2016
proceden de la hoja PAI 2015, cuya meta administrativa era media cohorte; la
nueva medida usa la población de 1 año de 2016.

El porcentaje administrativo se conserva tal como fue publicado, aunque difiera
del cociente dosis/meta por redondeo. Para adaptar códigos históricos a los 1.122
polígonos DANE, el script suma dosis y poblaciones homologadas; si se combinan
registros PAI, pondera sus porcentajes originales por sus metas PAI. La tabla
indica esas combinaciones. Los dos registros sin DIVIPOLA se documentan en los
metadatos y no se asignan a un polígono.

El mapa de la sección independiente «Cobertura administrativa y dosis sobre
población de referencia», anterior a «Anomalías (O/E) y cobertura», permite elegir año, dosis y
medida; conserva los valores
superiores a 100 %, con escala fija 0–200 % e intensidad máxima desde 200 %.
La animación recorre los años en orden ascendente y vuelve al inicio, con pausa,
barra de año y velocidades 0,5×, 1× y 2×. El refuerzo recorre 2019–2025.
Cambiar año, dosis o medida pausa la reproducción; ocultar la pestaña también.
Cada paso actualiza los colores sobre la misma cartografía y conserva el zoom.
Los detalles muestran el porcentaje completo. Un numerador cero válido produce
0 %; dosis ausentes o población ausente/nula producen un dato faltante gris.
La primera dosis usa la población DANE de 1 año; el refuerzo usa únicamente
la población DANE de 5 años. La razón anual de dosis sobre esa edad no identifica
por sí sola a las personas que completaron el esquema.
No requiere el área municipal. El script y la tabla son independientes del cruce
SIR/cobertura existente.

Las edades simples se extraen directamente de los dos Excel DANE originales
en `../data-processing/data/raw/population`, mediante
[`extract_vaccine_age_population.py`](../scripts/extract_vaccine_age_population.py).
Se seleccionan únicamente el área `Total` y las columnas de edad `Total` de ambos
sexos. Se conserva cada edad (1, 4, 5 y 6) sin interpolar a partir de grupos amplios.
La suma 4+5+6 permanece como columna auxiliar histórica y ya no se usa para
calcular cobertura de refuerzo; se toma directamente `poblacion_5_anios`. El extracto
[`population_vaccine_ages_municipal_2016_2025.csv`](population_vaccine_ages_municipal_2016_2025.csv)
y sus [metadatos](population_vaccine_ages_municipal_2016_2025.metadata.json) registran
el resultado y los SHA-256 de ambos libros. Si falta la población de 5 años,
la razón de refuerzo queda ausente; no se sustituye por la de otras edades. El CSV de población por grupos amplios permanece intacto.

```bash
.venv/bin/python scripts/extract_vaccine_age_population.py
.venv/bin/python scripts/generate_vaccine_coverage_comparison.py
```

### Cobertura Sobrevivientes (solo primera dosis)

Se incorpora la [copia local de nacimientos y mortalidad infantil DANE](births_mortality_dane/integration/README.md), con Parquet y reportes originales. La medida **Cobertura Sobrevivientes** es `100 × primeras dosis / sobrevivientes_edad_1`. Se une por municipio homologado y año de análisis: la columna ya resta defunciones de menores de un año a nacimientos del año anterior. No se aplica otro rezago. Denominadores ausentes, no positivos o inválidos dejan la estimación sin dato. El CSV de comparación y las series municipales incluyen esta medida; para refuerzo queda no aplicable. En el agregado se dividen las sumas del mismo subconjunto con datos válidos, conservando el conteo de entidades.

### Series municipales de cobertura e incidencia

[`generate_coverage_incidence_series.py`](../scripts/generate_coverage_incidence_series.py)
genera el [catálogo y método](../docs/data_processed/cobertura_vacunacion/coverage_incidence/manifest.json)
y un JSON por cada una de las 1.122 entidades de la cartografía, para 2008–2025.
La nueva gráfica de líneas de la sección 9 permite buscar municipio y elegir
una sola entidad o «Todos los municipios», con el mismo estilo de búsqueda de los demás filtros. Los
grupos de edad de incidencia, dosis y medidas de cobertura se eligen mediante
casillas en tres filas independientes y admiten selección múltiple. Cada serie se carga
solo al seleccionarla y se conserva en una caché de hasta 12 entidades; cambiar
edad, dosis o medida actualiza los datos de la misma gráfica.

La incidencia anual es `100000 × notificaciones / población del mismo grupo y año`.
Se ofrecen todas las edades, <1, 1–4, 5–14, 15–49 y ≥50 años. El total incluye
notificaciones sin edad, que no se asignan a los grupos conocidos. Se homologan
los códigos y se suma la población histórica de Mapiripana a Barrancominas antes
del cruce. No se restringe a los 1.102 municipios completos del panel SIR:
una población ausente o no positiva deja la incidencia sin dato. Un municipio-año
sin filas de notificaciones recibe cero por la convención del panel, con una
bandera visible en el detalle; esto no demuestra ausencia de enfermedad.

La cobertura reproduce exactamente `vaccine_coverage_comparison.csv`, con el
desplazamiento de año ya aplicado y los denominadores de 1 y 5 años. Elegir edad
modifica solo la incidencia. Cada edad añade una línea de incidencia; cada par
dosis/medida añade una línea de cobertura, que no se duplica por cada edad.
Una leyenda identifica cada serie con color y las medidas administrativas usan
líneas discontinuas. Sin edades se oculta incidencia; sin dosis o sin medidas
se oculta cobertura. Se admite desmarcar todo sin forzar una selección.
El eje y la incidencia conservan siempre 2008–2025, independientemente de las
dosis seleccionadas. La cobertura de primera dosis solo tiene datos desde 2016
y el refuerzo se ofrece desde 2019, incluyendo su faltante de ese año; los años
sin cobertura permanecen ausentes, no se convierten en cero. 2007 sigue excluido
del período analítico por la discrepancia de notificaciones documentada. Los valores ausentes interrumpen las
líneas, y los porcentajes >100 se conservan. Los ejes independientes identifican
porcentaje e incidencia por 100.000; su superposición no demuestra igualdad,
asociación causal, seguimiento de cohortes ni protección poblacional.

La selección predeterminada «Todos los municipios» carga `coverage_incidence/all.json`, agregado de las
1.122 entidades de la cartografía (incluidas áreas no municipalizadas e islas).
Para cada edad y año, suma notificaciones y población del mismo subconjunto
con denominador válido, sin promediar tasas municipales. Dosis/población usa
la suma de dosis y población de referencia de las entidades con ambas medidas
disponibles. El porcentaje administrativo agrega los porcentajes publicados,
ponderados por sus metas PAI positivas y válidas, conservando valores >100 %.
No se usa la media simple ni se sustituyen faltantes por cero. La tabla y los
tooltips muestran el número de entidades incluidas por serie/año y los ceros
de incidencia asignados por falta de registro. Cada medida puede incluir un
universo distinto; no se presenta como cobertura nacional completa. El agregado
es una opción adicional del catálogo, sin modificar las 1.122 series individuales.
La incidencia se representa en el eje izquierdo y la cobertura en el derecho,
tanto en la vista normal como al ampliar.
Los puntos muestran tooltips en ambas vistas: la cobertura incluye dosis
administradas, edad y población DANE de referencia (1 o 5 años), meta PAI y
número de entidades; la incidencia muestra grupo de edad, notificaciones y su
población correspondiente. En el agregado, los detalles de cobertura suman
exactamente las entidades de la medida seleccionada. Si falta algún componente,
su suma se mantiene ausente en vez de mostrar un total parcial. Los porcentajes
administrativos siguen siendo los publicados y ponderados por metas; el número
de dosis mostrado no redefine esos porcentajes.

```bash
.venv/bin/python scripts/generate_vaccine_coverage_comparison.py
.venv/bin/python scripts/generate_coverage_incidence_series.py
```

## Alcance del subconjunto con cobertura válida y preparación del modelo

La preselección de municipios se reproduce con
[`analyze_municipal_priority_candidates.py`](../scripts/analyze_municipal_priority_candidates.py).
La lista une dos criterios independientes, sin duplicados:

- **Municipal:** tasa municipal total ajustada por edad **>0,95 × su propia basal**
  de 2008–2014 en 2024 y en 2025. Usa `adjusted_pre_weights` y `baseline_adjusted`
  de `comparable_incidence_annual.csv`, con los mismos pesos fijos de 2008–2014.
  Este criterio no exige superar límites en los cinco grupos por separado.
- **Infantil:** tasa específica **>0,8 × su propia basal en cada grupo <1, 1–4 y
  5–14 años**, en los dos años. La basal agrupa casos y poblaciones anuales de
  2008–2014 del mismo municipio y grupo.

Ambos requieren alguna cobertura administrativa o calculada **<80 % en cada año**.
Se aplica AND entre 2024 y 2025 dentro de cada criterio y luego OR entre los dos
criterios completos; no se mezcla municipal solo en un año con infantil solo en
el otro. Los límites son estrictos. Se conservan las reglas del año de análisis
ya desplazado y los denominadores de población de 1 año y de 5 años.

Los datos actuales dan **48 municipios por el criterio municipal**, **7 por el
infantil**, **6 compartidos** y **49 únicos en la lista completa**. Quibdó entra
solo por el infantil. La tabla de la sección 8 identifica uno o ambos criterios,
muestra tasas municipales ajustadas y tasas infantiles específicas, basales y
anuales, ambas coberturas por dosis y las notificaciones. Mantiene altura máxima
de 27rem, desplazamiento en ambos ejes y encabezados fijos; es independiente de
los filtros de la gráfica. Primero aparecen los que cumplen el criterio infantil
(incluidos los que cumplen ambos), y después los que cumplen solo el municipal.
En cada grupo se ordena por el menor `100 × incidencia / basal` calculable entre
las comparaciones de 2024–2025 del criterio de orden: seis infantiles o dos
municipales. La tabla y el CSV muestran ese porcentaje, el grupo y la comparación
de origen. Basales cero no producen porcentajes; se omiten del mínimo y, si no
hay ninguno calculable, la fila va al final de su grupo. Los empates se resuelven
por departamento y nombre. Este orden es descriptivo y no cambia la selección.

El [informe](../REVISION_MUNICIPIOS_PRIORITARIOS_2026_11_02.md), la
[lista completa](../docs/data_processed/cobertura_vacunacion/municipal_priority_union_2024_2025.csv),
el [detalle anual](../docs/data_processed/cobertura_vacunacion/municipal_priority_age_annual_2024_2025.csv)
y los [metadatos](../docs/data_processed/cobertura_vacunacion/municipal_priority_age_2024_2025.metadata.json)
registran reglas y resultados. Los faltantes no se convierten en cero; coberturas
administrativas fuera de 0–100 % no se consideran bajas. Basal cero exige tasa
positiva, sin forzar razones infinitas. Es una selección exploratoria sin
intervalos municipales ni inferencia causal y no elimina automáticamente
desenlaces del modelo por pocos casos.

[`analyze_coverage_selection.py`](../scripts/analyze_coverage_selection.py)
produce [`coverage_selection_summary.csv`](../docs/data_processed/sir_cobertura_lisa/coverage_selection_summary.csv),
[`coverage_model_covariates_annual.csv`](../docs/data_processed/sir_cobertura_lisa/coverage_model_covariates_annual.csv)
y [metadatos y política](../docs/data_processed/sir_cobertura_lisa/coverage_selection.metadata.json).
El resumen separa municipios incluidos sin ajuste, incluidos con algún año limitado
a 100 % y excluidos por faltantes o valores inválidos. Sus participaciones usan
el mismo panel, personas-año y notificaciones. En refuerzo 2022–2025 se incluyen
los 1.102 municipios: 628 sin ajuste y 474 con ajuste anual, que representan
el 16,2 % de las personas-año y el 15,3 % de las notificaciones.

Las covariables conservan los 19.836 municipios-año. La columna registrada
retiene el porcentaje original; la utilizable limita a 100 los porcentajes
finitos y no negativos. El estado `capped_at_100` identifica el ajuste.
Los faltantes, negativos y no finitos siguen sin dato; los estados de ausencia
estructural y el año de análisis rezagado se conservan.

## Sensibilidad de los grupos a los cortes administrativos

[`analyze_coverage_threshold_sensitivity.py`](../scripts/analyze_coverage_threshold_sensitivity.py)
publica los escenarios y sus contextos en `docs/data_processed/sir_cobertura_lisa/`.
Compara 80 %, 90 %, 92,9 % y 95 % sobre los mismos 1.102 municipios, usando
medias de porcentajes administrativos con tope anual de 100 %. No aplica estos
cortes a dosis/población de referencia ni recalcula las pruebas LISA.
En refuerzo 2022–2025 hay 41–310 candidatos y 5–68 HH nominales, con
Spearman continuo +0,190. El escenario de 92,9 % reproduce el seguimiento
principal. Los grupos cambian con el corte y no constituyen validación
independiente ni evidencia causal. Las especificaciones del ajuste y el orden
de regeneración están en la [ficha de SIR y cobertura](../docs/data_processed/anomalias_cobertura/README_sir_coverage.md).

## Comparabilidad temporal, precisión de Rₜ y sensibilidad espacial/estacional

Se agregaron productos independientes. Los SIR y las tasas espaciales fueron
regenerados el 2 de noviembre de 2026 tras corregir la población histórica de
Mapiripana dentro de Barrancominas. Los archivos diarios de Rₜ, las geometrías
y las fases de referencia se conservaron.

### Tasas con pesos de edad comunes

[`analyze_comparable_incidence.py`](../scripts/analyze_comparable_incidence.py)
usa `read_panel()` del generador SIR: los mismos 1.102 municipios y cinco grupos
etarios, con códigos normalizados y poblaciones históricas agrupadas antes del filtro
municipal, incluida la antigua área no municipalizada de Mapiripana en Barrancominas. Suma casos y
poblaciones por edad de cada período y calcula la tasa directamente estandarizada
`100000 × suma(peso_edad × casos_edad / personas_año_edad)`. Los pesos fijos son
las proporciones nacionales del panel en 2008–2014. La sensibilidad aplica,
también de manera fija en todos los períodos, las proporciones de 2025.

Publica [`comparable_incidence_periods.csv`](../docs/data_processed/anomalias_cobertura/comparable_incidence_periods.csv),
[`comparable_incidence_annual.csv`](../docs/data_processed/anomalias_cobertura/comparable_incidence_annual.csv)
y [metadatos](../docs/data_processed/anomalias_cobertura/comparable_incidence.metadata.json).
Las filas `all` agregan primero por edad las poblaciones y casos del panel;
no promedian las tasas ajustadas municipales ni representan las 1.122 entidades.
Cada municipio conserva su tasa ajustada basal 2008–2014 para diferencias y
razones; una basal cero deja la razón ausente y conserva la diferencia.

Las notificaciones sin edad se excluyen del ajuste y se identifican mediante
conteo y porcentaje, mientras la incidencia bruta incluye todas las edades.
El ajuste elimina el efecto de cambiar los pesos etarios, no errores o revisiones
en proyecciones, límites históricos o notificación. Las tasas ajustadas son
índices descriptivos sin intervalos de confianza publicados, no efectos causales.
Método: [estandarización directa, CDC/NCHS](https://www.cdc.gov/nchs/hus/sources-definitions/age-adjustment.htm).
La tabla se ubica en «Anomalías (O/E) y cobertura» y permite buscar municipio o
código, además del agregado del panel común.

**Regla de interpretación:** la subsección «Cuándo interpretar una diferencia
municipal» distingue comparabilidad de precisión. Las diferencias y razones
publicadas son descriptivas y no se utilizan, solo por su magnitud, para ordenar
o seleccionar municipios como cambios concluyentes. Esa selección requiere
revisar casos por edad, personas-año, edad desconocida y vigilancia, definir
previamente una magnitud relevante y evaluar incertidumbre del contraste,
estabilidad y comparaciones múltiples. No se fija un corte universal de casos
ni se eliminan municipios automáticamente por pocos casos. La estimación de
incertidumbre y los criterios de selección se trasladan a la etapa del modelo
conjunto; si se requiere selección antes, esa evaluación debe completarse antes.
Un contraste inconcluso no demuestra ausencia de cambio. No se añadieron
intervalos ni se modificaron las tasas, razones, diferencias o universos.

### Precisión diaria y tramos de Rₜ

[`analyze_rt_information.py`](../scripts/analyze_rt_information.py) lee los
archivos diarios completos de `rt_stratified`, no los promedios adaptativos de
`rt_visualization`. Procesa 1.156 selecciones nacionales y territoriales, para
notificación y síntomas, y conserva las curvas originales. Publica un JSON por
selección en [`rt_information/`](../docs/data_processed/numero_reproductivo/rt_information/),
[`all_periods.csv`](../docs/data_processed/numero_reproductivo/rt_information/all_periods.csv) y
[metadatos](../docs/data_processed/numero_reproductivo/rt_information/metadata.json).

Los criterios operativos combinan intervalo válido, anchura relativa
`(superior95-inferior95)/Rt` ≤0,5, ≤1 o ≤2, y aportes formales de la previa ≤10 %
a ambos parámetros de la posterior Gamma. Con posterior `(a+C,b+Lambda)`, son
`a/(a+C)` y `b/(b+Lambda)`. La segunda se reconstruye como `b*Rt/(a+C)` a partir
de la media publicada; hereda el redondeo de seis decimales de las series.
No se afirma que sean umbrales universales de suficiencia o calidad.

El resumen por período distingue días nacionales observados, días con estimación,
días que cumplen los criterios, dirección del intervalo respecto de 1 y tramo
consecutivo más largo. Los días se cuentan en el calendario original sin unir
huecos, y las ventanas solapadas no se consideran réplicas independientes.
El diagnóstico sigue los mismos filtros territoriales de la sección Rₜ, sin
reactivar filtros por edad. Las bandas siguen siendo condicionales a la previa,
ventana e intervalo serial; no se ha evaluado aquí su variación conjunta ni la
incertidumbre de fechas faltantes o vigilancia. Referencia del estimador:
[Cori et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC3816335/).

**Alcance adoptado en el tablero:** Rₜ es un resultado complementario, no un
criterio para excluir municipios del análisis de conteos o incidencia. Al filtrar
`all_periods.csv` por `dimension=municipality`, `method=notification`,
`period=2022-2025` y `width_limit=1`, hay 1.122 entidades: 1.001 tienen
`information_days=0` y solo siete tienen `information_pct_observed>=50`.
El denominador común es `observed_days=1463`, definido por el calendario
nacional del diagnóstico; no acredita notificación diaria en cada municipio.
La conclusión municipal se limita a tramos que cumplen el criterio y distingue
si el intervalo queda por encima, por debajo o incluye 1. El incumplimiento
no demuestra ausencia de transmisión ni vigilancia deficiente. Estos resultados
se explican junto a las gráficas y en el cierre ejecutivo, como balance fijo
independiente del territorio o límite seleccionado en la tabla interactiva.
Si Rₜ pasa a ser un resultado principal, queda pendiente comprobar estabilidad
ante cambios de previa, ventana e intervalo serial: variar únicamente el umbral
de anchura del diagnóstico no realiza esa sensibilidad.

### Vecindades y estabilidad de fase

[`analyze_spatial_seasonal_sensitivity.py`](../scripts/analyze_spatial_seasonal_sensitivity.py)
publica [`spatial_sensitivity.csv`](../docs/data_processed/heterogeneidad_espacial/spatial_sensitivity.csv),
[`spatial_sensitivity_local.csv`](../docs/data_processed/heterogeneidad_espacial/spatial_sensitivity_local.csv),
[`seasonal_sensitivity.csv`](../docs/data_processed/estacionalidad/seasonal_sensitivity.csv),
[`seasonal_sensitivity_departments.csv`](../docs/data_processed/estacionalidad/seasonal_sensitivity_departments.csv)
y [metadatos conjuntos](../docs/data_processed/heterogeneidad_espacial/spatial_seasonal_sensitivity.metadata.json).

La sensibilidad espacial mantiene el universo de 1.102 municipios y las tasas
brutas originales; compara 4, 8 y 12 vecinos con distancia de círculo máximo,
pesos estandarizados por fila, 9.999 permutaciones y semilla 2026. La fila de ocho
vecinos reutiliza exactamente los resultados publicados. Se conserva la prueba
local condicional bilateral y BH dentro de cada período/vecindad. El Jaccard HH
compara intersección/unión con ocho vecinos; dos conjuntos vacíos dejan el índice
sin valor, no una coincidencia perfecta. No se afirma control conjunto sobre
todas las vecindades, ni sensibilidad a contigüidad o tasas suavizadas.
En 2022–2025 aparecen 15 HH ajustados con 12 vecinos, frente a cero con 4 u 8;
las conclusiones del sitio se condicionaron explícitamente a la matriz original.
Esos 15 son HH del universo, no un nuevo cruce ya validado con cobertura/SIR.

La sensibilidad estacional repite los máximos con medias circulares de 3, 5 y
9 semanas, respetando semanas ausentes y el desempate de la fase original.
La distancia circular es `min(|semana_a-semana_b|,52-|semana_a-semana_b|)`.
Una curva plana deja la fase ausente. Se muestran desplazamientos, frecuencia de
cambios >4 semanas, Spearman lineal y magnitud de correlación circular-lineal
entre latitud y fase. Esta última usa seno y coseno de la semana, tiene rango
0–1 y carece de signo norte–sur. Se contrastó con la formulación de
[CircStat](https://raw.githubusercontent.com/circstat/circstat-matlab/master/circ_corrcl.m).
No son intervalos de confianza de los picos ni un análisis completo de bimodalidad.
Las tablas se presentan junto a los mapas de Moran y fase, respectivamente.

```bash
.venv/bin/python scripts/analyze_comparable_incidence.py
.venv/bin/python scripts/analyze_rt_information.py
.venv/bin/python scripts/analyze_spatial_seasonal_sensitivity.py
```

## Mapa de calor de latitud y semana

`scripts/generate_latitude_week_heatmap.py` produce `docs/data_processed/estacionalidad/latitude_week_heatmap.csv` para 2008–2014, 2016–2019 y 2022–2025. Agrupa las notificaciones semanales del Parquet por prefijo DIVIPOLA departamental y las divide entre la población anual departamental del CSV local. Si una semana tiene registros nacionales pero no filas de un departamento, asigna cero notificaciones a ese departamento; si no hay registros nacionales, omite ese año en la media de esa semana. Excluye las semanas 53.

Para cada periodo, departamento y semana calcula la media de las tasas de los años disponibles. La anomalía Z resta a esa tasa la media de las 52 tasas semanales del departamento y la divide entre su desviación estándar poblacional entre semanas. El CSV incluye ambas magnitudes y el número de años utilizados. La latitud procede del centroide de las geometrías MGN 2025 simplificadas, ponderado por área tras proyectarlas a EPSG:6933. El mapa muestra 31 departamentos continentales y Bogotá D.C.; excluye el archipiélago de San Andrés y Providencia para mantener el gradiente continental de Amazonas a La Guajira.

Desde la raíz, con `shapely`, `pyproj` y DuckDB CLI instalados:

```bash
python3 scripts/generate_latitude_week_heatmap.py
```

## Evolución de la incidencia ajustada según cobertura reciente

[`analyze_coverage_incidence_evolution.py`](../scripts/analyze_coverage_incidence_evolution.py)
compara los cambios dentro de cada municipio y los resume por grupos fijos de
cobertura de 2022–2025. No usa el SIR para medir cambios temporales ni agrupa
municipios distintos en cada etapa. Contrasta 2022–2025 con 2008–2014, 2015–2019
y 2020–2021, para ambas dosis, cuatro cortes y dos referencias de edad.
El contraste principal de refuerzo frente a 2015–2019 presenta razones medianas
municipales de 0,322 bajo 92,9 % y 0,321 sobre el corte. La clasificación es
retrospectiva y no estima efectos causales ni equivalencia entre grupos.

Las [especificaciones de los datos](../docs/data_processed/anomalias_cobertura/README_coverage_incidence_evolution.md)
describen los archivos, los denominadores efectivos, las tasas iniciales cero
y las diferencias entre medianas de razones y razones de medianas. Los
resultados sustituyen la antigua tabla independiente de comparación temporal
en las conclusiones de la sección 10; las tasas de entrada se conservan para
los demás análisis.

```bash
.venv/bin/python scripts/analyze_coverage_incidence_evolution.py
```
