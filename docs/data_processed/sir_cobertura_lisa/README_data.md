# Cruce municipal de SIR, cobertura y agrupamiento espacial: especificaciones de los datos

## Descripción y archivo

[`sir_coverage_lisa_municipal_periods.csv`](sir_coverage_lisa_municipal_periods.csv)
reúne el SIR municipal ajustado por edad, la cobertura administrativa con un año
de rezago y los clústeres LISA del mismo período. Alimenta la tabla y el mapa
del triple cruce de la sección «Cruce de SIR, cobertura y agrupamiento espacial».

Contiene **3.306 filas: 1.102 municipios × tres períodos** (2015–2019, 2020–2021
y 2022–2025). Cada fila representa un municipio y un período; la clave
`period` + `code` es única. Primera dosis y refuerzo tienen columnas separadas.

El CSV usa UTF-8, coma como separador, punto decimal y campos vacíos para datos
ausentes. Los campos flotantes se exportan con ocho decimales; los indicadores
lógicos se escriben como `0` o `1`. Los códigos se leen como texto para conservar
los ceros iniciales.

## Fuentes y universo

| Insumo | Información incorporada |
| --- | --- |
| [Cruce municipal de SIR y cobertura](../anomalias_cobertura/README_sir_coverage.md) | `age_standardized_sir_coverage_periods.csv`: notificaciones con edad conocida, casos esperados, SIR y cobertura por dosis y período. |
| [Casos observados, esperados y SIR municipal](../anomalias_cobertura/README_sir.md) | Fuentes Sivigila y población DANE, estandarización indirecta por edad y universo municipal del SIR. |
| [Moran global y clústeres LISA](../heterogeneidad_espacial/moran_lisa/README_data.md) | `moran_lisa_periods.csv`: tasas municipales, valores p y q y cuadrantes locales nominales y ajustados. |
| [Cartografía municipal](../cartografia/municipal_boundaries_dane.geojson) | Límites DANE MGN 2025 utilizados para representar los municipios en el mapa. |

El generador une los insumos por `period` y `code`, exige una correspondencia
uno a uno y verifica que todos los municipios del panel SIR tengan resultado
LISA. Conserva los 1.102 municipios en cada período, incluidos aquellos sin
cobertura utilizable para alguna dosis. Las áreas no municipalizadas quedan fuera
del universo; su ausencia de color no indica cero notificaciones.

## Preparación y reglas del cruce

El SIR es `observed_known_age / expected_period`. Los casos esperados usan las
tasas por edad del conjunto de municipios en el mismo período; las notificaciones
sin edad conocida no intervienen en ese cociente. El LISA se calcula sobre las
tasas municipales de notificación de todas las edades, con ocho vecinos más
cercanos y pesos estandarizados por filas. Son medidas diferentes que comparten
la fuente de notificaciones.

La cobertura conserva el año de análisis de su fuente, que ya incorpora un año
de rezago respecto de la hoja PAI original. No se aplica otro desplazamiento.
Para 2015–2019 se requieren los cuatro años de cobertura 2016–2019, aunque el
SIR utiliza los cinco años del período. Para 2020–2021 y 2022–2025 se requieren
dos y cuatro años, respectivamente. El refuerzo no se clasifica en 2015–2019
por falta de cobertura completa.

Cada porcentaje anual finito y no negativo se limita a **100 % antes de
promediar**. Se conservan la media original y el número de años ajustados para
auditoría. Los faltantes, negativos y no finitos no se convierten en cero; se
exige cobertura utilizable en todos los años requeridos para clasificar cada dosis.

Las reglas se aplican por separado a primera dosis y refuerzo:

- **Elegible:** años utilizables iguales a `coverage_years_expected` y media
  utilizable entre 0 % y 100 %.
- **Candidato:** elegible, SIR ≥ 1 y cobertura media utilizable < **92,9 %**.
- **Triple cruce nominal:** candidato y `cluster_nominal == "HH"`.
- **Triple cruce ajustado:** candidato y `cluster_fdr == "HH"`.

El corte de 92,9 % es la referencia descriptiva del
[escenario R₀ con edades individuales](../varicela_grupo_edad/README_r0_individual_age.md),
no una meta calibrada para Colombia. Las comparaciones de cobertura usan la
precisión de ocho decimales del CSV; una cobertura igual al corte no es baja.
HH nominal exige p local bilateral ≤ 0,05; HH ajustado exige q ≤ 0,05 tras
Benjamini–Hochberg sobre las 1.102 pruebas locales del período. La
[metodología LISA](../heterogeneidad_espacial/moran_lisa/README.md) documenta las
9.999 permutaciones y la semilla 2026.

## Diccionario del CSV

