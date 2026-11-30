# Comprobación temporal retrospectiva: metodología para la estimación

## Objetivo y alcance

Se examina si incorporar una variable climática mejora la estimación de las
notificaciones semanales frente a un modelo que ya recoge el patrón estacional
y una tendencia lineal. Cada territorio y variable se evalúan por separado.
La tabla utiliza su propio selector de territorio y fechas fijas: selección del
rezago mediante evaluaciones en 2015–2019, ajuste final con 2008–2019 y evaluación
con 2022–2025. Los años 2020–2021 no intervienen en el ajuste ni en los errores
de evaluación.

La implementación está en
[`analyze_climate_robustness.py`](../../../scripts/analyze_climate_robustness.py),
principalmente en `temporal_validation`, `fit_seasonal_reference`, `lag_pairs`,
`fit_benchmark`, `score_benchmark` y `block_gain_interval`.

## Datos y variables

El punto de partida es [`climate_weekly_regions.csv`](climate_weekly_regions.csv),
con una fila por territorio y fecha de inicio de semana. Se usan Colombia,
departamentos y pisos térmicos. La temperatura se evalúa solo en departamentos
y pisos térmicos. Las variables climáticas son precipitación CHIRPS,
precipitación ERA5, humedad específica ERA5, humedad relativa ERA5 y temperatura
media ERA5.

La [metodología de las anomalías](README.md) documenta las fuentes, la agregación
por población, la clasificación térmica y el tratamiento de datos ausentes.
Se excluyen las semanas epidemiológicas 53; las semanas sin observación nacional
de notificaciones conservan la tasa sin dato. Se rechazan filas duplicadas de un
mismo territorio y semana. No se rellenan huecos para emparejar fechas.

La tasa de notificaciones por 100.000 habitantes, $r_t$, se transforma como
$L_t=\ln(1+r_t)$. Para cada territorio y variable se calcula un promedio histórico
por número de semana epidemiológica y se resta al valor observado:

$$
y_t=L_t-\mu_{L,s(t)},\qquad
x_{t-k}=C_{t-k}-\mu_{C,s(t-k)}.
$$

Aquí $C$ es la variable climática, $s(t)$ identifica la semana epidemiológica y
$k$ es el rezago en semanas. Cada referencia se calcula con los años de ajuste
correspondientes, sin incluir el año que se está evaluando.

## Modelos comparados

Sobre esas anomalías se ajustan dos regresiones por mínimos cuadrados:

$$
\widehat y_t^{\mathrm{sin\ clima}}=a_0+b_0 T_t,
\qquad
\widehat y_t^{\mathrm{con\ clima}}=a_1+b_1 T_t+c\,x_{t-k}.
$$

$T_t$ es el tiempo en años: días desde el 30 de diciembre de 2007 divididos entre
365,25. La estacionalidad se recoge mediante la referencia semanal que se restó
antes de ajustar; la regresión modela las anomalías restantes. Los dos modelos
estiman sus propios interceptos y pendientes. El segundo añade una sola variable
climática; no se ajustan simultáneamente las cinco variables.

Cada ajuste requiere al menos 30 parejas válidas, variación climática de al
menos $10^{-10}$ entre máximo y mínimo, y una matriz de diseño con rango completo
para el modelo con clima. Si estas condiciones fallan, ese ajuste no se utiliza.

## Selección del rezago con evaluaciones anuales

Se prueban $k=0,1,2,3,4$. Un rezago 0 compara clima y notificaciones de la misma
semana; un rezago 2 utiliza el clima de una semana para estimar las
notificaciones de dos semanas después. Las parejas se forman por fecha exacta,
desplazando la fecha climática $7k$ días, incluso entre años.

Para cada variable y territorio se realizan estas evaluaciones:

| Años utilizados para ajustar | Año evaluado |
|---|---|
| 2008–2014 | 2015 |
| 2008–2015 | 2016 |
| 2008–2016 | 2017 |
| 2008–2017 | 2018 |
| 2008–2018 | 2019 |

En cada paso:

1. Se vuelve a calcular la referencia estacional utilizando únicamente los años
   de ajuste. Para cada semana y variable se exige un número de valores válidos
   igual o superior a dos tercios de esos años, redondeado hacia arriba: 5, 6, 6,
   7 y 8, respectivamente.
