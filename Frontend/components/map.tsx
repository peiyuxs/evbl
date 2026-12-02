'use client';

import Link from "next/link";
import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type KeyboardEvent as ReactKeyboardEvent,
    type PointerEvent,
} from "react";
import {
    createMapProjection,
    getFeatureCenter,
    getFeaturePath,
    type MapFeature,
    type MapFeatureCollection,
} from "@/lib/legalMap";
import { getPolicySourceUrl } from "@/lib/policySource";
import { getPolicyDisplayTitle } from "@/lib/policyTitle";
import { getCountyDemoPolicies, getMunicipalityDemoPolicies } from "@/lib/legalMapDemoData";

// States that currently have county/municipality GeoJSON boundary files in /public/legal-map/
const statesWithLocalBoundaries = new Set(["NJ", "CA"]);

const mapWidth = 1000;
const mapHeight = 640;
const panStep = 80;
const defaultUsScale = 0.9;
const defaultUsTransform: MapTransform = {
    scale: defaultUsScale,
    x: (mapWidth * (1 - defaultUsScale)) / 2,
    y: (mapHeight * (1 - defaultUsScale)) / 2,
};
const processedDataUrl = "/legal-map/processed";
const sourceDataUrl = "/legal-map/data";
const policySearchUrl = "/api/policies/search";
const mapSummaryUrl = "/api/policies/map-summary";
const policiesPerPage = 100;

// State fill tiers driven by real MongoDB policy counts
const stateHeatBins = [
    { min: 0, max: 0, label: "0", fill: "fill-gray-200", swatch: "bg-gray-200" },
    { min: 1, max: 10, label: "1–10", fill: "fill-lightest-green", swatch: "bg-lightest-green" },
    { min: 11, max: 25, label: "11–25", fill: "fill-logo-green", swatch: "bg-logo-green" },
    { min: 26, max: Infinity, label: "26+", fill: "fill-darker-green", swatch: "bg-darker-green" },
];

// County / local pin tiers
const localHeatBins = [
    { min: 0, max: 0, label: "0", fill: "fill-background", swatch: "bg-background" },
    { min: 1, max: 2, label: "1–2", fill: "fill-lightest-green", swatch: "bg-lightest-green" },
    { min: 3, max: 5, label: "3–5", fill: "fill-logo-green", swatch: "bg-logo-green" },
    { min: 6, max: Infinity, label: "6+", fill: "fill-darkest-green", swatch: "bg-darkest-green" },
];

const styles = {
    mapApp: "box-border flex min-h-screen w-full min-w-0 shrink-0 flex-col gap-5 overflow-x-clip border border-lightest-green bg-white p-4 text-gray-800 shadow-sm md:h-screen md:flex-row md:overflow-hidden md:p-6",
    sidebar: "flex min-h-0 w-full min-w-0 shrink-0 flex-col overflow-y-auto overscroll-contain rounded-xl border border-lightest-green bg-white p-5 shadow-sm md:w-80 lg:w-96",
    sidebarHeader: "mb-4 border-b border-lightest-green pb-4",
    backButton: "mb-3 inline-flex w-fit items-center gap-2 rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm font-semibold text-darker-green shadow-sm transition hover:border-logo-green hover:bg-lightest-green hover:text-darkest-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-darkest-green",
    locationIntro: "mb-3 border-b border-lightest-green pb-3",
    locationList: "flex max-h-64 min-h-0 flex-1 flex-col gap-2 overflow-y-auto md:max-h-none",
    municipalityList: "flex max-h-48 flex-none flex-col gap-2 overflow-y-auto",
    locationCard: "mb-1 flex w-full flex-col items-start gap-1 rounded-lg border border-lightest-green bg-background px-4 py-3 text-left transition hover:border-logo-green hover:bg-lightest-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-darkest-green",
    activeLocation: "border-darker-green bg-lightest-green ring-1 ring-darker-green",
    locationName: "font-semibold text-darkest-green",
    locationHint: "text-sm text-gray-700",
    listSearch: "mb-2 w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800 outline-none placeholder:text-gray-700 focus:border-darker-green focus:ring-2 focus:ring-darker-green/25",
    placeDetails: "mt-3 rounded-lg border border-lightest-green bg-background p-4 text-sm",
    searchNavButton: "mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-darker-green px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-darkest-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-darkest-green",
    sidebarFooter: "mt-auto border-t border-lightest-green pt-3 text-xs leading-5 text-gray-700",
    mapPane: "flex min-h-96 min-w-0 flex-1 flex-col gap-2",
    mapStage: "relative flex-1 min-h-80 overflow-hidden rounded-xl border border-lightest-green bg-background shadow-sm",
    mapSvg: "block h-full min-h-80 w-full touch-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-darkest-green",
    availableArea: "cursor-pointer stroke-black/75 stroke-[0.75] transition-colors hover:brightness-90 outline-none focus:outline-none focus-visible:outline-none",
    unavailableArea: "cursor-default fill-gray-200 stroke-gray-500 stroke-[0.75] outline-none focus:outline-none focus-visible:outline-none",
    outerBoundary: "pointer-events-none fill-none stroke-black stroke-[1.25]",
    controlGroup: "absolute right-3 top-3 z-10 flex flex-col divide-y divide-lightest-green overflow-hidden rounded-lg border border-lightest-green bg-white shadow-md sm:right-4 sm:top-4",
    controlButton: "rounded-none bg-white font-medium text-darkest-green transition hover:bg-lightest-green focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-darkest-green",
    squareControl: "h-9 w-9 px-0 py-0 text-lg sm:h-10 sm:w-10 sm:text-xl",
    resetControl: "h-9 min-w-16 px-2 py-0 text-xs sm:h-10 sm:min-w-20 sm:px-3 sm:text-sm",
    fullscreenControl: "h-9 w-9 px-0 py-0 sm:h-10 sm:w-10",
    mapCaption: "rounded-lg border border-lightest-green bg-white/95 px-3 py-2 text-xs font-medium text-darkest-green shadow-sm backdrop-blur-xs sm:absolute sm:left-4 sm:right-24 sm:top-4 sm:z-10 sm:px-4 sm:text-sm",
    mapHoverNotice: "absolute left-4 top-4 z-10 max-w-[calc(100%-5rem)] rounded-lg border border-gray-500 bg-white px-3 py-2 text-xs font-medium text-gray-800 shadow-sm sm:top-24 sm:px-4 sm:text-sm",
    hoverTooltip: "absolute z-30 -translate-y-full rounded-lg border border-darker-green bg-white px-3 py-1.5 text-xs font-medium text-darkest-green shadow-md",
    mapLegend: "rounded-lg border border-lightest-green bg-white/95 p-3 text-xs text-gray-800 shadow-md backdrop-blur-xs sm:absolute sm:bottom-4 sm:left-4 sm:z-10 sm:w-64",
    mapMessage: "absolute inset-x-4 bottom-4 z-20 rounded-lg border border-lightest-green bg-white px-4 py-3 text-sm text-darkest-green shadow-sm",
};

type MapPolicy = {
    _id?: string;
    policy_id?: string;
    title: string;
    description?: string;
    status?: string;
    last_action_date?: string;
    jurisdiction?: {
        state?: string;
        county?: string;
        municipality?: string;
    };
    source?: {
        source_name?: string;
        source_url?: string;
    };
    identifiers?: {
        bill_num?: string;
        official_num?: string;
    };
};

type PolicyMapSummary = {
    counts?: Record<string, number>;
    federalCount?: number;
};

type MapTransform = {
    scale: number;
    x: number;
    y: number;
};

type ActiveArea = {
    kind: "state" | "county" | "pin";
    id: string;
};

type AreaTooltip = {
    name: string;
    count: number;
    unit: string;
    x: number;
    y: number;
};

function formatCountyLabel(name: string) {
    return /county$/i.test(name.trim()) ? name.trim() : `${name.trim()} County`;
}

