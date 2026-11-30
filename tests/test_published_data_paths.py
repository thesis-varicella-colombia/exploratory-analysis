"""Validate section data paths and documentation after the directory migration."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
DATA = DOCS / "data_processed"


class PublishedDataPathTests(unittest.TestCase):
    def test_browser_data_paths_exist(self):
        for source in [DOCS / "index.html", *DOCS.glob("*.js")]:
            for match in re.finditer(r"data_processed/([A-Za-z0-9_./-]+)", source.read_text()):
                with self.subTest(source=source.name, path=match[1]):
                    self.assertTrue((DATA / match[1]).exists())

    def test_documentation_links_exist(self):
        for source in DATA.rglob("*.md"):
            for target in re.findall(r"\]\(([^)]+)\)", source.read_text()):
                if target.startswith(("http", "#")):
                    continue
                with self.subTest(source=source, target=target):
                    self.assertTrue((source.parent / target.split("#")[0]).exists())
        html = (DOCS / "index.html").read_text()
        prefix = "https://github.com/thesis-varicella-colombia/exploratory-analysis/blob/main/"
        for target in re.findall(re.escape(prefix) + r'([^"#]+)', html):
            with self.subTest(github_document=target):
                self.assertTrue((ROOT / target).exists())

    def test_data_grouped_and_annual_readme_precedes_density(self):
        self.assertEqual([p.name for p in DATA.iterdir() if p.is_file()], ["README.md"])
        annual = DATA / "varicela_totales_por_anio"
        for name in ["annual_series_2007_2025.csv", "manifest.json", "population_density_2007_2025.csv"]:
            self.assertTrue((annual / name).exists())
        html = (DOCS / "index.html").read_text()
        self.assertLess(html.index("varicela_totales_por_anio/README_annual_series.md"),
                        html.index('id="population-density-title"'))
        for source in [html, (DOCS / "charts.js").read_text(), (DOCS / "annual_territories.js").read_text()]:
            self.assertNotIn("annual-table", source)
            self.assertNotIn("fillTable", source)


if __name__ == "__main__":
    unittest.main()
