"""Project the map boundary GeoJSON with GeoPandas for the Next.js map."""

import json
from pathlib import Path

import geopandas as gpd
import pandas as pd
from shapely.geometry import Point


PROJECT_ROOT = Path(__file__).resolve().parents[2]
SOURCE_FOLDER = PROJECT_ROOT / "Frontend" / "public" / "legal-map" / "data"
OUTPUT_FOLDER = PROJECT_ROOT / "Frontend" / "public" / "legal-map" / "processed"
TARGET_CRS = "EPSG:5070"

SIMPLIFY_TOLERANCE_METERS = {
    "states.geojson": 1000,
    "CA_counties.geojson": 300,
    "NJ_counties.geojson": 150,
    "CA_munis.geojson": 75,
    "NJ_munis.geojson": 75,
}


def to_json_value(value):
    if value is None or value is pd.NA:
        return None
    if hasattr(value, "item"):
        return value.item()
    return value


def project_pin(row, source_crs):
    longitude = row.get("pin_lon")
    latitude = row.get("pin_lat")
    if pd.isna(longitude) or pd.isna(latitude):
        return None, None

    pin = gpd.GeoSeries(
        [Point(float(longitude), float(latitude))],
        crs=source_crs,
    ).to_crs(TARGET_CRS).iloc[0]
    return pin.x, pin.y


def prepare_file(file_name):
    source_path = SOURCE_FOLDER / file_name
    output_path = OUTPUT_FOLDER / file_name
    boundaries = gpd.read_file(source_path)
    if boundaries.crs is None:
        boundaries = boundaries.set_crs("EPSG:4326")

    source_crs = boundaries.crs
    boundaries = boundaries.to_crs(TARGET_CRS)
    tolerance = SIMPLIFY_TOLERANCE_METERS[file_name]
    boundaries.geometry = boundaries.geometry.simplify(
        tolerance=tolerance,
        preserve_topology=True,
    )

    features = []
    for _, row in boundaries.iterrows():
        geometry = row.geometry
        properties = {
            column: to_json_value(row[column])
            for column in boundaries.columns
            if column != "geometry"
        }

        pin_x, pin_y = project_pin(row, source_crs)
        if pin_x is not None and pin_y is not None:
            properties["pin_x"] = pin_x
            properties["pin_y"] = pin_y

        features.append({
            "type": "Feature",
            "properties": properties,
            "geometry": geometry.__geo_interface__,
        })

    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        json.dumps({
            "type": "FeatureCollection",
            "crs": {
                "type": "name",
                "properties": {"name": f"urn:ogc:def:crs:EPSG::{TARGET_CRS.split(':')[1]}"},
            },
            "features": features,
        }),
        encoding="utf-8",
    )
    print(f"Prepared {len(features)} features: {output_path.relative_to(PROJECT_ROOT)}")


def main():
    for file_name in SIMPLIFY_TOLERANCE_METERS:
        prepare_file(file_name)


if __name__ == "__main__":
    main()
