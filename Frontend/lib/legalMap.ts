export type MapFeature = {
    properties: {
        id: string;
        name: string;
        county_id?: string;
        pin_lon?: number;
        pin_lat?: number;
        pin_x?: number;
        pin_y?: number;
    };
    geometry: {
        type: "Polygon" | "MultiPolygon";
        coordinates: unknown;
    };
};

export type MapFeatureCollection = {
    features: MapFeature[];
};

type Point = [number, number];
type ProjectPoint = (point: Point) => Point;

function collectPoints(value: unknown, points: Point[] = []): Point[] {
    if (!Array.isArray(value)) {
        return points;
    }

    if (typeof value[0] === "number" && typeof value[1] === "number") {
        points.push([value[0], value[1]]);
        return points;
    }

    value.forEach((part) => collectPoints(part, points));
    return points;
}

export function createMapProjection(
    features: MapFeature[],
    width = 1000,
    height = 640,
    padding = 30,
): ProjectPoint {
    const points = features.flatMap((feature) => collectPoints(feature.geometry.coordinates));

    if (points.length === 0) {
        return ([x, y]) => [x, y];
    }

    const bounds = points.reduce(
        (current, [longitude, latitude]) => ({
            minLongitude: Math.min(current.minLongitude, longitude),
            maxLongitude: Math.max(current.maxLongitude, longitude),
            minLatitude: Math.min(current.minLatitude, latitude),
            maxLatitude: Math.max(current.maxLatitude, latitude),
        }),
        {
            minLongitude: Infinity,
            maxLongitude: -Infinity,
            minLatitude: Infinity,
            maxLatitude: -Infinity,
        },
    );
    const usesProjectedCoordinates = Math.max(
        Math.abs(bounds.minLongitude),
        Math.abs(bounds.maxLongitude),
        Math.abs(bounds.minLatitude),
        Math.abs(bounds.maxLatitude),
    ) > 180;
    const averageLatitude = (bounds.minLatitude + bounds.maxLatitude) / 2;
    const longitudeFactor = usesProjectedCoordinates
        ? 1
        : Math.cos(averageLatitude * Math.PI / 180);
    const minLongitude = bounds.minLongitude * longitudeFactor;
    const maxLongitude = bounds.maxLongitude * longitudeFactor;
    const minLatitude = bounds.minLatitude;
    const maxLatitude = bounds.maxLatitude;
    const longitudeRange = maxLongitude - minLongitude || 1;
    const latitudeRange = maxLatitude - minLatitude || 1;
    const scale = Math.min(
        (width - padding * 2) / longitudeRange,
        (height - padding * 2) / latitudeRange,
    );
    const drawingWidth = longitudeRange * scale;
    const drawingHeight = latitudeRange * scale;
    const left = (width - drawingWidth) / 2;
    const top = (height - drawingHeight) / 2;

    return ([longitude, latitude]) => [
        left + (longitude * longitudeFactor - minLongitude) * scale,
        top + (maxLatitude - latitude) * scale,
    ];
}

export function getFeatureCenter(feature: MapFeature): Point {
    const points = collectPoints(feature.geometry.coordinates);

    if (points.length === 0) {
        return [0, 0];
    }

    const bounds = points.reduce(
        (current, [longitude, latitude]) => ({
            minLongitude: Math.min(current.minLongitude, longitude),
            maxLongitude: Math.max(current.maxLongitude, longitude),
            minLatitude: Math.min(current.minLatitude, latitude),
            maxLatitude: Math.max(current.maxLatitude, latitude),
        }),
        {
            minLongitude: Infinity,
            maxLongitude: -Infinity,
            minLatitude: Infinity,
            maxLatitude: -Infinity,
        },
    );

    return [
        (bounds.minLongitude + bounds.maxLongitude) / 2,
        (bounds.minLatitude + bounds.maxLatitude) / 2,
    ];
}

export function getFeaturePath(feature: MapFeature, project: ProjectPoint) {
    const polygons = feature.geometry.type === "Polygon"
        ? [feature.geometry.coordinates as Point[][]]
        : feature.geometry.coordinates as Point[][][];

    return polygons
        .map((rings) => rings
            .map((ring) => ring
                .map((point, index) => {
                    const [x, y] = project(point);
                    return `${index === 0 ? "M" : "L"}${x},${y}`;
                })
                .join(" ") + " Z")
            .join(" "))
        .join(" ");
}
