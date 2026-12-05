export const legislativeStages: Record<string, string> = {
    "1": "Introduced",
    "2": "Engrossed",
    "3": "Enrolled",
    "4": "Passed",
    "5": "Vetoed",
    "enacted": "Enacted"
};

const legislativeStageAliases: Record<string, string[]> = {
    "1": ["Introduced", "Intro"],
    "2": ["Engrossed", "Engross"],
    "3": ["Enrolled", "Enroll"],
    "4": ["Passed", "Pass"],
    "5": ["Vetoed", "Veto"],
};

export function getPolicyStatusSearchCriteria(stageCode: string) {
    const stageAliases = legislativeStageAliases[stageCode];

    if (!stageAliases) {
        return { status: stageCode };
    }

    const caseInsensitiveStagePattern = `^(?:${stageAliases.join("|")})$`;

    return {
        $or: [
            { status: { $in: [stageCode, Number(stageCode)] } },
            {
                status: {
                    $regex: caseInsensitiveStagePattern,
                    $options: "i",
                },
            },
        ],
    };
}

export const stateCodes: Record<string, string> = {
    alabama: "AL",
    alaska: "AK",
    arizona: "AZ",
    arkansas: "AR",
    california: "CA",
    colorado: "CO",
    connecticut: "CT",
    delaware: "DE",
    "district of columbia": "DC",
    florida: "FL",
    georgia: "GA",
    hawaii: "HI",
    idaho: "ID",
    illinois: "IL",
    indiana: "IN",
    iowa: "IA",
    kansas: "KS",
    kentucky: "KY",
    louisiana: "LA",
    maine: "ME",
    maryland: "MD",
    massachusetts: "MA",
    michigan: "MI",
    minnesota: "MN",
    mississippi: "MS",
    missouri: "MO",
    montana: "MT",
    nebraska: "NE",
    nevada: "NV",
    "new hampshire": "NH",
    "new jersey": "NJ",
    "new mexico": "NM",
    "new york": "NY",
    "north carolina": "NC",
    "north dakota": "ND",
    ohio: "OH",
    oklahoma: "OK",
    oregon: "OR",
    pennsylvania: "PA",
    "rhode island": "RI",
    "south carolina": "SC",
    "south dakota": "SD",
    tennessee: "TN",
    texas: "TX",
    utah: "UT",
    vermont: "VT",
    virginia: "VA",
    washington: "WA",
    "west virginia": "WV",
    wisconsin: "WI",
    wyoming: "WY",
};

export function getStateSearchAliases(searchQuery: string) {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    for (const [stateName, stateCode] of Object.entries(stateCodes)) {
        if (normalizedQuery === stateName || normalizedQuery === stateCode.toLowerCase()) {
            return [stateName, stateCode];
        }
    }

    return [];
}

export function getPolicyStatusLabel(status?: string | number) {
    if (status === undefined || status === "") {
        return "";
    }

    const value = String(status).trim();
    const stage = legislativeStages[value];

    if (stage) {
        return stage;
    }

    return /^\d+$/.test(value) ? "" : value;
}
