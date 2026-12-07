# Datos publicados por sección

Los archivos se agrupan por la sección que los produce o presenta. Las gráficas,
los scripts generadores, las pruebas y la documentación usan estas mismas rutas.
Cuando varias secciones comparten una fuente, la leen de su carpeta de origen
sin duplicarla.

| Carpeta | Sección y contenido |
| --- | --- |
| [varicela_totales_por_anio](varicela_totales_por_anio/README_annual_series.md) | Serie anual nacional, catálogo y series territoriales; panel y resúmenes de densidad municipal. |
| varicela_grupo_edad | Población, notificaciones y tasas por grupo de edad. |
| evolucion_semanal | Serie nacional por semana epidemiológica; también usada en estacionalidad y cambios etarios. |
| numero_reproductivo | Series de Rₜ, semanas por inicio de síntomas y subcarpetas de estratos, visualización y precisión. |
| estacionalidad | Mapa de calor semanal, fases, amplitudes, correlaciones y sensibilidad estacional. |
| heterogeneidad_espacial | Tasas municipales, Moran/LISA, sensibilidad espacial y mapas climáticos. |
| cobertura_vacunacion | Comparaciones de cobertura, evolución municipal y municipios para revisión. |
| anomalias_cobertura | Casos observados/esperados, SIR, referencias por edad, comparaciones temporales y diagnóstico de ceros. |
| sir_cobertura_lisa | Cruce de SIR, cobertura y LISA; seguimiento, selección y sensibilidad de cobertura. |
| clima_rezagos | Series climáticas regionales, correlaciones, referencias, sensibilidad y validación temporal. |
| analisis_secundarios | Hospitalizaciones, fallecimientos, área de residencia, demoras y desgloses complementarios. |
| cartografia | GeoJSON municipal compartido por mapas y análisis. |

«Impacto vacunación y cambios en la distribución etaria» reutiliza las series
semanales y por edad. «Datos y método» y «Cierre ejecutivo» consultan los conjuntos
anteriores; no generan copias adicionales de los mismos archivos.