| Campo | Tipo lógico | Descripción |
| --- | --- | --- |
| `period` | Categoría | `2015-2019`, `2020-2021` o `2022-2025`. |
| `code` | Texto | Código DIVIPOLA homologado de cinco caracteres. |
| `observed_known_age` | Conteo | Notificaciones con edad conocida; numerador del SIR. |
| `expected_period` | Número | Notificaciones esperadas con tasas por edad del mismo período. |
| `sir_period` | Número | Razón entre observadas con edad conocida y esperadas; adimensional. |
| `rate_per_100k` | Número | Tasa municipal del período por 100.000 habitantes, utilizada en LISA. |
| `coverage_years_expected` | Entero | Años de cobertura requeridos: 4, 2 y 4, respectivamente. |
| `coverage_first_dose_mean` | Número o ausente | Media de los porcentajes originales disponibles de primera dosis, sin tope. |
| `coverage_first_dose_valid_mean` | Número o ausente | Media de primera dosis utilizable tras el tope anual de 100 %. |
| `coverage_first_dose_valid_years` | Entero | Años de primera dosis con porcentaje finito y no negativo, incluidos los ajustados. |
| `coverage_first_dose_above_100_years` | Entero | Años de primera dosis cuyo porcentaje original supera 100 %. |
| `coverage_booster_mean` | Número o ausente | Media de los porcentajes originales disponibles de refuerzo, sin tope. |
| `coverage_booster_valid_mean` | Número o ausente | Media de refuerzo utilizable tras el tope anual de 100 %. |
| `coverage_booster_valid_years` | Entero | Años de refuerzo con porcentaje finito y no negativo, incluidos los ajustados. |
| `coverage_booster_above_100_years` | Entero | Años de refuerzo cuyo porcentaje original supera 100 %. |
| `p_two_sided` | Número | Valor p LISA bilateral por permutación condicional. |
| `q_bh` | Número | Valor p local ajustado por Benjamini–Hochberg dentro del período. |
| `cluster_nominal` | Categoría | HH, LL, HL o LH si p ≤ 0,05; `NS` en otro caso. |
| `cluster_fdr` | Categoría | Cuadrante si q ≤ 0,05; `NS` en otro caso. |
| `eligible_first_dose` | Indicador | 1 si cumple los requisitos de cobertura de primera dosis; 0 en otro caso. |
| `candidate_first_dose` | Indicador | 1 si es elegible, tiene SIR ≥ 1 y primera dosis < 92,9 %. |
| `triple_nominal_first_dose` | Indicador | 1 si es candidato de primera dosis y HH nominal. |
| `triple_fdr_first_dose` | Indicador | 1 si es candidato de primera dosis y HH ajustado. |
| `eligible_booster` | Indicador | 1 si cumple los requisitos de cobertura de refuerzo; 0 en otro caso. |
| `candidate_booster` | Indicador | 1 si es elegible, tiene SIR ≥ 1 y refuerzo < 92,9 %. |
| `triple_nominal_booster` | Indicador | 1 si es candidato de refuerzo y HH nominal. |
| `triple_fdr_booster` | Indicador | 1 si es candidato de refuerzo y HH ajustado. |

Las coberturas se expresan como porcentajes: 92,9 representa 92,9 %, no 0,929.
Una media utilizable puede existir con años incompletos sin que el municipio sea
elegible. Un indicador de cruce igual a cero solo se interpreta junto con su
indicador de elegibilidad.

## Relación con la tabla y el mapa

La tabla cuenta los indicadores de elegibilidad, candidatura y triple cruce por
período y dosis. Incluye primera dosis en los tres períodos y refuerzo en los
dos últimos. Los controles del mapa seleccionan período y dosis.

El mapa asigna, en este orden, las categorías: sin cobertura válida, triple cruce
HH ajustado, triple cruce solo HH nominal, candidato sin HH y otra combinación
válida. El triple cruce ajustado también pertenece al nominal: las columnas de
la tabla son acumulativas, mientras que los colores del mapa son excluyentes.
El detalle municipal muestra las medias original y ajustada, los años con tope,
el SIR y los resultados LISA.

## Generación y descarga

[`scripts/generate_sir_coverage_lisa.py`](../../../scripts/generate_sir_coverage_lisa.py)
genera el CSV; [`docs/sir_coverage_lisa.js`](../../sir_coverage_lisa.js) representa
la tabla y el mapa. Desde la raíz del repositorio, con los insumos disponibles:

```bash
.venv/bin/python scripts/generate_sir_coverage_lisa.py
```

- [Descargar el cruce municipal SIR–cobertura–LISA](sir_coverage_lisa_municipal_periods.csv).

## Interpretación y límites

El cruce es descriptivo. La significación corresponde al LISA, no a una prueba
conjunta de las tres condiciones. El SIR y LISA comparten notificaciones y no
constituyen evidencia independiente; SIR ≥ 1 no establece por sí solo un exceso
estadísticamente concluyente. La cobertura infantil administrativa no mide la
inmunidad de toda la población ni permite atribuir el exceso a la vacunación.
El tope de 100 % no corrige el origen de porcentajes administrativos superiores
a ese valor. La selección por cobertura, las dosis y las referencias del SIR
cambian entre períodos: sus recuentos no son directamente equivalentes.
