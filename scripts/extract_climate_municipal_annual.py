"""Extract annual municipal climate summaries from the processing repository.

Run with --source-root pointing to the data-processing/data/processed directory.
The resulting small CSV is the local, reproducible input for spatial follow-up.
Only weekly values with at least 95% area/day coverage enter each annual summary.
"""

import argparse
from pathlib import Path

import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data/climate_municipal_annual_2015_2025.csv"
YEARS = range(2015, 2026)
MIN_COVERAGE = 0.95
SOURCES = {
    "humidity": (
        "climate/humidity/humidity_weekly_municipal_{year}.parquet",
        "humedad_especifica_media_g_kg",
        "fraccion_area_con_datos_humedad_especifica_media_g_kg",
    ),
    "temperature": (
        "climate/temperature/temperature_weekly_municipal_{year}.parquet",
        "temperatura_media_c", "fraccion_area_con_datos",
    ),
    "precipitation": (
        "chirps_precipitation/chirps_precipitation_weekly_municipal_sat_{year}.parquet",
        "precipitacion_total_mm", "fraccion_area_con_datos",
    ),
}


def summarize_year(source_root, year):
    """Summarize independent weekly climate sources for one epidemiological year."""
    summaries = []
    week_counts = set()
    for name, (pattern, value_column, coverage_column) in SOURCES.items():
        path = source_root / pattern.format(year=year)
        weekly = pd.read_parquet(path, columns=[
            "codigo_municipio", "ano_epidemiologico", "semana_epidemiologica",
            value_column, coverage_column,
        ])
        if not weekly.ano_epidemiologico.eq(year).all():
            raise ValueError(f"Unexpected epidemiological year in {path}")
        if weekly.duplicated(["codigo_municipio", "semana_epidemiologica"]).any():
            raise ValueError(f"Duplicate municipality-week in {path}")
        week_counts.add(weekly.semana_epidemiologica.nunique())
        usable = weekly.loc[
            weekly[coverage_column].ge(MIN_COVERAGE)
            & weekly[value_column].notna()
        ]
        aggregation = "sum" if name == "precipitation" else "mean"
        grouped = usable.groupby("codigo_municipio")[value_column].agg(
            [aggregation, "count"]
        ).reset_index()
        grouped = grouped.rename(columns={
            "codigo_municipio": "code",
            aggregation: name + "_annual",
            "count": name + "_weeks",
        })
        summaries.append(grouped)
    if len(week_counts) != 1:
        raise ValueError(f"Weekly climate calendars disagree in {year}")
    result = summaries[0]
    for summary in summaries[1:]:
        result = result.merge(summary, on="code", how="outer", validate="one_to_one")
    result.insert(0, "year", year)
    result["expected_weeks"] = week_counts.pop()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", type=Path, required=True)
    args = parser.parse_args()
    years = [summarize_year(args.source_root, year) for year in YEARS]
    result = pd.concat(years, ignore_index=True)
    if result.duplicated(["code", "year"]).any():
        raise ValueError("Duplicate municipality-year in annual climate extract")
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    result.to_csv(OUTPUT, index=False, float_format="%.6f")
    print(f"Municipality-years: {len(result)}")
    print(f"Generated: {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