2. Se calculan las anomalías con esa referencia y se forman las parejas de cada
   rezago. Para comparar los cinco rezagos se conservan las fechas disponibles
   en todos ellos, por separado para cada variable y evaluación anual.
3. Se ajustan ambos modelos con los años anteriores y se evalúa el modelo con
   clima en el año siguiente, que debe aportar al menos 30 parejas válidas.
4. Para cada rezago se suman los errores al cuadrado del modelo con clima y se
   dividen entre el total de semanas evaluadas:

$$
\mathrm{ECM}_{\mathrm{selección}}(k)=
\frac{\sum_{a\in A_k}\sum_{t\in E_{a,k}}(y_t-\widehat y_{t,a,k}^{\mathrm{con\ clima}})^2}
{\sum_{a\in A_k}|E_{a,k}|}.
$$

$A_k$ contiene los años con evaluación válida y $E_{a,k}$ sus semanas evaluadas.
Se requieren al menos tres años evaluables. Se elige el rezago de menor ECM;
los años con más semanas aportan más peso, pues se reúnen los errores semanales
en lugar de promediar los ECM anuales con igual peso. En un empate exacto se
elige el menor rezago. No se selecciona el rezago por la mayor correlación de
Pearson ni utilizando los resultados de 2022–2025.

Cada variable puede tener un rezago ganador distinto. Si ninguno cumple los
requisitos, se registra `insufficient_training`.

## Ajuste final y evaluación de 2022–2025

Con el rezago ganador se calcula una referencia estacional de 2008–2019, con
al menos ocho años válidos por semana y variable. Se forman las parejas de ese
rezago y se ajustan ambos modelos con 2008–2019. La referencia, el rezago y los
coeficientes quedan fijos y se aplican a 2022–2025.

Los pares se seleccionan según el año de la **semana de notificación**. La semana
climática puede estar en el año anterior si así lo requiere el rezago; por ello,
una notificación de comienzos de 2022 puede emparejarse con clima observado de
finales de 2021. Las notificaciones de 2020–2021 no se usan para ajustar ni puntuar.

Se exigen al menos 30 parejas de evaluación y un ajuste final válido. Si no se
cumplen, se registra `insufficient_assessment`; de lo contrario, `estimated`.
La cantidad de semanas puede variar entre variables por datos ausentes,
referencias no calculables o fechas sin pareja. Para cada variable, los modelos
con y sin clima se comparan en exactamente las mismas semanas.

## Lectura de la tabla

| Columna | Definición |
|---|---|
| Variable | Variable climática añadida al modelo. |
| Rezago fijado | Rezago ganador de las evaluaciones de 2015–2019; se mantiene al evaluar 2022–2025. |
| Semanas evaluadas | Parejas válidas de la evaluación de 2022–2025. |
| Pearson ajuste | Correlación entre las anomalías climáticas y de notificaciones emparejadas en 2008–2019. |
| Pearson evaluación | La misma correlación, en 2022–2025. |
| RMSE sin clima | Raíz del error cuadrático medio del modelo sin clima en 2022–2025. |
| RMSE con clima | Raíz del error cuadrático medio del modelo con clima en 2022–2025. |
| Ganancia ECM e intervalo nominal 95 % | Reducción porcentual del ECM al añadir clima, con intervalo por remuestreo de bloques. |

$$
\mathrm{RMSE}=\sqrt{\frac{1}{n}\sum_t(y_t-\widehat y_t)^2},
\qquad
\mathrm{Ganancia}(\%)=100\left(1-\frac{\mathrm{ECM}_{\mathrm{con\ clima}}}
{\mathrm{ECM}_{\mathrm{sin\ clima}}}\right).
$$

El RMSE se expresa en la escala de $\ln(1+\mathrm{tasa})$, no en casos ni en
porcentaje. Un RMSE menor indica menor error; una ganancia positiva indica
reducción del error y una negativa, empeoramiento. Si el ECM sin clima es menor
o igual a $10^{-20}$, la ganancia no se calcula.

Las correlaciones describen las anomalías, sin retirar su tendencia lineal; no
son correlaciones entre las predicciones y las observaciones. Se exige un mínimo
de 30 parejas y variación en ambas series; si una es prácticamente constante
(rango menor a $10^{-10}$), la correlación queda sin dato. La ganancia responde a
una pregunta diferente: si añadir clima reduce el error frente al modelo que
ya incorpora estacionalidad y tendencia.