function normalizePlaceKey(value: string) {
    return value
        .toLowerCase()
        .replace(/\b(county|city|town|township|borough|village|municipality)\b/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function getMunicipalityKey(county: string, municipality: string) {
    return `${normalizePlaceKey(county)}|${normalizePlaceKey(municipality)}`;
}

function getUniquePolicies(policies: MapPolicy[]) {
    const seen = new Set<string>();
    return policies.filter((policy) => {
        const key = policy.policy_id
            ?? policy._id
            ?? `${policy.title}|${policy.status ?? ""}|${policy.last_action_date ?? ""}|${policy.source?.source_url ?? ""}`;
        if (seen.has(key)) {
            return false;
        }
        seen.add(key);
        return true;
    });
}

async function getMapData(fileName: string): Promise<MapFeatureCollection> {
    const processedResponse = await fetch(`${processedDataUrl}/${fileName}`);
    if (processedResponse.ok) {
        return processedResponse.json();
    }

    const response = await fetch(`${sourceDataUrl}/${fileName}`);
    if (!response.ok) {
        throw new Error(`Could not load map data (${response.status}).`);
    }
    return response.json();
}

async function fetchPoliciesByCriteria(criteria: Record<string, unknown>, errorContext: string): Promise<MapPolicy[]> {
    const policies: MapPolicy[] = [];
    let page = 1;

    while (true) {
        const response = await fetch(`${policySearchUrl}?quantity=${policiesPerPage}&page=${page}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(criteria),
            cache: "no-store",
        });
        if (!response.ok) {
            throw new Error(`Could not load ${errorContext} (${response.status}).`);
        }

        const pagePolicies: unknown = await response.json();
        if (!Array.isArray(pagePolicies)) {
            throw new Error("The policy search API returned an unexpected response.");
        }

        policies.push(...(pagePolicies as MapPolicy[]));
        if (pagePolicies.length < policiesPerPage) {
            return policies;
        }
        page += 1;
    }
}

async function getPoliciesForState(stateId: string, stateName: string): Promise<MapPolicy[]> {
    return fetchPoliciesByCriteria(
        {
            "jurisdiction.state": {
                $regex: `^(?:${stateId}|${stateName})$`,
                $options: "i",
            },
        },
        `${stateName} policies`,
    );
}

async function getFederalPolicies(): Promise<MapPolicy[]> {
    return fetchPoliciesByCriteria(
        {
            $or: [
                { "jurisdiction.state": { $regex: "^(?:US|USA|Federal|National)$", $options: "i" } },
                { "jurisdiction.state": { $in: [null, ""] } },
            ],
        },
        "federal policies",
    );
}

function getStateHeatBin(count: number) {
    return stateHeatBins.find((bin) => count >= bin.min && count <= bin.max) ?? stateHeatBins[0];
}

function getLocalHeatBin(count: number) {
    return localHeatBins.find((bin) => count >= bin.min && count <= bin.max) ?? localHeatBins[0];
}

function onActivateKey(action: () => void) {
    return (event: ReactKeyboardEvent<Element>) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.stopPropagation();
            action();
        }
    };
}

export function Map() {
    const [states, setStates] = useState<MapFeature[]>([]);
    const [counties, setCounties] = useState<MapFeature[]>([]);
    const [municipalities, setMunicipalities] = useState<MapFeature[]>([]);
    const [statePolicies, setStatePolicies] = useState<MapPolicy[]>([]);
    const [federalPolicies, setFederalPolicies] = useState<MapPolicy[]>([]);
    const [policyCounts, setPolicyCounts] = useState<Record<string, number>>({});
    const [federalPolicyCount, setFederalPolicyCount] = useState<number>(0);
    const [selectedStateId, setSelectedStateId] = useState<string | null>(null);
    const [selectedCounty, setSelectedCounty] = useState<MapFeature | null>(null);
    const [selectedMunicipality, setSelectedMunicipality] = useState<MapFeature | null>(null);
    const [activeArea, setActiveArea] = useState<ActiveArea | null>(null);
    const [areaTooltip, setAreaTooltip] = useState<AreaTooltip | null>(null);
    const [unavailableStateName, setUnavailableStateName] = useState<string | null>(null);
    const [screenReaderAnnouncement, setScreenReaderAnnouncement] = useState("");
    const [stateSearch, setStateSearch] = useState("");
    const [countySearch, setCountySearch] = useState("");
    const [municipalitySearch, setMunicipalitySearch] = useState("");
    const [statePolicySearch, setStatePolicySearch] = useState("");
    const [isStatePolicyAutocompleteOpen, setIsStatePolicyAutocompleteOpen] = useState(false);
    const [activeStatePolicySuggestion, setActiveStatePolicySuggestion] = useState(-1);
    const [mapTransform, setMapTransform] = useState<MapTransform>(defaultUsTransform);
    const [isDragging, setIsDragging] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isSidebarVisible, setIsSidebarVisible] = useState(true);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [policyErrorMessage, setPolicyErrorMessage] = useState("");
    const [summaryErrorMessage, setSummaryErrorMessage] = useState("");

    const mapAppRef = useRef<HTMLElementTagNameMap["section"] | null>(null);
    const mapStageRef = useRef<HTMLDivElement | null>(null);
    const mapSvgRef = useRef<SVGSVGElement | null>(null);
    const backButtonRef = useRef<HTMLButtonElement | null>(null);
    const levelHeadingRef = useRef<HTMLHeadingElement | null>(null);
    const isTooltipHoveredRef = useRef(false);
    const tooltipCloseTimerRef = useRef<number | null>(null);
    const dragStart = useRef<{
        pointerId: number;
        clientX: number;
        clientY: number;
        x: number;
        y: number;
        moved: boolean;
    } | null>(null);
    const suppressClick = useRef(false);

    const level = !selectedStateId ? "states" : selectedCounty ? "municipalities" : "counties";
    const hasLocalBoundaries = counties.length > 0;
    const stateName = selectedStateId
        ? states.find((state) => state.properties.id === selectedStateId)?.properties.name ?? selectedStateId
        : "";

    useEffect(() => {
        let isActive = true;

        async function loadMapBoundaries() {
            try {
                const result = await getMapData("states.geojson");
                if (isActive) {
                    setStates(result.features);
                }
            } catch (error) {
                if (isActive) {
                    setErrorMessage(error instanceof Error ? error.message : "Could not load the map.");
                }
            } finally {
                if (isActive) {
                    setIsLoading(false);
                }
            }
        }

        async function loadSummaryAndFederal() {
            try {
                const response = await fetch(mapSummaryUrl, { cache: "no-store" });
                if (!response.ok) {
                    throw new Error("Could not load policy counts from the database.");
                }
                const result: PolicyMapSummary = await response.json();
                if (isActive) {
                    const normalizedCounts: Record<string, number> = {};
                    let federalCount = result.federalCount ?? 0;
                    for (const [key, value] of Object.entries(result.counts ?? {})) {
                        const upper = key.trim().toUpperCase();
                        if (upper === "US" || upper === "USA" || upper === "FEDERAL") {
                            federalCount += value;
                        } else {
                            normalizedCounts[upper] = (normalizedCounts[upper] ?? 0) + value;
                        }
                    }
                    setFederalPolicyCount(federalCount);
                    setPolicyCounts(normalizedCounts);
                }
            } catch {
                if (isActive) {
                    setSummaryErrorMessage("Policy counts could not be loaded from MongoDB.");
                }
            }

            try {
                const fed = await getFederalPolicies();
                if (isActive) {
                    setFederalPolicies(fed);
                    setFederalPolicyCount((currentCount) => (currentCount > 0 ? currentCount : fed.length));
                }
            } catch {
                if (isActive) {
                    setSummaryErrorMessage("Federal policies could not be loaded from MongoDB.");
                }
            }
        }

        void loadMapBoundaries();
        void loadSummaryAndFederal();
        return () => {
            isActive = false;
        };
    }, []);

    useEffect(() => {
        function handleEscape(event: KeyboardEvent) {
            if (event.key === "Escape" && areaTooltip) {
                setAreaTooltip(null);
            }
        }
        document.addEventListener("keydown", handleEscape);
        return () => document.removeEventListener("keydown", handleEscape);
    }, [areaTooltip]);

    useEffect(() => {
        const animationFrame = window.requestAnimationFrame(() => {
            setIsSidebarVisible(true);
        });
        return () => window.cancelAnimationFrame(animationFrame);
    }, [selectedStateId, selectedCounty?.properties.id, selectedMunicipality?.properties.id]);

    useEffect(() => {
        function updateFullscreenState() {
            setIsFullscreen(document.fullscreenElement === mapAppRef.current);
        }
        document.addEventListener("fullscreenchange", updateFullscreenState);
        return () => document.removeEventListener("fullscreenchange", updateFullscreenState);
    }, []);

    useEffect(() => {
        const svg = mapSvgRef.current;
        if (!svg) {
            return;
        }

        function handleWheel(event: WheelEvent) {
            if (!event.ctrlKey && !event.metaKey) {
                return;
            }
            event.preventDefault();
            zoomMap(event.deltaY < 0 ? 1.12 : 1 / 1.12, event.clientX, event.clientY);
        }

        svg.addEventListener("wheel", handleWheel, { passive: false });
        return () => svg.removeEventListener("wheel", handleWheel);
    }, []);

    // States with MongoDB records or local GeoJSON boundaries, sorted by policy count then name
    const explorableStates = useMemo(() => {
        const search = stateSearch.trim().toLowerCase();
        return states
            .filter((state) => {
                const id = state.properties.id;
                const hasData = (policyCounts[id] ?? 0) > 0 || statesWithLocalBoundaries.has(id);
                return hasData && state.properties.name.toLowerCase().includes(search);
            })
            .sort((a, b) => {
                const diff = (policyCounts[b.properties.id] ?? 0) - (policyCounts[a.properties.id] ?? 0);
                return diff !== 0 ? diff : a.properties.name.localeCompare(b.properties.name);
            });
    }, [states, policyCounts, stateSearch]);

    const localPoliciesByCounty = useMemo(() => {
        const map = new globalThis.Map<string, MapPolicy[]>();
        for (const policy of statePolicies) {
            const countyRaw = policy.jurisdiction?.county?.trim();
            if (!countyRaw) {
                continue;
            }
            const key = normalizePlaceKey(countyRaw);
            const list = map.get(key) ?? [];
            list.push(policy);
            map.set(key, list);
        }
        return map;
    }, [statePolicies]);

    const localPoliciesByMunicipality = useMemo(() => {
        const map = new globalThis.Map<string, MapPolicy[]>();
        for (const policy of statePolicies) {
            const muniRaw = policy.jurisdiction?.municipality?.trim();
            if (!muniRaw) {
                continue;
            }
            const key = getMunicipalityKey(policy.jurisdiction?.county ?? "", muniRaw);
            const list = map.get(key) ?? [];
            list.push(policy);
            map.set(key, list);
        }
        return map;
    }, [statePolicies]);

    const municipalityPolicyCounts = useMemo(() => {
        return Object.fromEntries(
            municipalities.map((place) => {
                const countyName = counties.find(
                    (county) => county.properties.id === place.properties.county_id,
                )?.properties.name ?? "";
                const scopedPolicies = localPoliciesByMunicipality.get(
                    getMunicipalityKey(countyName, place.properties.name),
                ) ?? [];
                const unscopedPolicies = localPoliciesByMunicipality.get(
                    getMunicipalityKey("", place.properties.name),
                ) ?? [];
                return [
                    place.properties.id,
                    getUniquePolicies([...scopedPolicies, ...unscopedPolicies]).length,
                ] as const;
            }),
        );
    }, [municipalities, counties, localPoliciesByMunicipality]);

    const municipalityDemoPolicies = useMemo(
        () => Object.fromEntries(
            municipalities.map((place) => {
                const countyName = counties.find(
                    (county) => county.properties.id === place.properties.county_id,
                )?.properties.name ?? "";
                return [
                    place.properties.id,
                    getMunicipalityDemoPolicies(selectedStateId ?? "", countyName, place.properties.name),
                ] as const;
            }),
        ),
        [municipalities, counties, selectedStateId],
    );

    const countyPolicyCounts = useMemo(() => {
        return Object.fromEntries(
            counties.map((county) => {
                const countyPolicies = localPoliciesByCounty.get(
                    normalizePlaceKey(county.properties.name),
                ) ?? [];
                const childMunicipalityPolicies = municipalities
                    .filter((place) => place.properties.county_id === county.properties.id)
                    .flatMap((place) => {
                        const scoped = localPoliciesByMunicipality.get(
                            getMunicipalityKey(county.properties.name, place.properties.name),
                        ) ?? [];
                        const unscoped = localPoliciesByMunicipality.get(
                            getMunicipalityKey("", place.properties.name),
                        ) ?? [];
                        return [...scoped, ...unscoped];
                    });
                return [
                    county.properties.id,
                    getUniquePolicies([...countyPolicies, ...childMunicipalityPolicies]).length,
                ] as const;
            }),
        );
    }, [counties, municipalities, localPoliciesByCounty, localPoliciesByMunicipality]);

    const demoPoliciesByCounty = useMemo(
        () => Object.fromEntries(
            counties.map((county) => [
                county.properties.id,
                getCountyDemoPolicies(selectedStateId ?? "", county.properties.name),
            ]),
        ),
        [counties, selectedStateId],
    );
    const filteredCounties = useMemo(() => {
        const search = countySearch.trim().toLowerCase();
        return counties
            .filter((county) => county.properties.name.toLowerCase().includes(search))
            .sort((first, second) => first.properties.name.localeCompare(second.properties.name));
    }, [counties, countySearch]);

    const filteredStatePolicies = useMemo(() => {
        const searchTerms = statePolicySearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
        return statePolicies.filter((policy) => {
            const title = getPolicyDisplayTitle(policy).toLowerCase();
            return searchTerms.every((term) => title.includes(term));
        });
    }, [statePolicies, statePolicySearch]);

    const statePolicySuggestions = useMemo(() => {
        const search = statePolicySearch.trim().toLowerCase();
        if (!search) {
            return [];
        }
        return Array.from(new Set(filteredStatePolicies.map(getPolicyDisplayTitle)))
            .filter((title) => title.toLowerCase() !== search)
            .slice(0, 5);
    }, [filteredStatePolicies, statePolicySearch]);

    const allCountyMunicipalities = useMemo(() => {
        if (!selectedCounty) {
            return [];
        }
        return municipalities.filter((place) => place.properties.county_id === selectedCounty.properties.id);
    }, [municipalities, selectedCounty]);

    const filteredMunicipalities = useMemo(() => {
        const search = municipalitySearch.trim().toLowerCase();
        return allCountyMunicipalities
            .filter((place) => place.properties.name.toLowerCase().includes(search))
            .sort((first, second) => first.properties.name.localeCompare(second.properties.name));
    }, [allCountyMunicipalities, municipalitySearch]);

    const pinSearchHref = useMemo(() => {
        if (!selectedMunicipality) {
            return "/search";
        }
        const params = new URLSearchParams();
        const queryParts = [
            selectedMunicipality.properties.name,
            selectedCounty?.properties.name,
            stateName,
        ].filter(Boolean);

        if (queryParts.length > 0) {
            params.set("q", queryParts.join(", "));
        }
        if (selectedStateId) {
            params.set("state", selectedStateId);
        }
        if (selectedCounty?.properties.name) {
            params.set("county", selectedCounty.properties.name);
        }
        params.set("municipality", selectedMunicipality.properties.name);

        return `/search?${params.toString()}`;
    }, [selectedMunicipality, selectedCounty, selectedStateId, stateName]);

    const projectionFeatures = useMemo(() => {
        if (level === "states") {
            return states.filter((state) => state.properties.id !== "AK" && state.properties.id !== "HI");
        }
        return selectedCounty ? [selectedCounty] : counties;
    }, [level, states, selectedCounty, counties]);

    const project = useMemo(
        () => createMapProjection(projectionFeatures, mapWidth, mapHeight),
        [projectionFeatures],
    );

    const localAreas = useMemo(() => {
        if (selectedCounty) {
            return allCountyMunicipalities;
        }
        if (level === "counties") {
            return municipalities;
        }
        return [];
    }, [selectedCounty, allCountyMunicipalities, level, municipalities]);

    const pins = useMemo(() => {
        return localAreas.filter((place) =>
            (municipalityPolicyCounts[place.properties.id] ?? 0) > 0 ||
            (municipalityDemoPolicies[place.properties.id]?.length ?? 0) > 0,
        );
    }, [localAreas, municipalityPolicyCounts, municipalityDemoPolicies]);

    const selectedCountyPolicyCount = selectedCounty
        ? countyPolicyCounts[selectedCounty.properties.id] ?? 0
        : 0;
    const selectedMunicipalityPolicyCount = selectedMunicipality
        ? municipalityPolicyCounts[selectedMunicipality.properties.id] ?? 0
        : 0;

    const activeRealLocalPolicies = useMemo(() => {
        if (selectedMunicipality) {
            const countyName = selectedCounty?.properties.name ?? "";
            const scoped = localPoliciesByMunicipality.get(
                getMunicipalityKey(countyName, selectedMunicipality.properties.name),
            ) ?? [];
            const unscoped = localPoliciesByMunicipality.get(
                getMunicipalityKey("", selectedMunicipality.properties.name),
            ) ?? [];
            return getUniquePolicies([...scoped, ...unscoped]);
        }
        if (selectedCounty) {
            const countyPolicies = localPoliciesByCounty.get(
                normalizePlaceKey(selectedCounty.properties.name),
            ) ?? [];
            const childMunicipalityPolicies = municipalities
                .filter((place) => place.properties.county_id === selectedCounty.properties.id)
                .flatMap((place) => {
                    const scoped = localPoliciesByMunicipality.get(
                        getMunicipalityKey(selectedCounty.properties.name, place.properties.name),
                    ) ?? [];
                    const unscoped = localPoliciesByMunicipality.get(
                        getMunicipalityKey("", place.properties.name),
                    ) ?? [];
                    return [...scoped, ...unscoped];
                });
            return getUniquePolicies([...countyPolicies, ...childMunicipalityPolicies]);
        }
        return [];
    }, [selectedMunicipality, selectedCounty, municipalities, localPoliciesByMunicipality, localPoliciesByCounty]);
    const selectedCountyDemoPolicies = !selectedMunicipality && selectedCounty
        ? demoPoliciesByCounty[selectedCounty.properties.id] ?? []
        : [];
    const selectedMunicipalityDemoPolicies = selectedMunicipality
        ? municipalityDemoPolicies[selectedMunicipality.properties.id] ?? []
        : [];
    const selectedDemoPolicies = selectedMunicipality
        ? selectedMunicipalityDemoPolicies
        : selectedCountyDemoPolicies;

    const outlinedFeature = !activeArea || activeArea.kind === "pin"
        ? undefined
        : (activeArea.kind === "state" ? projectionFeatures : counties)
            .find((feature) => feature.properties.id === activeArea.id);

    const mapAriaLabel = level === "states"
        ? "Interactive United States policy map. States shaded green have policies in the database and can be selected."
        : `Interactive map of ${selectedCounty ? `${formatCountyLabel(selectedCounty.properties.name)}, ${stateName}` : stateName}.`;

    function beginNavigation() {
        setIsSidebarVisible(false);
        setActiveArea(null);
        setAreaTooltip(null);
        setUnavailableStateName(null);
    }

    function clearTooltipTimer() {
        if (tooltipCloseTimerRef.current !== null) {
            window.clearTimeout(tooltipCloseTimerRef.current);
            tooltipCloseTimerRef.current = null;
        }
    }

    function scheduleTooltipClose() {
        clearTooltipTimer();
        tooltipCloseTimerRef.current = window.setTimeout(() => {
            if (!isTooltipHoveredRef.current) {
                setAreaTooltip(null);
            }
        }, 120);
    }

    function showPointerTooltip(event: PointerEvent<Element>, name: string, count: number, unit: string) {
        clearTooltipTimer();
        const bounds = mapStageRef.current?.getBoundingClientRect();
        if (!bounds) {
            return;
        }
        setAreaTooltip({
            name,
            count,
            unit,
            x: Math.min(bounds.width - 210, Math.max(12, event.clientX - bounds.left + 12)),
            y: Math.max(48, event.clientY - bounds.top - 10),
        });
    }

    function showSvgPointTooltip(svgX: number, svgY: number, name: string, count: number, unit: string) {
        clearTooltipTimer();
        const bounds = mapStageRef.current?.getBoundingClientRect();
        if (!bounds) {
            return;
        }
        const transformedX = svgX * mapTransform.scale + mapTransform.x;
        const transformedY = svgY * mapTransform.scale + mapTransform.y;
        const pixelX = (transformedX / mapWidth) * bounds.width;
        const pixelY = (transformedY / mapHeight) * bounds.height;
        setAreaTooltip({
            name,
            count,
            unit,
            x: Math.min(bounds.width - 210, Math.max(12, pixelX + 12)),
            y: Math.max(48, pixelY - 12),
        });
    }

    async function openState(stateId: string, selectedStateName: string) {
        setIsLoading(true);
        setErrorMessage("");
        setPolicyErrorMessage("");
        setStatePolicies([]);
        setStatePolicySearch("");
        setCountySearch("");
        setMunicipalitySearch("");

        try {
            let stateCounties: MapFeature[] = [];
            let stateMunicipalities: MapFeature[] = [];

            if (statesWithLocalBoundaries.has(stateId)) {
                const [countyData, municipalityData] = await Promise.all([
                    getMapData(`${stateId}_counties.geojson`),
                    getMapData(`${stateId}_munis.geojson`),
                ]);
                stateCounties = countyData.features;
                stateMunicipalities = municipalityData.features;
            }

            setCounties(stateCounties);
            setMunicipalities(stateMunicipalities);
            beginNavigation();
            setSelectedStateId(stateId);
            setSelectedCounty(null);
            setSelectedMunicipality(null);
            setMapTransform({ scale: 1, x: 0, y: 0 });
            window.requestAnimationFrame(() => backButtonRef.current?.focus());

            try {
                const fetchedPolicies = await getPoliciesForState(stateId, selectedStateName);
                setStatePolicies(fetchedPolicies);
                setScreenReaderAnnouncement(
                    `Viewing ${selectedStateName}: ${fetchedPolicies.length} database policies${stateCounties.length > 0 ? ` and ${stateCounties.length} counties` : ""}.`,
                );
            } catch {
                setPolicyErrorMessage(`Could not load ${selectedStateName} policies from MongoDB.`);
                setScreenReaderAnnouncement(`Viewing ${selectedStateName}. Policy records could not be loaded.`);
            }
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : `Could not load ${selectedStateName}.`);
        } finally {
            setIsLoading(false);
        }
    }

    function openCounty(county: MapFeature) {
        beginNavigation();
        setSelectedCounty(county);
        setSelectedMunicipality(null);
        setMunicipalitySearch("");
        setMapTransform({ scale: 1, x: 0, y: 0 });
        const count = countyPolicyCounts[county.properties.id] ?? 0;
        setScreenReaderAnnouncement(`Viewing ${formatCountyLabel(county.properties.name)}, ${stateName}, ${count} database policies.`);
        window.requestAnimationFrame(() => backButtonRef.current?.focus());
    }

    function openMunicipality(place: MapFeature) {
        const county = counties.find((item) => item.properties.id === place.properties.county_id);
        if (!county) {
            return;
        }

        beginNavigation();
        const isChangingCounty = selectedCounty?.properties.id !== county.properties.id;
        setSelectedCounty(county);
        setSelectedMunicipality(place);
        if (isChangingCounty) {
            setMunicipalitySearch("");
            setMapTransform({ scale: 1, x: 0, y: 0 });
        }
        const count = municipalityPolicyCounts[place.properties.id] ?? 0;
        setScreenReaderAnnouncement(`Selected ${place.properties.name} in ${formatCountyLabel(county.properties.name)}, ${count} database policies.`);
    }

    function showAllStates() {
        beginNavigation();
        setSelectedStateId(null);
        setSelectedCounty(null);
        setSelectedMunicipality(null);
        setStatePolicies([]);
        setCountySearch("");
        setMunicipalitySearch("");
        setErrorMessage("");
        setPolicyErrorMessage("");
        setMapTransform(defaultUsTransform);
        setScreenReaderAnnouncement("Viewing United States policy map.");
        window.requestAnimationFrame(() => levelHeadingRef.current?.focus());
    }

    function showCounties() {
        beginNavigation();
        setSelectedCounty(null);
        setSelectedMunicipality(null);
        setMunicipalitySearch("");
        setMapTransform({ scale: 1, x: 0, y: 0 });
        setScreenReaderAnnouncement(`Viewing all counties in ${stateName}.`);
        window.requestAnimationFrame(() => backButtonRef.current?.focus());
    }

    function goBack() {
        if (selectedMunicipality) {
            beginNavigation();
            setSelectedMunicipality(null);
            setScreenReaderAnnouncement(`Cleared local area selection. Viewing ${selectedCounty ? formatCountyLabel(selectedCounty.properties.name) : "county"}.`);
            return;
        }
        if (selectedCounty) {
            showCounties();
            return;
        }
        showAllStates();
    }

    function projectPin(place: MapFeature) {
        const projectedX = Number(place.properties.pin_x);
        const projectedY = Number(place.properties.pin_y);
        const longitude = Number(place.properties.pin_lon);
        const latitude = Number(place.properties.pin_lat);
        const location = Number.isFinite(projectedX) && Number.isFinite(projectedY)
            ? ([projectedX, projectedY] as [number, number])
            : Number.isFinite(longitude) && Number.isFinite(latitude)
                ? ([longitude, latitude] as [number, number])
                : getFeatureCenter(place);
        return project(location);
    }

    function zoomMap(factor: number, clientX?: number, clientY?: number) {
        const bounds = mapStageRef.current?.getBoundingClientRect();
        const anchorX = bounds && clientX !== undefined
            ? ((clientX - bounds.left) * mapWidth) / bounds.width
            : mapWidth / 2;
        const anchorY = bounds && clientY !== undefined
            ? ((clientY - bounds.top) * mapHeight) / bounds.height
            : mapHeight / 2;

        setMapTransform((current) => {
            const minScale = current.scale < 1 ? defaultUsScale : 1;
            const scale = Math.min(14, Math.max(minScale, current.scale * factor));
            const ratio = scale / current.scale;
            return {
                scale,
                x: anchorX - (anchorX - current.x) * ratio,
                y: anchorY - (anchorY - current.y) * ratio,
            };
        });
    }

    function panMap(directionX: number, directionY: number) {
        setMapTransform((current) => ({
            ...current,
            x: current.x - directionX * panStep,
            y: current.y - directionY * panStep,
        }));
    }

    function handleMapKeyDown(event: ReactKeyboardEvent<SVGSVGElement>) {
        if (event.ctrlKey || event.metaKey || event.altKey) {
            return;
        }

        switch (event.key) {
            case "ArrowUp":
                panMap(0, -1);
                break;
            case "ArrowDown":
                panMap(0, 1);
                break;
            case "ArrowLeft":
                panMap(-1, 0);
                break;
            case "ArrowRight":
                panMap(1, 0);
                break;
            case "+":
            case "=":
                zoomMap(1.4);
                break;
            case "-":
            case "_":
                zoomMap(1 / 1.4);
                break;
            default:
                return;
        }
        event.preventDefault();
    }

    function handlePointerDown(event: PointerEvent<SVGSVGElement>) {
        if (event.button !== 0) {
            return;
        }
        dragStart.current = {
            pointerId: event.pointerId,
            clientX: event.clientX,
            clientY: event.clientY,
            x: mapTransform.x,
            y: mapTransform.y,
            moved: false,
        };
    }

    function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
        const start = dragStart.current;
        if (!start || start.pointerId !== event.pointerId) {
            return;
        }

        const distanceX = event.clientX - start.clientX;
        const distanceY = event.clientY - start.clientY;
        if (!start.moved && Math.abs(distanceX) + Math.abs(distanceY) > 4) {
            start.moved = true;
            setIsDragging(true);
            setAreaTooltip(null);
            event.currentTarget.setPointerCapture(event.pointerId);
        }

        const bounds = event.currentTarget.getBoundingClientRect();
        setMapTransform((current) => ({
            ...current,
            x: start.x + (distanceX * mapWidth) / bounds.width,
            y: start.y + (distanceY * mapHeight) / bounds.height,
        }));
    }

    function handlePointerUp(event: PointerEvent<SVGSVGElement>) {
        if (dragStart.current?.pointerId !== event.pointerId) {
            return;
        }
        suppressClick.current = dragStart.current.moved;
        dragStart.current = null;
        setIsDragging(false);
    }

    async function toggleFullscreen() {
        if (!mapAppRef.current) {
            return;
        }
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
            } else {
                await mapAppRef.current.requestFullscreen();
            }
        } catch {
            setSummaryErrorMessage("Fullscreen mode is unavailable in this browser.");
        }
    }

    const activeDetailCount = selectedMunicipality
        ? selectedMunicipalityPolicyCount
        : selectedCountyPolicyCount;
    const captionContent = (
        <p className={styles.mapCaption}>
            {level === "states"
                ? "Select any shaded state to view its MongoDB policy records."
                    : level === "counties"
                        ? hasLocalBoundaries
                            ? `${stateName}: county fill combines database policies with fictional demo samples so the heat bands can be previewed.`
                        : `${stateName}: showing live state policies from MongoDB (county boundaries not yet mapped).`
                    : `${stateName} · ${formatCountyLabel(selectedCounty?.properties.name ?? "")}: showing local policies from MongoDB.`}
        </p>
    );

    const legendContent = (
        <div
            aria-label="Policy count legend"
            className={styles.mapLegend}
            role="region"
        >
            <p className="font-semibold text-darkest-green">
                {level === "states"
                    ? "Database policies by state"
                    : "County heat map (database + demo)"}
            </p>
            {level === "states" ? (
                <>
                    <ul className="mt-2 grid grid-cols-4 gap-1 text-center">
                        {stateHeatBins.map((bin) => (
                            <li className="flex flex-col items-center gap-1" key={bin.label}>
                                <span aria-hidden="true" className={`h-3 w-full border border-darkest-green ${bin.swatch}`} />
                                <span>{bin.label}</span>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-2">Hover over or focus a state to see its MongoDB policy count.</p>
                </>
            ) : (
                <>
                    <ul className="mt-2 grid grid-cols-4 gap-1 text-center">
                        {localHeatBins.map((bin) => (
                            <li className="flex flex-col items-center gap-1" key={bin.label}>
                                <span aria-hidden="true" className={`h-3 w-full border border-darkest-green ${bin.swatch}`} />
                                <span>{bin.label}</span>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-2">County fill uses database policies plus fictional demo samples to preview the count bands. County labels and details show both counts separately. Pin color and size show database policy counts. Hover over or focus any county or pin for details.</p>
                </>
            )}
        </div>
    );

    return (
        <section
            aria-label="Explore Policies by Place"
            className={`${styles.mapApp} ${isFullscreen ? "h-screen w-screen min-h-0 max-w-none gap-4 rounded-none p-4" : ""}`}
            ref={mapAppRef}
        >
            <div aria-atomic="true" aria-live="polite" className="sr-only">
                {screenReaderAnnouncement}
            </div>

            <aside
                aria-label="Location and policy navigation"
                className={`${styles.sidebar} transition-opacity duration-200 ease-out ${isSidebarVisible ? "opacity-100" : "opacity-0"}`}
            >
                <header className={styles.sidebarHeader}>
                    <h2 className="text-xl font-bold text-darkest-green">Explore Policies by Place</h2>
                    <p className="mt-1 text-sm leading-6 text-gray-700">Browse federal, state, county, and municipality records from MongoDB.</p>
                </header>

                {level !== "states" && (
                    <button className={styles.backButton} onClick={goBack} ref={backButtonRef} type="button">
                        <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19 3 12l7-7M3 12h18" />
                        </svg>
                        {selectedMunicipality
                            ? "Back to local areas"
                            : selectedCounty
                                ? "Back to counties"
                                : "Back to states"}
                    </button>
                )}

                <div className={styles.locationIntro}>
                    <h3 className="font-semibold text-darkest-green outline-none" ref={levelHeadingRef} tabIndex={-1}>
                        {level === "states"
                            ? "Choose a state or federal scope"
                            : level === "counties"
                                ? stateName
                                : formatCountyLabel(selectedCounty?.properties.name ?? "")}
                    </h3>
                    <p className="mt-1 text-sm leading-5 text-gray-700">
                        {level === "states"
                                ? "Shaded states have live policy records in MongoDB. New Jersey and California also show local records when available."
                            : level === "counties"
                                ? hasLocalBoundaries
                                        ? "Browse live state policies below, or select a county/pin to inspect matching local policies."
                                    : "Browse live state policies from MongoDB below."
                                    : `Browse local database policy pins in ${formatCountyLabel(selectedCounty?.properties.name ?? "")}.`}
                    </p>
                </div>

                {level === "states" && (
                    <div className={styles.locationList}>
                        {federalPolicyCount > 0 && (
                            <details className="mb-3 rounded-lg border border-lightest-green bg-background p-3">
                                <summary className="cursor-pointer rounded font-semibold text-darkest-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-darkest-green">
                                    Federal policies ({federalPolicyCount})
                                </summary>
                                <div className="mt-2 flex max-h-56 flex-col gap-2 overflow-y-auto overscroll-contain">
                                    {federalPolicies.map((policy, index) => {
                                        const sourceUrl = getPolicySourceUrl(policy);
                                        const displayTitle = getPolicyDisplayTitle(policy);
                                        return (
                                            <a
                                                className="rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-darkest-green transition hover:bg-lightest-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-darkest-green"
                                                href={sourceUrl || undefined}
                                                key={policy.policy_id ?? policy._id ?? `fed-${index}`}
                                                rel="noreferrer"
                                                target={sourceUrl ? "_blank" : undefined}
                                            >
                                                <span className="block font-medium">
                                                    {displayTitle || "Untitled federal policy"}
                                                    {sourceUrl && <span className="sr-only"> (opens in a new tab)</span>}
                                                </span>
                                                {policy.status && <span className="mt-1 block text-xs text-gray-700">{policy.status}</span>}
                                            </a>
                                        );
                                    })}
                                </div>
                            </details>
                        )}

                        <h4 className="mb-1 text-sm font-semibold text-darkest-green">
                            States with database policies ({explorableStates.length})
                        </h4>
                        <label className="sr-only" htmlFor="state-filter-search">Find a state</label>
                        <input
                            className={styles.listSearch}
                            id="state-filter-search"
                            onChange={(event) => setStateSearch(event.target.value)}
                            placeholder="Find a state"
                            type="search"
                            value={stateSearch}
                        />
                        {explorableStates.map((state) => {
                            const id = state.properties.id;
                            const count = policyCounts[id] ?? 0;
                            const hasLocal = statesWithLocalBoundaries.has(id);
                            return (
                                <button
                                    className={styles.locationCard}
                                    key={id}
                                    onClick={() => void openState(id, state.properties.name)}
                                    type="button"
                                >
                                    <span className={styles.locationName}>{state.properties.name}</span>
                                    <span className={styles.locationHint}>
                                        {count} {count === 1 ? "database policy" : "database policies"}
                                        {hasLocal ? " · Local boundaries available" : ""}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}

                {level === "counties" && (
                    <div className={styles.locationList}>
                        <div className="relative mb-2">
                            <label className="mb-2 block text-sm font-medium text-darkest-green" htmlFor="state-policy-search">
                                Search {stateName} policies by title
                            </label>
                            <input
                                aria-activedescendant={activeStatePolicySuggestion >= 0 ? `state-policy-suggestion-${activeStatePolicySuggestion}` : undefined}
                                aria-autocomplete="list"
                                aria-controls="state-policy-suggestions"
                                aria-expanded={isStatePolicyAutocompleteOpen && statePolicySuggestions.length > 0}
                                autoComplete="off"
                                className={styles.listSearch}
                                id="state-policy-search"
                                onBlur={() => setIsStatePolicyAutocompleteOpen(false)}
                                onChange={(event) => {
                                    setStatePolicySearch(event.target.value);
                                    setActiveStatePolicySuggestion(-1);
                                    setIsStatePolicyAutocompleteOpen(true);
                                }}
                                onFocus={() => setIsStatePolicyAutocompleteOpen(true)}
                                onKeyDown={(event) => {
                                    if (!isStatePolicyAutocompleteOpen || statePolicySuggestions.length === 0) {
                                        return;
                                    }

                                    if (event.key === "ArrowDown") {
                                        event.preventDefault();
                                        setActiveStatePolicySuggestion((current) => (current + 1) % statePolicySuggestions.length);
                                    } else if (event.key === "ArrowUp") {
                                        event.preventDefault();
                                        setActiveStatePolicySuggestion((current) =>
                                            current <= 0 ? statePolicySuggestions.length - 1 : current - 1,
                                        );
                                    } else if (event.key === "Enter" && activeStatePolicySuggestion >= 0) {
                                        event.preventDefault();
                                        setStatePolicySearch(statePolicySuggestions[activeStatePolicySuggestion]);
                                        setIsStatePolicyAutocompleteOpen(false);
                                    } else if (event.key === "Escape") {
                                        setIsStatePolicyAutocompleteOpen(false);
                                    }
                                }}
                                placeholder="Search state policy titles"
                                role="combobox"
                                spellCheck={false}
                                type="search"
                                value={statePolicySearch}
                            />
                            {isStatePolicyAutocompleteOpen && statePolicySuggestions.length > 0 && (
                                <ul
                                    aria-label="State policy title suggestions"
                                    className="absolute left-0 top-full z-20 max-h-64 w-full overflow-y-auto rounded-lg border border-lightest-green bg-white py-1 shadow-lg"
                                    id="state-policy-suggestions"
                                    role="listbox"
                                >
                                    {statePolicySuggestions.map((title, index) => (
                                        <li key={title} role="presentation">
                                            <button
                                                aria-selected={activeStatePolicySuggestion === index}
                                                className={`w-full px-3 py-2 text-left text-sm text-gray-800 hover:bg-lightest-green focus-visible:bg-lightest-green focus-visible:outline-none ${activeStatePolicySuggestion === index ? "bg-lightest-green" : ""}`}
                                                id={`state-policy-suggestion-${index}`}
                                                onClick={() => {
                                                    setStatePolicySearch(title);
                                                    setIsStatePolicyAutocompleteOpen(false);
                                                    setActiveStatePolicySuggestion(-1);
                                                }}
                                                onMouseDown={(event) => event.preventDefault()}
                                                role="option"
                                                type="button"
                                            >
                                                {title}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>

                        <details className="mb-3 border-b border-lightest-green pb-3" open>
                            <summary className="cursor-pointer rounded font-semibold text-darkest-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-darkest-green">
                                Database policies ({statePolicySearch.trim() ? filteredStatePolicies.length : statePolicies.length})
                            </summary>
                            <div className="mt-2 flex max-h-64 flex-col gap-2 overflow-y-auto overscroll-contain">
                                {filteredStatePolicies.length === 0 && !policyErrorMessage && (
                                    <p className="text-sm text-gray-700">
                                        {isLoading
                                            ? "Loading state policies..."
                                            : statePolicySearch.trim()
                                                ? "No state policies match this title."
                                                : "No policies in MongoDB match this state."}
                                    </p>
                                )}
                                {filteredStatePolicies.map((policy, index) => {
                                    const sourceUrl = getPolicySourceUrl(policy);
                                    const displayTitle = getPolicyDisplayTitle(policy);

                                    return (
                                        <a
                                            className="rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-darkest-green transition hover:bg-lightest-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-darkest-green"
                                            href={sourceUrl || undefined}
                                            key={policy.policy_id ?? policy._id ?? `${policy.title}-${index}`}
                                            rel="noreferrer"
                                            target={sourceUrl ? "_blank" : undefined}
                                        >
                                            <span className="block font-medium">
                                                {displayTitle || "Untitled policy"}
                                                {sourceUrl && <span className="sr-only"> (opens in a new tab)</span>}
                                            </span>
                                            {policy.status && <span className="mt-1 block text-xs text-gray-700">{policy.status}</span>}
                                        </a>
                                    );
                                })}
                            </div>
                        </details>

                        <h4 className="mb-2 text-sm font-semibold text-darkest-green">Counties ({counties.length})</h4>
                        {counties.length > 0 ? (
                            <>
                                <label className="sr-only" htmlFor="county-filter-search">Find a county</label>
                                <input
                                    className={styles.listSearch}
                                    id="county-filter-search"
                                    onChange={(event) => setCountySearch(event.target.value)}
                                    placeholder="Find a county"
                                    type="search"
                                    value={countySearch}
                                />
                                {filteredCounties.map((county) => {
                                    const count = countyPolicyCounts[county.properties.id] ?? 0;
                                    const demoCount = demoPoliciesByCounty[county.properties.id]?.length ?? 0;
                                    return (
                                        <button
                                            className={styles.locationCard}
                                            key={county.properties.id}
                                            onClick={() => openCounty(county)}
                                            type="button"
                                        >
                                            <span className={styles.locationName}>{county.properties.name}</span>
                                            <span className={styles.locationHint}>
                                                {count} {count === 1 ? "database policy" : "database policies"}
                                                {demoCount > 0 && ` · ${demoCount} demo sample${demoCount === 1 ? "" : "s"}`}
                                                {" · View local areas"}
                                            </span>
                                        </button>
                                    );
                                })}
                            </>
                        ) : (
                            <p className="rounded-lg bg-background p-3 text-sm leading-5 text-gray-700">
                                Detailed county boundaries are not yet mapped for {stateName}. All live state policies from MongoDB are listed above.
                            </p>
                        )}
                    </div>
                )}

                {level === "municipalities" && (
                    <div className={styles.municipalityList}>
                        <h4 className="mb-2 text-sm font-semibold text-darkest-green">Local areas ({filteredMunicipalities.length})</h4>
                        <label className="sr-only" htmlFor="municipality-filter-search">Find a local area</label>
                        <input
                            className={styles.listSearch}
                            id="municipality-filter-search"
                            onChange={(event) => setMunicipalitySearch(event.target.value)}
                            placeholder="Find a local area"
                            type="search"
                            value={municipalitySearch}
                        />
                        {filteredMunicipalities.map((place) => {
                            const count = municipalityPolicyCounts[place.properties.id] ?? 0;
                            const demoCount = municipalityDemoPolicies[place.properties.id]?.length ?? 0;
                            const isSelected = selectedMunicipality?.properties.id === place.properties.id;
                            return (
                                <button
                                    aria-pressed={isSelected}
                                    className={`${styles.locationCard} ${isSelected ? styles.activeLocation : ""}`}
                                    key={place.properties.id}
                                    onClick={() => openMunicipality(place)}
                                    type="button"
                                >
                                    <span className={styles.locationName}>{place.properties.name}</span>
                                    <span className={styles.locationHint}>
                                        {count} {count === 1 ? "database policy" : "database policies"}
                                        {demoCount > 0 && ` · ${demoCount} demo sample${demoCount === 1 ? "" : "s"}`}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}

                {(selectedCounty || selectedMunicipality) && (
                    <section aria-live="polite" className={styles.placeDetails}>
                        <h4 className="font-semibold text-darkest-green">{selectedMunicipality ? "Pin details" : "County details"}</h4>
                        <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-gray-700">
                            <dt>State</dt><dd className="font-medium text-gray-900">{stateName}</dd>
                            {selectedCounty && <><dt>County</dt><dd className="font-medium text-gray-900">{selectedCounty.properties.name}</dd></>}
                            {selectedMunicipality && <><dt>Local area</dt><dd className="font-medium text-gray-900">{selectedMunicipality.properties.name}</dd></>}
                            <dt>Boundary ID</dt><dd className="font-medium text-gray-900">{(selectedMunicipality ?? selectedCounty)?.properties.id}</dd>
                            <dt>Database policies</dt>
                            <dd className="font-medium text-gray-900">{activeDetailCount}</dd>
                        </dl>

                        {activeRealLocalPolicies.length > 0 && (
                            <div className="mt-3">
                                <h5 className="font-semibold text-darkest-green">Database policies</h5>
                                <ul className="mt-1 space-y-1">
                                    {activeRealLocalPolicies.map((policy, index) => {
                                        const sourceUrl = getPolicySourceUrl(policy);
                                        const title = getPolicyDisplayTitle(policy) || "Untitled policy";
                                        return (
                                            <li key={policy.policy_id ?? policy._id ?? `${title}-${index}`}>
                                                {sourceUrl ? (
                                                    <a
                                                        className="text-darker-green underline hover:text-darkest-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-darkest-green"
                                                        href={sourceUrl}
                                                        rel="noreferrer"
                                                        target="_blank"
                                                    >
                                                        {title}
                                                        <span className="sr-only"> (opens in a new tab)</span>
                                                    </a>
                                                ) : (
                                                    <span>{title}</span>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}

                        {selectedDemoPolicies.length > 0 && (
                            <div className="mt-3 rounded-lg border border-amber-700 bg-amber-50 p-3">
                                <h5 className="font-semibold text-amber-950">Demo samples — fictional, not real laws</h5>
                                <p className="mt-1 text-xs leading-5 text-amber-950">
                                    These examples are not database records and are not enacted policies.
                                </p>
                                <ul className="mt-2 space-y-2 text-amber-950">
                                    {selectedDemoPolicies.map((policy) => (
                                        <li key={policy.title}>
                                            <span className="block font-medium">{policy.title}</span>
                                            <span className="block text-xs leading-5">{policy.description}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        {selectedMunicipality && (
                            <Link className={styles.searchNavButton} href={pinSearchHref}>
                                <span>Search policies in {selectedMunicipality.properties.name}</span>
                                <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0-7 7m7-7H3" />
                                </svg>
                            </Link>
                        )}
                        {activeRealLocalPolicies.length === 0 && selectedDemoPolicies.length === 0 && (
                            <p className="mt-3 text-xs leading-5 text-gray-700">No matching local policies are recorded in MongoDB.</p>
                        )}
                    </section>
                )}

                {(policyErrorMessage || summaryErrorMessage) && (
                    <p className="mt-3 text-sm text-darkest-green" role="status">{policyErrorMessage || summaryErrorMessage}</p>
                )}

                <p className={styles.sidebarFooter} id="map-keyboard-instructions">
                    Zoom with the + and − buttons or by holding Ctrl (⌘ on Mac) while scrolling. Pan by dragging, with the arrow buttons, or with the arrow keys while the map is focused.
                </p>
            </aside>

            <div className={styles.mapPane}>
                {/* Above-map caption on mobile / 400% zoom so nothing overlaps */}
                <div className="sm:hidden">
                    {captionContent}
                </div>

                <div
                    className={styles.mapStage}
                    onPointerLeave={scheduleTooltipClose}
                    ref={mapStageRef}
                >
                    <svg
                        aria-describedby="map-keyboard-instructions"
                        aria-label={mapAriaLabel}
                        className={`${styles.mapSvg} ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
                        onClickCapture={(event) => {
                            if (suppressClick.current) {
                                event.preventDefault();
                                event.stopPropagation();
                                suppressClick.current = false;
                            }
                        }}
                        onDoubleClick={(event) => zoomMap(1.5, event.clientX, event.clientY)}
                        onKeyDown={handleMapKeyDown}
                        onPointerCancel={handlePointerUp}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        ref={mapSvgRef}
                        role="application"
                        tabIndex={0}
                        viewBox={`0 0 ${mapWidth} ${mapHeight}`}
                    >
                        <g
                            transform={`translate(${mapTransform.x} ${mapTransform.y}) scale(${mapTransform.scale})`}
                            className={isDragging ? "" : "transition-transform duration-200 ease-out"}
                        >
                            {level === "states" && projectionFeatures.map((state) => {
                                const id = state.properties.id;
                                const count = policyCounts[id] ?? 0;
                                const isAvailable = count > 0 || statesWithLocalBoundaries.has(id);
                                const stateNameForFeature = state.properties.name;
                                const activateState = { kind: "state", id } as const;
                                const unit = count === 1 ? "database policy" : "database policies";
                                const bin = getStateHeatBin(count);

                                if (!isAvailable) {
                                    return (
                                        <path
                                            aria-label={`${stateNameForFeature}: 0 database policies`}
                                            className={styles.unavailableArea}
                                            d={getFeaturePath(state, project)}
                                            key={id}
                                            onMouseEnter={() => {
                                                setUnavailableStateName(stateNameForFeature);
                                                setAreaTooltip(null);
                                            }}
                                            onMouseLeave={() => setUnavailableStateName(null)}
                                            vectorEffect="non-scaling-stroke"
                                        >
                                            <title>{stateNameForFeature}: 0 database policies</title>
                                        </path>
                                    );
                                }

                                return (
                                    <path
                                        aria-label={`${stateNameForFeature}: ${count} ${unit}. Activate to explore`}
                                        className={`${styles.availableArea} ${bin.fill}`}
                                        d={getFeaturePath(state, project)}
                                        key={id}
                                        onBlur={() => {
                                            setActiveArea(null);
                                            setAreaTooltip(null);
                                        }}
                                        onClick={() => void openState(id, stateNameForFeature)}
                                        onFocus={() => {
                                            setActiveArea(activateState);
                                            const [cx, cy] = project(getFeatureCenter(state));
                                            showSvgPointTooltip(cx, cy, stateNameForFeature, count, unit);
                                        }}
                                        onKeyDown={onActivateKey(() => void openState(id, stateNameForFeature))}
                                        onPointerEnter={(event) => {
                                            setActiveArea(activateState);
                                            showPointerTooltip(event, stateNameForFeature, count, unit);
                                        }}
                                        onPointerLeave={() => {
                                            setActiveArea(null);
                                            scheduleTooltipClose();
                                        }}
                                        onPointerMove={(event) => showPointerTooltip(event, stateNameForFeature, count, unit)}
                                        role="button"
                                        tabIndex={0}
                                        vectorEffect="non-scaling-stroke"
                                    >
                                        <title>{stateNameForFeature}: {count} {unit} · select to explore</title>
                                    </path>
                                );
                            })}

                            {level === "states" && projectionFeatures.map((state) => (
                                <path
                                    aria-hidden="true"
                                    className={styles.outerBoundary}
                                    d={getFeaturePath(state, project)}
                                    key={`outer-state-${state.properties.id}`}
                                    vectorEffect="non-scaling-stroke"
                                />
                            ))}

                            {level !== "states" && (selectedCounty ? [selectedCounty] : counties).map((county) => {
                                const count = countyPolicyCounts[county.properties.id] ?? 0;
                                const demoCount = demoPoliciesByCounty[county.properties.id]?.length ?? 0;
                                const heatCount = count + demoCount;
                                const activateCounty = { kind: "county", id: county.properties.id } as const;
                                const unit = `${count === 1 ? "database policy" : "database policies"}${demoCount > 0 ? ` · ${demoCount} demo sample${demoCount === 1 ? "" : "s"}` : ""}`;
                                const countyLabel = formatCountyLabel(county.properties.name);
                                return (
                                    <path
                                        aria-label={selectedCounty
                                            ? `${countyLabel}: ${count} ${unit}`
                                            : `${countyLabel}: ${count} ${unit}. Activate to explore`}
                                        className={`${styles.availableArea} ${getLocalHeatBin(heatCount).fill}`}
                                        d={getFeaturePath(county, project)}
                                        key={county.properties.id}
                                        onBlur={() => {
                                            setActiveArea(null);
                                            setAreaTooltip(null);
                                        }}
                                        onClick={() => {
                                            if (!selectedCounty) {
                                                openCounty(county);
                                            }
                                        }}
                                        onFocus={() => {
                                            if (!selectedCounty) {
                                                setActiveArea(activateCounty);
                                                const [cx, cy] = project(getFeatureCenter(county));
                                                showSvgPointTooltip(cx, cy, countyLabel, count, unit);
                                            }
                                        }}
                                        onKeyDown={selectedCounty ? undefined : onActivateKey(() => openCounty(county))}
                                        onPointerEnter={(event) => {
                                            if (!selectedCounty) {
                                                setActiveArea(activateCounty);
                                            }
                                            showPointerTooltip(event, countyLabel, count, unit);
                                        }}
                                        onPointerLeave={() => {
                                            setActiveArea(null);
                                            scheduleTooltipClose();
                                        }}
                                        onPointerMove={(event) => showPointerTooltip(event, countyLabel, count, unit)}
                                        role={selectedCounty ? undefined : "button"}
                                        tabIndex={selectedCounty ? -1 : 0}
                                        vectorEffect="non-scaling-stroke"
                                    >
                                        <title>{countyLabel}: {count} {unit}{selectedCounty ? "" : " · select to explore"}</title>
                                    </path>
                                );
                            })}

                            {level !== "states" && (selectedCounty ? [selectedCounty] : counties).map((county) => (
                                <path
                                    aria-hidden="true"
                                    className={styles.outerBoundary}
                                    d={getFeaturePath(county, project)}
                                    key={`outer-county-${county.properties.id}`}
                                    vectorEffect="non-scaling-stroke"
                                />
                            ))}

                            {/* High-contrast two-tone shape-hugging border (white halo + black inner stroke) for hovered/focused shapes */}
                            {outlinedFeature && (
                                <>
                                    <path
                                        aria-hidden="true"
                                        className="pointer-events-none fill-none stroke-white stroke-[4.5]"
                                        d={getFeaturePath(outlinedFeature, project)}
                                        vectorEffect="non-scaling-stroke"
                                    />
                                    <path
                                        aria-hidden="true"
                                        className="pointer-events-none fill-none stroke-black stroke-[2.25]"
                                        d={getFeaturePath(outlinedFeature, project)}
                                        vectorEffect="non-scaling-stroke"
                                    />
                                </>
                            )}

                            {pins.map((place) => {
                                const [x, y] = projectPin(place);
                                const isSelected = selectedMunicipality?.properties.id === place.properties.id;
                                const isActive = activeArea?.kind === "pin" && activeArea.id === place.properties.id;
                                const isHighlighted = isSelected || isActive;
                                const count = municipalityPolicyCounts[place.properties.id] ?? 0;
                                const demoCount = municipalityDemoPolicies[place.properties.id]?.length ?? 0;
                                const unit = `${count === 1 ? "database policy" : "database policies"}${demoCount > 0 ? ` · ${demoCount} demo sample${demoCount === 1 ? "" : "s"}` : ""}`;
                                const bin = getLocalHeatBin(count);
                                const baseSize = 4.5 + localHeatBins.indexOf(bin);
                                const size = isHighlighted ? baseSize + 2.5 : baseSize;
                                const pinPath = `M0,${size * 1.5} C-${size / 2},${size * 0.7} -${size},-${size / 4} -${size},-${size} A${size},${size} 0 1 1 ${size},-${size} C${size},-${size / 4} ${size / 2},${size * 0.7} 0,${size * 1.5} Z`;
                                const activatePin = { kind: "pin", id: place.properties.id } as const;
                                return (
                                    <g
                                        aria-label={`${place.properties.name}: ${count} ${unit}. Activate to view details`}
                                        aria-pressed={isSelected}
                                        className="cursor-pointer outline-none focus:outline-none focus-visible:outline-none"
                                        key={place.properties.id}
                                        onBlur={() => {
                                            setActiveArea(null);
                                            setAreaTooltip(null);
                                        }}
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            openMunicipality(place);
                                        }}
                                        onFocus={() => {
                                            setActiveArea(activatePin);
                                            showSvgPointTooltip(x, y, place.properties.name, count, unit);
                                        }}
                                        onKeyDown={onActivateKey(() => openMunicipality(place))}
                                        onPointerEnter={(event) => {
                                            setActiveArea(activatePin);
                                            showPointerTooltip(event, place.properties.name, count, unit);
                                        }}
                                        onPointerLeave={() => {
                                            setActiveArea(null);
                                            scheduleTooltipClose();
                                        }}
                                        onPointerMove={(event) => showPointerTooltip(event, place.properties.name, count, unit)}
                                        role="button"
                                        tabIndex={0}
                                        transform={`translate(${x} ${y}) scale(${1 / mapTransform.scale})`}
                                    >
                                        {isHighlighted && (
                                            <path
                                                aria-hidden="true"
                                                className="pointer-events-none fill-none stroke-white stroke-[4.5]"
                                                d={pinPath}
                                                vectorEffect="non-scaling-stroke"
                                            />
                                        )}
                                        <path
                                            d={pinPath}
                                            className={`${bin.fill} ${isHighlighted ? "stroke-black stroke-[2.25]" : "stroke-darkest-green stroke-1"}`}
                                            vectorEffect="non-scaling-stroke"
                                        />
                                        <circle className="fill-white" cx="0" cy={-size} r={size / 3} />
                                        <title>{place.properties.name}: {count} {unit} · select to explore</title>
                                    </g>
                                );
                            })}
                        </g>
                    </svg>

                    {areaTooltip && !isDragging && (
                        <div
                            className={styles.hoverTooltip}
                            onPointerEnter={() => {
                                clearTooltipTimer();
                                isTooltipHoveredRef.current = true;
                            }}
                            onPointerLeave={() => {
                                isTooltipHoveredRef.current = false;
                                setAreaTooltip(null);
                            }}
                            role="tooltip"
                            style={{ left: `${areaTooltip.x}px`, top: `${areaTooltip.y}px` }}
                        >
                            <span className="font-semibold">{areaTooltip.name}:</span>{" "}
                            <span>{areaTooltip.count} {areaTooltip.unit}</span>
                        </div>
                    )}

                    {/* Caption stays anchored in the top-left of the map stage on desktop */}
                    <div className="hidden sm:block">
                        {captionContent}
                    </div>

                    {level === "states" && unavailableStateName && (
                        <p className={styles.mapHoverNotice} role="status">
                            {unavailableStateName} currently has 0 policies in the database.
                        </p>
                    )}

                    {level === "counties" && counties.length === 0 && (
                        <p className="absolute inset-x-8 top-1/2 -translate-y-1/2 rounded-lg bg-white p-5 text-center text-sm text-gray-700 shadow-sm">
                            County boundary shapes are not yet mapped for {stateName}. All live state policies from MongoDB are listed in the sidebar.
                        </p>
                    )}

                    {selectedCounty && pins.length === 0 && (
                        <p className="absolute inset-x-8 top-1/2 -translate-y-1/2 rounded-lg bg-white p-5 text-center text-sm text-gray-700 shadow-sm">
                            No local policy pins are recorded for {formatCountyLabel(selectedCounty.properties.name)} yet.
                        </p>
                    )}

                    {/* Single legend element: anchored bottom-left on desktop, flows below map on narrow/zoomed screens */}
                    <div className="hidden sm:block">
                        {legendContent}
                    </div>

                    <div aria-label="Map controls" className={styles.controlGroup} role="group">
                        <button aria-label="Zoom in" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => zoomMap(1.4)} title="Zoom in" type="button">+</button>
                        <button aria-label="Zoom out" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => zoomMap(1 / 1.4)} title="Zoom out" type="button">−</button>
                        <button aria-label="Pan up" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(0, -1)} title="Pan up" type="button">↑</button>
                        <button aria-label="Pan down" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(0, 1)} title="Pan down" type="button">↓</button>
                        <button aria-label="Pan left" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(-1, 0)} title="Pan left" type="button">←</button>
                        <button aria-label="Pan right" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(1, 0)} title="Pan right" type="button">→</button>
                        <button className={`${styles.controlButton} ${styles.resetControl}`} onClick={() => setMapTransform(level === "states" ? defaultUsTransform : { scale: 1, x: 0, y: 0 })} title="Reset map position and zoom" type="button">Reset</button>
                        <button
                            aria-label={isFullscreen ? "Exit fullscreen" : "View map fullscreen"}
                            aria-pressed={isFullscreen}
                            className={`${styles.controlButton} ${styles.fullscreenControl}`}
                            onClick={() => void toggleFullscreen()}
                            title={isFullscreen ? "Exit fullscreen" : "View map fullscreen"}
                            type="button"
                        >
                            <svg aria-hidden="true" className="mx-auto h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                                {isFullscreen ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 3v6H3m18-6v6h-6M3 15h6v6m6 0v-6h6" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3" />
                                )}
                            </svg>
                        </button>
                    </div>

                    {(isLoading || errorMessage) && (
                        <p className={styles.mapMessage} role={errorMessage ? "alert" : "status"}>
                            {errorMessage || "Loading map boundaries..."}
                        </p>
                    )}
                </div>

                <div className="sm:hidden">
                    {legendContent}
                </div>
            </div>
        </section>
    );
}
