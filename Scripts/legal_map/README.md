# Legal map boundaries

`prepare_boundaries.py` uses GeoPandas to project and simplify the source boundary GeoJSON files into `Frontend/public/legal-map/processed/`.

The Next.js map prefers the processed EPSG:5070 files and falls back to the source GeoJSON when the processed files have not been generated. Policy counts and heat colors always come from the database search API; the boundary files only provide geographic shapes and local pin coordinates.

Run the preprocessing step from the repository root after installing its requirements:

```powershell
python -m pip install -r Scripts/legal_map/requirements.txt
python Scripts/legal_map/prepare_boundaries.py
```
