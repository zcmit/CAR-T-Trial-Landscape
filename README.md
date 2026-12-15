# CAR-T clinical trial landscape
https://zcmit.github.io/CAR-T-Trial-Landscape/

An interactive, self-updating web page of active CAR-T clinical trials, broken down by target antigen, indication area, phase, platform, cell type, sponsor and country, with key PubMed papers and recent bioRxiv preprints.


- **Site:** `site/` is a static page (HTML, CSS, JavaScript with D3). It reads its data from `site/data/*.json`.
- **Data:** `scripts/build-data.mjs` pulls from the public ClinicalTrials.gov v2, NCBI E-utilities (PubMed) and bioRxiv APIs, classifies each trial with the keyword rules in `scripts/classify.mjs`, and writes the JSON files. It needs Node 20 or newer and no packages.
- **Updates:** `.github/workflows/update.yml` runs every Monday at 11:00 UTC, commits the refreshed data and redeploys GitHub Pages. You can also run it any time from the Actions tab ("Run workflow"). If a source fails, the previous data for that source is kept.

## Caveats

Antigen, indication area, platform, cell type and sponsor type are inferred from trial text with keyword rules, so some trials will be misfiled.
