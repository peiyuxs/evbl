// Demo data is commented out below; uncomment this file and its references in components/map.tsx to re-enable.
export {};

/*
export type CountyDemoPolicy = {
    stateId: string;
    countyName: string;
    title: string;
    description: string;
};

export type MunicipalityDemoPolicy = CountyDemoPolicy & {
    municipalityName: string;
};

const countyDemoSampleCounts: Record<string, Record<string, number>> = {
    NJ: {
        "Atlantic County": 2,
        "Bergen County": 6,
        "Burlington County": 4,
        "Camden County": 3,
        "Cape May County": 1,
        "Cumberland County": 6,
        "Essex County": 5,
        "Gloucester County": 2,
        "Hudson County": 4,
        "Hunterdon County": 3,
        "Mercer County": 1,
        "Middlesex County": 7,
        "Monmouth County": 3,
        "Morris County": 2,
        "Ocean County": 5,
        "Passaic County": 4,
        "Salem County": 1,
        "Somerset County": 6,
        "Sussex County": 2,
        "Union County": 3,
        "Warren County": 5,
    },
    CA: {
        "Alameda County": 6,
        "Alpine County": 1,
        "Amador County": 2,
        "Butte County": 3,
        "Calaveras County": 4,
        "Colusa County": 1,
        "Contra Costa County": 5,
        "Del Norte County": 2,
        "El Dorado County": 3,
        "Fresno County": 7,
        "Glenn County": 1,
        "Humboldt County": 4,
        "Imperial County": 2,
        "Inyo County": 1,
        "Kern County": 5,
        "Kings County": 2,
        "Lake County": 3,
        "Lassen County": 1,
        "Los Angeles County": 8,
        "Madera County": 2,
        "Marin County": 4,
        "Mariposa County": 1,
        "Mendocino County": 3,
        "Merced County": 5,
        "Modoc County": 1,
        "Mono County": 2,
        "Monterey County": 4,
        "Napa County": 3,
        "Nevada County": 2,
        "Orange County": 7,
        "Placer County": 5,
        "Plumas County": 1,
        "Riverside County": 6,
        "Sacramento County": 5,
        "San Benito County": 1,
        "San Bernardino County": 7,
        "San Diego County": 8,
        "San Francisco County": 5,
        "San Joaquin County": 4,
        "San Luis Obispo County": 2,
        "San Mateo County": 4,
        "Santa Barbara County": 3,
        "Santa Clara County": 6,
        "Santa Cruz County": 2,
        "Shasta County": 4,
        "Sierra County": 1,
        "Siskiyou County": 3,
        "Solano County": 4,
        "Sonoma County": 5,
        "Stanislaus County": 5,
        "Sutter County": 2,
        "Tehama County": 3,
        "Trinity County": 1,
        "Tulare County": 5,
        "Tuolumne County": 2,
        "Ventura County": 4,
        "Yolo County": 3,
        "Yuba County": 2,
    },
};

const countyDemoTopics = [
    "EV Battery Collection Pilot",
    "Battery Reuse Assessment",
    "Battery Recycling Partnership",
    "Battery Transport Safety Guidance",
    "Public Battery Drop-Off Network",
    "Battery Emergency Preparedness Plan",
    "EV Battery Take-Back Program",
    "Battery Recovery and Recycling Plan",
];

function createCountyDemoPolicies(stateId: string, countyName: string, count: number): CountyDemoPolicy[] {
    return Array.from({ length: count }, (_, index) => ({
        stateId,
        countyName,
        title: `${countyDemoTopics[index % countyDemoTopics.length]} (Demo ${index + 1})`,
        description: `Fictional sample ${index + 1} of ${count} for ${countyName}; it is not an enacted law or database record.`,
    }));
}

const municipalityDemoPolicies: MunicipalityDemoPolicy[] = [
    {
        stateId: "NJ",
        countyName: "Hudson County",
        municipalityName: "Hoboken city",
        title: "Curbside Battery Collection Pilot (Demo)",
        description: "Fictional local example of a safe collection program for household EV batteries.",
    },
    {
        stateId: "NJ",
        countyName: "Morris County",
        municipalityName: "Morristown town",
        title: "Battery Reuse Readiness Study (Demo)",
        description: "Fictional local example of assessing used EV batteries for reuse and recycling.",
    },
    {
        stateId: "NJ",
        countyName: "Monmouth County",
        municipalityName: "Long Branch city",
        title: "Community Battery Drop-Off Pilot (Demo)",
        description: "Fictional local example of a community drop-off option for used EV batteries.",
    },
    {
        stateId: "CA",
        countyName: "Los Angeles County",
        municipalityName: "Los Angeles CCD",
        title: "Battery Recycling Access Pilot (Demo)",
        description: "Fictional local example of improving access to responsible EV battery recycling.",
    },
    {
        stateId: "CA",
        countyName: "Orange County",
        municipalityName: "Anaheim-Santa Ana-Garden Grove CCD",
        title: "Battery Second-Life Assessment (Demo)",
        description: "Fictional local example of evaluating used EV batteries for safe second-life use.",
    },
    {
        stateId: "CA",
        countyName: "San Diego County",
        municipalityName: "San Diego CCD",
        title: "EV Battery Collection Partnership (Demo)",
        description: "Fictional local example of a regional partnership for used battery collection.",
    },
];

function normalizePlaceName(value: string) {
    return value
        .trim()
        .toLowerCase()
        .replace(/\b(county|city|town|township|borough|village|municipality|ccd)\b/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

export function getCountyDemoPolicies(stateId: string, countyName: string) {
    const normalizedCountyName = normalizePlaceName(countyName);
    const matchingCounty = Object.keys(countyDemoSampleCounts[stateId] ?? {})
        .find((name) => normalizePlaceName(name) === normalizedCountyName);
    return matchingCounty
        ? createCountyDemoPolicies(stateId, matchingCounty, countyDemoSampleCounts[stateId][matchingCounty])
        : [];
}

export function getMunicipalityDemoPolicies(stateId: string, countyName: string, municipalityName: string) {
    const normalizedCountyName = normalizePlaceName(countyName);
    const normalizedMunicipalityName = normalizePlaceName(municipalityName);
    return municipalityDemoPolicies.filter(
        (policy) =>
            policy.stateId === stateId &&
            normalizePlaceName(policy.countyName) === normalizedCountyName &&
            normalizePlaceName(policy.municipalityName) === normalizedMunicipalityName,
    );
}
*/