## Intervalos por bloques temporales

Se realizan 400 remuestreos con reemplazo de bloques móviles de 4, 13 o 26
semanas consecutivas. Cada bloque debe seguir el calendario sin huecos; no se
atraviesan semanas ausentes ni semanas 53 excluidas. Se usan los mismos índices
para los errores de ambos modelos, concatenando bloques hasta alcanzar el
número de observaciones original y recortando el exceso.

Se recalcula la ganancia en cada remuestreo y se toman los percentiles 2,5 y
97,5. Se requieren al menos dos posiciones de inicio válidas y se descartan
remuestreos cuyo ECM sin clima no supere $10^{-20}$. Si no se puede calcular,
el intervalo queda vacío. La semilla reproducible es
`20261030 + crc32(territorio + variable)`. El selector cambia la longitud de los
bloques y el intervalo mostrado; no cambia el rezago ni los modelos ajustados.

Los intervalos no incluyen la incertidumbre del ajuste ni de la selección de
rezago, y no se corrigen por comparaciones múltiples.

## Archivos de resultados y trazabilidad

[`climate_temporal_validation.csv`](climate_temporal_validation.csv) contiene
una fila por territorio y variable. Sus campos son:

| Campos | Contenido |
|---|---|
| `region`, `variable` | Identificadores del territorio y la variable. |
| `training_period`, `cv_years`, `assessment_period`, `assessment_kind` | Fechas de ajuste, selección y evaluación, y carácter retrospectivo. |
| `status` | `estimated`, `insufficient_training` o `insufficient_assessment`. |
| `selected_lag`, `cv_mse`, `cv_pairs`, `cv_folds` | Rezago ganador, su ECM de selección, semanas y años utilizados. |
| `training_pairs`, `assessment_pairs` | Parejas del ajuste final y de la evaluación. |
| `training_pearson`, `assessment_pearson`, `assessment_spearman` | Correlaciones entre anomalías en los períodos indicados. |
| `baseline_rmse`, `climate_rmse`, `relative_mse_gain` | Errores y ganancia; esta última se guarda como fracción y la página la multiplica por 100. |
| `baseline_intercept`, `baseline_trend` | Coeficientes del modelo sin clima. |
| `climate_intercept`, `climate_trend`, `climate_coefficient` | Coeficientes del modelo con clima. |
| `gain_lower_B`, `gain_upper_B`, `bootstrap_starts_B` | Límites de ganancia en fracción y número de posiciones de inicio de bloque, para `B` = 4, 13 y 26. |

Los campos no estimables quedan vacíos. Aunque algunos conteos se exportan con
decimales en el CSV, representan enteros. La tabla los muestra sin decimales.
El CSV guarda el resumen del rezago ganador; **no exporta los errores de cada
año para cada candidato**. Esos valores intermedios se calculan en el script.

[`climate_robustness_metadata.json`](climate_robustness_metadata.json) conserva
los períodos, el criterio de selección, los tamaños de bloque y otros parámetros.
El script también genera referencias, correlaciones y diagnósticos temporales;
estos últimos son distintos de la comprobación retrospectiva documentada aquí.

Para regenerar las salidas desde el panel semanal, en la raíz del repositorio:

```bash
python scripts/analyze_climate_robustness.py
```

El comando vuelve a escribir las salidas climáticas de robustez en esta carpeta.
Admite `--weekly` para otra entrada y `--output` para otro directorio de salida.

## Límites de interpretación

Se utiliza clima observado, no pronosticado, y años que el proyecto ya exploró.
Es una comprobación retrospectiva con separación temporal del ajuste, no una
validación prospectiva independiente. Una ganancia positiva no demuestra un
efecto causal del clima o de la vacunación, ni garantiza utilidad predictiva
futura. Los cambios en vigilancia, vacunación y otros factores no se ajustan de
forma completa. La tendencia lineal puede fallar ante cambios de etapa y las
variables climáticas se evalúan individualmente, sin controlar sus relaciones
mutuas. Cambiar la longitud de los bloques examina sensibilidad; no garantiza
capturar toda la dependencia temporal.
