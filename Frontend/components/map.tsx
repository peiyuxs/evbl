'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import {
    createMapProjection,
    getFeatureCenter,
    getFeaturePath,
    type MapFeature,
    type MapFeatureCollection,
} from "@/lib/legalMap";
import { getPolicySourceUrl } from "@/lib/policySource";
import { getPolicyDisplayTitle } from "@/lib/policyTitle";
// DEMO-ONLY ADD-ON: disable via legalMapDemoData.ts when real local data is ready.
import {
    getCountyMunicipalityDemoCount,
    getCountyMunicipalityDemoPolicies,
    showCountyMunicipalityDemoData,
} from "@/lib/legalMapDemoData";

const stateNames: Record<string, string> = {
    NJ: "New Jersey",
    CA: "California",
};

const supportedStateIds = ["NJ", "CA"];
const mapWidth = 1000;
const mapHeight = 640;
const processedDataUrl = "/legal-map/processed";
const sourceDataUrl = "/legal-map/data";
const policySearchUrl = "/api/policies/search";
const mapSummaryUrl = "/api/policies/map-summary";
const policiesPerPage = 100;

const heatColors = ["fill-lightest-green", "fill-logo-green", "fill-darker-green", "fill-darkest-green"];
const heatSwatches = ["bg-lightest-green", "bg-logo-green", "bg-darker-green", "bg-darkest-green"];

const styles = {
    mapApp: "box-border flex min-h-screen w-full min-w-0 shrink-0 flex-col gap-5 overflow-hidden border border-lightest-green bg-white p-4 text-gray-800 shadow-sm md:h-screen md:flex-row md:p-6",
    sidebar: "flex min-h-0 w-full min-w-0 shrink-0 flex-col overflow-y-auto overscroll-contain rounded-xl border border-lightest-green bg-white p-5 shadow-sm md:w-80 lg:w-96",
    sidebarHeader: "mb-4 border-b border-lightest-green pb-4",
    backButton: "mb-3 inline-flex w-fit items-center gap-2 rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm font-semibold text-darker-green shadow-sm transition hover:border-logo-green hover:bg-lightest-green hover:text-darkest-green",
    locationIntro: "mb-3 border-b border-lightest-green pb-3",
    locationList: "flex max-h-64 min-h-0 flex-1 flex-col gap-2 overflow-y-auto md:max-h-none",
    municipalityList: "flex max-h-48 flex-none flex-col gap-2 overflow-y-auto",
    locationCard: "mb-1 flex w-full shrink-0 flex-col items-start gap-1 rounded-lg border border-lightest-green bg-background px-4 py-3 text-left transition hover:border-logo-green hover:bg-lightest-green",
    activeLocation: "border-logo-green bg-lightest-green",
    locationName: "font-semibold text-darkest-green",
    locationHint: "text-sm text-gray-600",
    listSearch: "mb-2 w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800 placeholder:text-gray-600",
    placeDetails: "mt-3 rounded-lg border border-lightest-green bg-background p-4 text-sm",
    demoNotice: "mb-3 rounded-lg border border-darkest-green bg-lightest-green px-3 py-3 text-xs leading-5 text-darkest-green",
    sidebarFooter: "mt-auto border-t border-lightest-green pt-3 text-xs leading-5 text-gray-600",
    mapPane: "min-h-96 min-w-0 flex-1",
    mapStage: "relative flex h-full min-h-96 flex-col overflow-auto rounded-xl border border-lightest-green bg-background shadow-sm",
    mapSvg: "block min-h-64 w-full flex-1 touch-pan-y md:touch-none",
    availableArea: "map-feature cursor-pointer stroke-darkest-green stroke-1 transition-colors",
    controlGroup: "flex flex-wrap gap-1 rounded-lg border border-lightest-green bg-white p-2",
    controlButton: "rounded-none bg-white font-medium text-darkest-green transition hover:bg-lightest-green",
    squareControl: "h-10 w-10 px-0 py-0 text-xl",
    resetControl: "h-10 min-w-20 px-3 py-0 text-sm",
    fullscreenControl: "h-10 w-10 px-0 py-0",
    mapCaption: "rounded-lg border border-lightest-green bg-white px-4 py-2 text-sm font-medium text-darkest-green shadow-sm",
    mapLegend: "w-full rounded-lg border border-lightest-green bg-white p-3 text-xs text-gray-600 shadow-sm",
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
};

