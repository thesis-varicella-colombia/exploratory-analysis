# Desglose complementario de las notificaciones

## Archivo y uso

[secondary_breakdown_2008_2025.csv](secondary_breakdown_2008_2025.csv) contiene 684 filas y 7 columnas. La clave única es year, dimension, category. Alimenta la tabla desplegable «Desglose complementario», con selección de año y dimensión.

## Fuentes y cálculo

Los conteos proceden del Parquet semanal por fecha de notificación. Fuente de notificación y estrato carecen de datos clasificados en 2008–2017 y se exportan con available = False y medidas vacías. Las categorías pueden ser incompletas y los grupos especiales pueden superponerse. Sus porcentajes no necesariamente suman 100 %. Todos usan como denominador el total anual, incluso si solo una parte tiene información clasificada.

## Diccionario de datos

| Campo | Descripción |
| --- | --- |
| `year` | Año epidemiológico de notificación, 2008–2025. |
| `dimension` | Fuente de notificación, clasificación inicial, ajuste de caso, régimen de afiliación, estrato socioeconómico o grupos especiales. |
| `category` | Categoría dentro de la dimensión. |
| `notifications` | Número de notificaciones de la categoría. Vacío cuando no hay información disponible. |
| `share_of_all_pct` | 100 × notifications / all_notifications. Vacío si available es False. |
| `all_notifications` | Todas las notificaciones del año, denominador común de cada porcentaje. |
| `available` | Booleano True/False que indica disponibilidad de la dimensión en el año. |

## Formato e interpretación

CSV UTF-8 separado por comas, con punto decimal. Año y conteos representan enteros. Las poblaciones se expresan en habitantes, las tasas por 100.000 habitantes y las proporciones en porcentajes. Las medidas calculadas se exportan con seis decimales. Los campos vacíos representan datos ausentes o medidas no calculables y se distinguen de cero. Las cifras describen registros de vigilancia.

## Generación

El [script generador](../../../scripts/generate_secondary_analysis.py) se ejecuta desde la raíz del repositorio.

```bash
.venv/bin/python scripts/generate_secondary_analysis.py
```
