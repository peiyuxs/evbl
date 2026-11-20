/**
 * DEMO ONLY: reproduces the deterministic placeholder law counts from the
 * original static map. These values are fictional, not database policy data.
 * Set to false to immediately hide these demo counts and local-area pins.
 */
export const showCountyMunicipalityDemoData = true;
const demoPolicyTopics = [
    "Data Privacy",
    "Consumer Protection",
    "Zoning",
    "Tenant Rights",
    "Environmental Review",
];

function getPlaceHash(placeId: string) {
    let hash = 0;
    for (let index = 0; index < placeId.length; index += 1) {
        hash = (hash * 31 + placeId.charCodeAt(index)) | 0;
    }
    return hash;
}

export function getCountyMunicipalityDemoCount(placeId: string) {
    if (!showCountyMunicipalityDemoData) {
        return 0;
    }

    return Math.abs(getPlaceHash(placeId)) % 60 + 1;
}

export function getCountyMunicipalityDemoPolicies(placeName: string) {
    if (!showCountyMunicipalityDemoData) {
        return [];
    }

    const hash = Math.abs(getPlaceHash(placeName)) % 60 + 1;
    return [0, 1, 2].map((index) => `${demoPolicyTopics[(hash + index) % demoPolicyTopics.length]} Act (placeholder)`);
}