type MapTransform = {
    scale: number;
    x: number;
    y: number;
};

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

async function getPoliciesForState(stateId: string, stateName: string): Promise<MapPolicy[]> {
    const criteria = {
        "jurisdiction.state": {
            $regex: `^(?:${stateId}|${stateName})$`,
            $options: "i",
        },
    };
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
            throw new Error(`Could not load ${stateName} policies (${response.status}).`);
        }

        const pagePolicies: unknown = await response.json();
        if (!Array.isArray(pagePolicies)) {
            throw new Error("The policy search API returned an unexpected response.");
        }

        policies.push(...pagePolicies as MapPolicy[]);
        if (pagePolicies.length < policiesPerPage) {
            return policies;
        }
        page += 1;
    }
}

function getHeatColorClass(count: number, maximum: number) {
    if (count <= 0) {
        return "fill-background";
    }

    const step = maximum > 0 ? Math.min(heatColors.length - 1, Math.floor((count / maximum) * heatColors.length)) : 0;
    return heatColors[step];
}

export function Map() {
    const [states, setStates] = useState<MapFeature[]>([]);
    const [counties, setCounties] = useState<MapFeature[]>([]);
    const [municipalities, setMunicipalities] = useState<MapFeature[]>([]);
    const [statePolicies, setStatePolicies] = useState<MapPolicy[]>([]);
    const [policyCounts, setPolicyCounts] = useState<Record<string, number>>({});
    const [selectedStateId, setSelectedStateId] = useState<string | null>(null);
    const [selectedCounty, setSelectedCounty] = useState<MapFeature | null>(null);
    const [selectedMunicipality, setSelectedMunicipality] = useState<MapFeature | null>(null);
    const [countySearch, setCountySearch] = useState("");
    const [municipalitySearch, setMunicipalitySearch] = useState("");
    const [statePolicySearch, setStatePolicySearch] = useState("");
    const [isStatePolicyAutocompleteOpen, setIsStatePolicyAutocompleteOpen] = useState(false);
    const [activeStatePolicySuggestion, setActiveStatePolicySuggestion] = useState(-1);
    const [mapTransform, setMapTransform] = useState<MapTransform>({ scale: 1, x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [policyErrorMessage, setPolicyErrorMessage] = useState("");
    const [summaryErrorMessage, setSummaryErrorMessage] = useState("");
    const mapAppRef = useRef<HTMLElementTagNameMap["section"] | null>(null);
    const mapStageRef = useRef<HTMLDivElement | null>(null);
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
    const isShowingDemoCounts = level !== "states" && hasLocalBoundaries && showCountyMunicipalityDemoData;
    const stateName = selectedStateId
        ? stateNames[selectedStateId] ?? states.find((state) => state.properties.id === selectedStateId)?.properties.name ?? selectedStateId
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

        async function loadPolicyCounts() {
            try {
                const response = await fetch(mapSummaryUrl, { cache: "no-store" });
                if (!response.ok) {
                    throw new Error("Could not load policy counts from the database.");
                }
                const result: PolicyMapSummary = await response.json();
                if (isActive) {
                    setPolicyCounts(result.counts ?? {});
                }
            } catch {
                if (isActive) {
                    setSummaryErrorMessage("Policy counts could not be loaded from the database.");
                }
            }
        }

        void loadMapBoundaries();
        void loadPolicyCounts();
        return () => {
            isActive = false;
        };
    }, []);

    useEffect(() => {
        function updateFullscreenState() {
            setIsFullscreen(document.fullscreenElement === mapAppRef.current);
        }
        document.addEventListener("fullscreenchange", updateFullscreenState);
        return () => document.removeEventListener("fullscreenchange", updateFullscreenState);
    }, []);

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

    const countyPolicyCounts = useMemo(() => {
        return Object.fromEntries(counties.map((county) => [
            county.properties.id,
            getCountyMunicipalityDemoCount(county.properties.id),
        ] as const));
    }, [counties]);

    const municipalityPolicyCounts = useMemo(() => {
        return Object.fromEntries(municipalities.map((place) => [
            place.properties.id,
            getCountyMunicipalityDemoCount(place.properties.id),
        ] as const));
    }, [municipalities]);

    const projectionFeatures = useMemo(() => level === "states"
        ? states.filter((state) => state.properties.id !== "AK" && state.properties.id !== "HI")
        : selectedCounty
            ? [selectedCounty]
            : counties, [level, states, selectedCounty, counties]);
    const project = useMemo(
        () => createMapProjection(projectionFeatures, mapWidth, mapHeight),
        [projectionFeatures],
    );

    const localAreas = selectedCounty
        ? allCountyMunicipalities
        : level === "counties"
            ? municipalities
            : [];
    const pins = localAreas.filter((place) => municipalityPolicyCounts[place.properties.id] > 0);
    const displayedPolicyCounts = level === "states"
        ? projectionFeatures.map((state) => policyCounts[state.properties.id] ?? 0)
        : selectedCounty
            ? pins.map((place) => municipalityPolicyCounts[place.properties.id] ?? 0)
            : [...Object.values(countyPolicyCounts), ...Object.values(municipalityPolicyCounts)];
    const maximumPolicyCount = Math.max(0, ...displayedPolicyCounts);
    const selectedCountyPolicyCount = selectedCounty
        ? countyPolicyCounts[selectedCounty.properties.id] ?? 0
        : 0;
    const selectedMunicipalityPolicyCount = selectedMunicipality
        ? municipalityPolicyCounts[selectedMunicipality.properties.id] ?? 0
        : 0;

    useEffect(() => {
        if (isStatePolicyAutocompleteOpen && activeStatePolicySuggestion >= 0 && activeStatePolicySuggestion < statePolicySuggestions.length) {
            document.getElementById(`state-policy-suggestion-${activeStatePolicySuggestion}`)?.scrollIntoView({ block: "nearest" });
        }
    }, [isStatePolicyAutocompleteOpen, activeStatePolicySuggestion, statePolicySuggestions.length]);

    const levelHeading = useRef<HTMLHeadingElement>(null);
    const moveFocusOnLevelChange = useRef(false);

    useLayoutEffect(() => {
        if (moveFocusOnLevelChange.current) {
            moveFocusOnLevelChange.current = false;
            levelHeading.current?.focus();
        }
    }, [level]);

    async function openState(stateId: string, selectedStateName: string) {
        const trigger = document.activeElement;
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

            if (supportedStateIds.includes(stateId)) {
                const [countyData, municipalityData] = await Promise.all([
                    getMapData(`${stateId}_counties.geojson`),
                    getMapData(`${stateId}_munis.geojson`),
                ]);
                stateCounties = countyData.features;
                stateMunicipalities = municipalityData.features;
            }

            setCounties(stateCounties);
            setMunicipalities(stateMunicipalities);
            moveFocusOnLevelChange.current = trigger === document.activeElement;
            setSelectedStateId(stateId);
            setSelectedCounty(null);
            setSelectedMunicipality(null);
            setMapTransform({ scale: 1, x: 0, y: 0 });

            try {
                setStatePolicies(await getPoliciesForState(stateId, selectedStateName));
            } catch {
                setPolicyErrorMessage("Policy data could not be loaded from the database.");
            }
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : `Could not load ${selectedStateName}.`);
        } finally {
            setIsLoading(false);
        }
    }

    function openCounty(county: MapFeature) {
        moveFocusOnLevelChange.current = true;
        setSelectedCounty(county);
        setSelectedMunicipality(null);
        setMunicipalitySearch("");
        setMapTransform({ scale: 1, x: 0, y: 0 });
    }

    function openMunicipality(place: MapFeature) {
        const county = counties.find((item) => item.properties.id === place.properties.county_id);
        if (!county) {
            return;
        }

        setSelectedCounty(county);
        moveFocusOnLevelChange.current = !selectedCounty;
        setSelectedMunicipality(place);
        setMunicipalitySearch("");
        setMapTransform({ scale: 1, x: 0, y: 0 });
    }

    function showAllStates() {
        setSelectedStateId(null);
        setSelectedCounty(null);
        setSelectedMunicipality(null);
        setStatePolicies([]);
        setCountySearch("");
        setMunicipalitySearch("");
        setErrorMessage("");
        setPolicyErrorMessage("");
        setMapTransform({ scale: 1, x: 0, y: 0 });
    }

    function showCounties() {
        setSelectedCounty(null);
        setSelectedMunicipality(null);
        setMunicipalitySearch("");
        setMapTransform({ scale: 1, x: 0, y: 0 });
    }

    function goBack() {
        if (selectedMunicipality) {
            setSelectedMunicipality(null);
            return;
        }

        moveFocusOnLevelChange.current = true;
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
            ? [projectedX, projectedY] as [number, number]
            : Number.isFinite(longitude) && Number.isFinite(latitude)
                ? [longitude, latitude] as [number, number]
                : getFeatureCenter(place);
        return project(location);
    }

    function zoomMap(factor: number, clientX?: number, clientY?: number) {
        const bounds = mapStageRef.current?.querySelector("svg")?.getBoundingClientRect();
        const anchorX = bounds && clientX !== undefined
            ? (clientX - bounds.left) * mapWidth / bounds.width
            : mapWidth / 2;
        const anchorY = bounds && clientY !== undefined
            ? (clientY - bounds.top) * mapHeight / bounds.height
            : mapHeight / 2;

        setMapTransform((current) => {
            const scale = Math.min(14, Math.max(1, current.scale * factor));
            const ratio = scale / current.scale;
            return {
                scale,
                x: anchorX - (anchorX - current.x) * ratio,
                y: anchorY - (anchorY - current.y) * ratio,
            };
        });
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
            event.currentTarget.setPointerCapture(event.pointerId);
        }

        const bounds = event.currentTarget.getBoundingClientRect();
        setMapTransform((current) => ({
            ...current,
            x: start.x + distanceX * mapWidth / bounds.width,
            y: start.y + distanceY * mapHeight / bounds.height,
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

    function handleWheel(event: WheelEvent<SVGSVGElement>) {
        event.preventDefault();
        zoomMap(event.deltaY < 0 ? 1.12 : 1 / 1.12, event.clientX, event.clientY);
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

    return (
        <section
            aria-label="Explore Policies by Place"
            className={`${styles.mapApp} ${isFullscreen ? "h-screen w-screen min-h-0 max-w-none gap-4 rounded-none p-4" : ""}`}
            ref={mapAppRef}
        >
            <aside className={styles.sidebar}>
                <header className={styles.sidebarHeader}>
                    <h2 className="text-xl font-bold text-darkest-green">Explore Policies by Place</h2>
                    <p className="mt-1 text-sm leading-6 text-gray-600">Browse real policy records across states, counties, and local areas.</p>
                </header>

                {level !== "states" && (
                    <button className={styles.backButton} onClick={goBack} type="button">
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
                    <h3 className="font-semibold text-darkest-green" ref={levelHeading} tabIndex={-1}>{level === "states" ? "Choose a state" : level === "counties" ? stateName : selectedCounty?.properties.name}</h3>
                    <p className="mt-1 text-sm leading-5 text-gray-600">
                        {level === "states"
                            ? "The colors show how many database policies are recorded for each state."
                            : level === "counties"
                                ? counties.length > 0
                                    ? "Select a county or demo pin to browse its local areas."
                                    : "County boundaries are not available here. Browse this state's policies below."
                                : `Browse demo pins in ${selectedCounty?.properties.name}.`}
                    </p>
                </div>

                {isShowingDemoCounts && (
                    <div className={styles.demoNotice} role="note">
                        <strong className="block font-bold tracking-wide">DEMO DATA ONLY</strong>
                        <span>County and local-area counts and pins below are fictional placeholders copied from the original static map. They are not real policies or database counts.</span>
                    </div>
                )}

                {level === "states" && (
                    <div className={styles.locationList}>
                        <h4 className="mb-2 text-sm font-semibold text-darkest-green">States and policy counts</h4>
                        {[...states].sort((a, b) => a.properties.name.localeCompare(b.properties.name)).map(({ properties: { id: stateId, name } }) => (
                            <button
                                className={styles.locationCard}
                                key={stateId}
                                onClick={() => void openState(stateId, name)}
                                type="button"
                            >
                                <span className={styles.locationName}>{name}</span>
                                <span className={styles.locationHint}>{policyCounts[stateId] ?? 0} database policies · Browse boundaries</span>
                            </button>
                        ))}
                    </div>
                )}

                {level === "counties" && (
                    <div className={styles.locationList}>
                        <div className="relative mb-2">
                            <label className="mb-2 block text-sm font-medium text-darkest-green" htmlFor="state-policy-search">
                                Search state policies by title
                            </label>
                            <input
                                aria-activedescendant={isStatePolicyAutocompleteOpen && activeStatePolicySuggestion >= 0 && activeStatePolicySuggestion < statePolicySuggestions.length ? `state-policy-suggestion-${activeStatePolicySuggestion}` : undefined}
                                aria-autocomplete="list"
                                role="combobox"
                                aria-controls={isStatePolicyAutocompleteOpen && statePolicySuggestions.length > 0 ? "state-policy-suggestions" : undefined}
                                aria-expanded={isStatePolicyAutocompleteOpen && statePolicySuggestions.length > 0}
                                aria-label="Search state policies by title"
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
                                    } else if (event.key === "Enter" && activeStatePolicySuggestion >= 0 && activeStatePolicySuggestion < statePolicySuggestions.length) {
                                        event.preventDefault();
                                        setStatePolicySearch(statePolicySuggestions[activeStatePolicySuggestion]);
                                        setIsStatePolicyAutocompleteOpen(false);
                                    } else if (event.key === "Escape") {
                                        setIsStatePolicyAutocompleteOpen(false);
                                    }
                                }}
                                placeholder="Search state policy titles"
                                spellCheck={false}
                                type="search"
                                value={statePolicySearch}
                            />
                            {isStatePolicyAutocompleteOpen && statePolicySuggestions.length > 0 && (
                                <ul
                                    className="absolute left-0 top-full z-20 max-h-64 w-full overflow-y-auto rounded-lg border border-lightest-green bg-white py-1 shadow-lg"
                                    id="state-policy-suggestions"
                                    aria-label="Suggested policy titles"
                                    role="listbox"
                                >
                                    {statePolicySuggestions.map((title, index) => (
                                        <li key={title} role="presentation">
                                            <button
                                                aria-selected={activeStatePolicySuggestion === index}
                                                className={`w-full px-3 py-2 text-left text-sm text-gray-800 hover:bg-lightest-green ${activeStatePolicySuggestion === index ? "bg-lightest-green" : ""}`}
                                                id={`state-policy-suggestion-${index}`}
                                                onClick={() => {
                                                    setStatePolicySearch(title);
                                                    setIsStatePolicyAutocompleteOpen(false);
                                                    setActiveStatePolicySuggestion(-1);
                                                }}
                                                onMouseDown={(event) => event.preventDefault()}
                                                role="option"
                                                tabIndex={-1}
                                                type="button"
                                            >
                                                {title}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                        <details className="mb-3 border-b border-lightest-green pb-3" open={Boolean(statePolicySearch.trim())}>
                            <summary className="cursor-pointer font-semibold text-darkest-green">
                                Database policies ({statePolicySearch.trim() ? filteredStatePolicies.length : statePolicies.length})
                            </summary>
                            <div className="mt-2 flex max-h-64 flex-col gap-2 overflow-y-auto overscroll-contain">
                                {filteredStatePolicies.length === 0 && !policyErrorMessage && (
                                    <p className="text-sm text-gray-600">
                                        {isLoading
                                            ? "Loading state policies..."
                                            : statePolicySearch.trim()
                                                ? "No state policies match this title."
                                                : "No policies in the database match this state."}
                                    </p>
                                )}
                                {filteredStatePolicies.map((policy, index) => {
                                    const sourceUrl = getPolicySourceUrl(policy);
                                    const displayTitle = getPolicyDisplayTitle(policy);

                                    return (
                                        <a
                                            className="rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-darkest-green transition hover:bg-lightest-green"
                                            href={sourceUrl || undefined}
                                            key={policy.policy_id ?? policy._id ?? `${policy.title}-${index}`}
                                            rel="noreferrer"
                                            target={sourceUrl ? "_blank" : undefined}
                                        >
                                            <span className="block font-medium">{displayTitle || "Untitled policy"}</span>
                                            {sourceUrl ? <span className="block text-xs underline">Opens in a new tab</span> : <span className="block text-xs">Source unavailable</span>}
                                            {policy.status && <span className="mt-1 block text-xs text-gray-600">{policy.status}</span>}
                                        </a>
                                    );
                                })}
                            </div>
                        </details>
                        <h4 className="mb-2 text-sm font-semibold text-darkest-green">Counties ({counties.length})</h4>
                        {counties.length > 0 ? (
                            <>
                                <input
                                    aria-label="Find a county"
                                    className={styles.listSearch}
                                    onChange={(event) => setCountySearch(event.target.value)}
                                    placeholder="Find a county"
                                    type="search"
                                    value={countySearch}
                                />
                                {filteredCounties.map((county) => {
                                    const count = countyPolicyCounts[county.properties.id] ?? 0;
                                    return (
                                        <button
                                            className={styles.locationCard}
                                            key={county.properties.id}
                                            onClick={() => openCounty(county)}
                                            type="button"
                                        >
                                            <span className={styles.locationName}>{county.properties.name}</span>
                                            <span className={styles.locationHint}>{count} demo {count === 1 ? "law" : "laws"} · View local areas</span>
                                        </button>
                                    );
                                })}
                            </>
                        ) : (
                            <p className="rounded-lg bg-background p-3 text-sm leading-5 text-gray-600">
                                Detailed county boundaries are not available for this state. Browse its database policies below.
                            </p>
                        )}
                    </div>
                )}

                {level === "municipalities" && (
                    <div className={styles.municipalityList}>
                        <h4 className="mb-2 text-sm font-semibold text-darkest-green">Local areas ({filteredMunicipalities.length})</h4>
                        <input
                            aria-label="Find a local area"
                            className={styles.listSearch}
                            onChange={(event) => setMunicipalitySearch(event.target.value)}
                            placeholder="Find a local area"
                            type="search"
                            value={municipalitySearch}
                        />
                        {filteredMunicipalities.map((place) => {
                            const count = municipalityPolicyCounts[place.properties.id] ?? 0;
                            return (
                                <button
                                    aria-pressed={selectedMunicipality?.properties.id === place.properties.id}
                                    className={`${styles.locationCard} ${selectedMunicipality?.properties.id === place.properties.id ? styles.activeLocation : ""}`}
                                    key={place.properties.id}
                                    onClick={() => openMunicipality(place)}
                                    type="button"
                                >
                                    <span className={styles.locationName}>{place.properties.name}</span>
                                    <span className={styles.locationHint}>{count} demo {count === 1 ? "law" : "laws"}</span>
                                </button>
                            );
                        })}
                    </div>
                )}

                {(selectedCounty || selectedMunicipality) && (
                    <section aria-live="polite" className={styles.placeDetails}>
                        <h4 className="font-semibold text-darkest-green">{selectedMunicipality ? "Pin details" : "County details"}</h4>
                        <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-gray-600">
                            <dt>State</dt><dd className="font-medium text-gray-800">{stateName}</dd>
                            {selectedCounty && <><dt>County</dt><dd className="font-medium text-gray-800">{selectedCounty.properties.name}</dd></>}
                            {selectedMunicipality && <><dt>Local area</dt><dd className="font-medium text-gray-800">{selectedMunicipality.properties.name}</dd></>}
                            <dt>Boundary ID</dt><dd className="font-medium text-gray-800">{(selectedMunicipality ?? selectedCounty)?.properties.id}</dd>
                            <dt>Demo law count</dt><dd className="font-medium text-gray-800">{selectedMunicipality ? selectedMunicipalityPolicyCount : selectedCountyPolicyCount}</dd>
                        </dl>
                        {showCountyMunicipalityDemoData && (
                            <div className="mt-3">
                                <h5 className="font-semibold text-darkest-green">Fictional example laws</h5>
                                <ul className="mt-1 list-inside list-disc space-y-1 text-gray-600">
                                    {getCountyMunicipalityDemoPolicies((selectedMunicipality ?? selectedCounty)?.properties.name ?? "").map((title) => (
                                        <li key={title}>{title}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        <p className="mt-3 text-xs leading-5 text-gray-600">Fictional demo count only. This number does not come from the policy database.</p>
                    </section>
                )}

                {(policyErrorMessage || summaryErrorMessage) && (
                    <p className="mt-3 text-sm text-darkest-green" role="status">{policyErrorMessage || summaryErrorMessage}</p>
                )}

                <p className={styles.sidebarFooter}>County boundaries are available for New Jersey and California.</p>
            </aside>

            <div className={styles.mapPane}>
                <div
                    className={styles.mapStage}
                    ref={mapStageRef}
                >
                    <a className="mx-3 my-2 w-fit text-sm font-semibold text-title underline" href="#map-controls">Skip map shapes</a>
                    <svg
                        aria-label={level === "states"
                            ? "Interactive heatmap of database policy counts by state"
                            : isShowingDemoCounts
                                ? "Interactive demo map with fictional county and local-area counts"
                                : "Interactive map of local boundaries with no database counts"}
                        className={`${styles.mapSvg} ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
                        onClickCapture={(event) => {
                            if (suppressClick.current) {
                                event.preventDefault();
                                event.stopPropagation();
                                suppressClick.current = false;
                            }
                        }}
                        onDoubleClick={(event) => zoomMap(1.5, event.clientX, event.clientY)}
                        onPointerCancel={handlePointerUp}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onWheel={handleWheel}
                        role="group"
                        viewBox={`0 0 ${mapWidth} ${mapHeight}`}
                    >
                        <g
                            transform={`translate(${mapTransform.x} ${mapTransform.y}) scale(${mapTransform.scale})`}
                            className={isDragging ? "" : "motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out"}
                        >
                            {level === "states" && projectionFeatures.map((state) => {
                                const count = policyCounts[state.properties.id] ?? 0;
                                const stateNameForFeature = stateNames[state.properties.id] ?? state.properties.name;
                                return (
                                    <path
                                        aria-label={`${state.properties.name}: ${count} database policies`}
                                        d={getFeaturePath(state, project)}
                                        key={state.properties.id}
                                        onClick={() => void openState(state.properties.id, stateNameForFeature)}
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter" || event.key === " ") {
                                                event.preventDefault();
                                                void openState(state.properties.id, stateNameForFeature);
                                            }
                                        }}
                                        role="button"
                                        className={`${styles.availableArea} ${getHeatColorClass(count, maximumPolicyCount)}`}
                                        vectorEffect="non-scaling-stroke"
                                        tabIndex={0}
                                    >
                                        <title>{state.properties.name}: {count} database policies · select to explore</title>
                                    </path>
                                );
                            })}

                            {level !== "states" && (selectedCounty ? [selectedCounty] : counties).map((county) => {
                                const count = countyPolicyCounts[county.properties.id] ?? 0;
                                return (
                                    <path
                                        aria-label={selectedCounty ? undefined : `${county.properties.name} County: ${count} demo laws`}
                                        d={getFeaturePath(county, project)}
                                        key={county.properties.id}
                                        onClick={() => {
                                            if (!selectedCounty) {
                                                openCounty(county);
                                            }
                                        }}
                                        onKeyDown={(event) => {
                                            if (!selectedCounty && (event.key === "Enter" || event.key === " ")) {
                                                event.preventDefault();
                                                openCounty(county);
                                            }
                                        }}
                                        role={selectedCounty ? undefined : "button"}
                                        className={`${styles.availableArea} ${selectedCounty ? "fill-background" : getHeatColorClass(count, maximumPolicyCount)}`}
                                        vectorEffect="non-scaling-stroke"
                                        tabIndex={selectedCounty ? undefined : 0}
                                    >
                                        <title>{county.properties.name} County: {count} demo laws</title>
                                    </path>
                                );
                            })}

                            {pins.map((place) => {
                                const [x, y] = projectPin(place);
                                const isSelected = selectedMunicipality?.properties.id === place.properties.id;
                                const count = municipalityPolicyCounts[place.properties.id] ?? 0;
                                const size = isSelected ? 10 : 7;
                                return (
                                    <g
                                        aria-label={`${place.properties.name}: ${count} demo laws`}
                                        className="map-pin cursor-pointer"
                                        key={place.properties.id}
                                        onClick={() => openMunicipality(place)}
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter" || event.key === " ") {
                                                event.preventDefault();
                                                openMunicipality(place);
                                            }
                                        }}
                                        role="button"
                                        tabIndex={0}
                                        transform={`translate(${x} ${y}) scale(${1 / mapTransform.scale})`}
                                    >
                                        <path
                                            d={`M0,${size * 1.5} C-${size / 2},${size * 0.7} -${size},-${size / 4} -${size},-${size} A${size},${size} 0 1 1 ${size},-${size} C${size},-${size / 4} ${size / 2},${size * 0.7} 0,${size * 1.5} Z`}
                                            className={`${getHeatColorClass(count, maximumPolicyCount)} ${isSelected ? "stroke-darkest-green stroke-2" : "stroke-darkest-green stroke-1"}`}
                                            vectorEffect="non-scaling-stroke"
                                        />
                                        <circle className="fill-white" cx="0" cy={-size} r={size / 3} />
                                        <title>{place.properties.name}: {count} demo laws</title>
                                    </g>
                                );
                            })}
                        </g>
                    </svg>

                    <p className={styles.mapCaption}>
                        {level === "states"
                            ? "Click any state to browse its policies. New Jersey and California also have county and local boundaries."
                            : level === "counties"
                                ? counties.length > 0
                                    ? `DEMO DATA ONLY · ${stateName}: county/local counts and pins are fictional placeholders, not database records.`
                                    : `${stateName}: no detailed county boundaries are available.`
                                : `DEMO DATA ONLY · ${stateName} · ${selectedCounty?.properties.name}: local counts and pins are fictional placeholders.`}
                    </p>

                    {level === "counties" && counties.length === 0 && (
                        <p className="absolute inset-x-8 top-1/2 -translate-y-1/2 rounded-lg bg-white p-5 text-center text-sm text-gray-600 shadow-sm">
                            Detailed geographic boundaries are not available for {stateName}. Browse the state&apos;s database policies in the sidebar.
                        </p>
                    )}

                    {selectedCounty && pins.length === 0 && !showCountyMunicipalityDemoData && (
                        <p className="absolute inset-x-8 top-1/2 -translate-y-1/2 rounded-lg bg-white p-5 text-center text-sm text-gray-600 shadow-sm">
                            No county or local policies are recorded in the database, so there are no policy pins to show here.
                        </p>
                    )}

                    <div aria-label="Policy count heatmap legend" className={styles.mapLegend} role="group">
                        <p className="font-semibold text-darkest-green">
                            {level === "states"
                                ? "Database policies by state"
                                : isShowingDemoCounts
                                    ? "DEMO ONLY · fictional local counts"
                                    : "No local policy counts"}
                        </p>
                        {(level === "states" || isShowingDemoCounts) && (
                            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2" role="list">
                                <li className="flex items-center gap-1.5">
                                    <span aria-hidden="true" className="size-3 rounded-sm border border-title bg-background" />
                                    0
                                </li>
                                {heatSwatches.map((swatch, index) => {
                                    const min = Math.max(1, Math.ceil(index * maximumPolicyCount / heatSwatches.length));
                                    const max = index === heatSwatches.length - 1
                                        ? maximumPolicyCount
                                        : Math.ceil((index + 1) * maximumPolicyCount / heatSwatches.length) - 1;
                                    return min <= max && (
                                        <li className="flex items-center gap-1.5" key={swatch}>
                                            <span aria-hidden="true" className={`size-3 rounded-sm border border-title ${swatch}`} />
                                            {min === max ? min : `${min}?${max}`}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>

                    <div aria-label="Map controls" className={styles.controlGroup} id="map-controls" role="group" tabIndex={-1}>
                        {[
                            { label: "Pan map left", symbol: "?", x: -60, y: 0 },
                            { label: "Pan map right", symbol: "?", x: 60, y: 0 },
                            { label: "Pan map up", symbol: "?", x: 0, y: -60 },
                            { label: "Pan map down", symbol: "?", x: 0, y: 60 },
                        ].map(({ label, symbol, x, y }) => (
                            <button
                                aria-label={label}
                                className={`${styles.controlButton} ${styles.squareControl}`}
                                key={label}
                                onClick={() => setMapTransform((current) => ({ ...current, x: current.x + x, y: current.y + y }))}
                                title={label}
                                type="button"
                            >
                                {symbol}
                            </button>
                        ))}
                        <button aria-label="Zoom in" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => zoomMap(1.4)} title="Zoom in" type="button">+</button>
                        <button aria-label="Zoom out" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => zoomMap(1 / 1.4)} title="Zoom out" type="button">−</button>
                        <button className={`${styles.controlButton} ${styles.resetControl}`} onClick={() => setMapTransform({ scale: 1, x: 0, y: 0 })} title="Reset map position and zoom" type="button">Reset</button>
                        <button
                            aria-label={isFullscreen ? "Exit fullscreen" : "View map fullscreen"}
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
            </div>
        </section>
    );
}
