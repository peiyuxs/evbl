'use client';

import { useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import {
    createMapProjection,
    getFeatureCenter,
    getFeaturePath,
    type MapFeature,
    type MapFeatureCollection,
} from "@/lib/legalMap";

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

const styles = {
    mapApp: "box-border flex min-h-[44rem] w-full min-w-0 flex-col gap-5 overflow-hidden rounded-2xl border border-lightest-green bg-background p-4 text-slate-800 shadow-sm md:h-[min(54rem,85svh)] md:min-h-[40rem] md:flex-row md:p-6",
    sidebar: "flex min-h-0 w-full min-w-0 shrink-0 flex-col overflow-hidden rounded-xl border border-lightest-green bg-white p-5 shadow-sm md:w-80 lg:w-[22rem]",
    sidebarHeader: "mb-4 border-b border-lightest-green pb-4 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-darkest-green [&_p]:mt-1 [&_p]:text-sm [&_p]:leading-6 [&_p]:text-slate-600",
    breadcrumbs: "mb-3 flex flex-wrap items-center gap-2 text-sm text-slate-600 [&_button]:font-medium [&_button]:text-darker-green [&_button]:transition [&_button:hover]:text-darkest-green",
    locationIntro: "mb-3 border-b border-lightest-green pb-3 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-darkest-green [&_p]:mt-1 [&_p]:text-sm [&_p]:leading-6 [&_p]:text-slate-600",
    locationList: "flex max-h-64 min-h-0 flex-1 flex-col gap-2 overflow-y-auto [&_h4]:mb-1 [&_h4]:text-sm [&_h4]:font-semibold [&_h4]:text-slate-700 md:max-h-none",
    municipalityList: "flex max-h-48 flex-none flex-col gap-2 overflow-y-auto [&_h4]:mb-1 [&_h4]:text-sm [&_h4]:font-semibold [&_h4]:text-slate-700",
    locationCard: "mb-1 flex w-full flex-col items-start gap-1 rounded-lg border border-lightest-green bg-background px-4 py-3 text-left transition hover:border-logo-green hover:bg-lightest-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-logo-green",
    activeLocation: "border-logo-green bg-lightest-green",
    locationName: "font-semibold text-darkest-green",
    locationHint: "text-sm text-slate-600",
    listSearch: "mb-2 w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-logo-green focus:ring-2 focus:ring-logo-green/20",
    placeDetails: "mt-3 rounded-lg border border-lightest-green bg-background p-4 text-sm [&_h4]:font-semibold [&_h4]:text-darkest-green [&_dl]:mt-2 [&_dl]:grid [&_dl]:grid-cols-[auto_1fr] [&_dl]:gap-x-3 [&_dl]:gap-y-1 [&_dl]:text-slate-600 [&_dd]:font-medium [&_dd]:text-slate-800 [&_p]:mt-3 [&_p]:leading-5 [&_p]:text-slate-600",
    sidebarFooter: "mt-auto border-t border-lightest-green pt-3 text-xs leading-5 text-slate-500",
    mapPane: "min-h-[24rem] min-w-0 flex-1",
    mapStage: "relative h-full min-h-[24rem] overflow-hidden rounded-xl border border-lightest-green bg-slate-50 shadow-sm",
    mapSvg: "block h-full min-h-[24rem] w-full touch-none",
    availableArea: "cursor-pointer stroke-white stroke-[0.75] transition-colors hover:brightness-90 focus-visible:outline-none",
    unavailableArea: "stroke-white stroke-[0.75]",
    controlGroup: "absolute right-4 top-4 z-10 flex flex-col overflow-hidden rounded-lg border border-lightest-green bg-white shadow-md [&_button]:m-0 [&_button]:rounded-none [&_button]:font-medium [&_button]:text-darkest-green [&_button]:transition [&_button:hover]:bg-lightest-green [&_button+button]:border-t [&_button+button]:border-lightest-green",
    squareControl: "h-10 w-10 px-0 py-0 text-xl",
    resetControl: "h-10 min-w-[4.5rem] px-3 py-0 text-sm",
    fullscreenControl: "h-10 w-10 px-0 py-0",
    mapCaption: "absolute left-4 top-4 z-10 max-w-[calc(100%-8rem)] rounded-lg border border-lightest-green bg-white/95 px-4 py-2 text-sm font-medium text-darkest-green shadow-sm",
    mapLegend: "absolute bottom-4 left-4 z-10 w-48 rounded-lg border border-lightest-green bg-white/95 p-3 text-xs text-slate-600 shadow-sm",
    legendRamp: "mt-2 h-2 rounded-full bg-gradient-to-r from-[#d9f0df] via-[#68bd83] to-[#075b31]",
    mapMessage: "absolute inset-x-4 bottom-4 z-20 rounded-lg border border-lightest-green bg-white/95 px-4 py-3 text-sm text-darkest-green shadow-sm",
};

type MapPolicy = {
    _id?: string;
    policy_id?: string;
    title: string;
    status?: string;
    jurisdiction?: {
        state?: string;
        county?: string;
        municipality?: string;
    };
    source?: {
        source_url?: string;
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

async function getPoliciesForState(stateId: string): Promise<MapPolicy[]> {
    const criteria = {
        "jurisdiction.state": {
            $regex: `^(?:${stateId}|${stateNames[stateId]})$`,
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
            throw new Error(`Could not load ${stateNames[stateId]} policies (${response.status}).`);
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

function normalizePlaceName(name?: string) {
    return (name ?? "")
        .trim()
        .toLowerCase()
        .replace(/\s+county$/, "")
        .replace(/\s+/g, " ");
}

function countPoliciesForCounty(policies: MapPolicy[], county: MapFeature, localAreas: MapFeature[]) {
    const countyName = normalizePlaceName(county.properties.name);
    return policies.filter((policy) => {
        const policyCounty = normalizePlaceName(policy.jurisdiction?.county);
        const policyMunicipality = normalizePlaceName(policy.jurisdiction?.municipality);
        const stateWide = !policyCounty && !policyMunicipality;
        const countyPolicy = policyCounty === countyName;
        const localPolicy = !policyCounty
            && Boolean(policyMunicipality)
            && localAreas.some((place) => normalizePlaceName(place.properties.name) === policyMunicipality);
        return stateWide || countyPolicy || localPolicy;
    }).length;
}

function countPoliciesForMunicipality(policies: MapPolicy[], place: MapFeature, county: MapFeature) {
    const placeName = normalizePlaceName(place.properties.name);
    const countyName = normalizePlaceName(county.properties.name);
    return policies.filter((policy) => {
        const policyCounty = normalizePlaceName(policy.jurisdiction?.county);
        const policyMunicipality = normalizePlaceName(policy.jurisdiction?.municipality);
        const stateWide = !policyCounty && !policyMunicipality;
        const countyPolicy = policyCounty === countyName && !policyMunicipality;
        const placePolicy = policyMunicipality === placeName
            && (!policyCounty || policyCounty === countyName);
        return stateWide || countyPolicy || placePolicy;
    }).length;
}

function getHeatColor(count: number, maximum: number) {
    if (count <= 0) {
        return "#e8edf0";
    }

    const colors = ["#d9f0df", "#a6d9b4", "#68bd83", "#299656", "#075b31"];
    const step = maximum > 0 ? Math.min(4, Math.floor((count / maximum) * 4)) : 0;
    return colors[step];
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
    const [mapTransform, setMapTransform] = useState<MapTransform>({ scale: 1, x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isSidebarVisible, setIsSidebarVisible] = useState(true);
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
    const stateName = selectedStateId ? stateNames[selectedStateId] : "";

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
        setIsSidebarVisible(false);
        const animationFrame = window.requestAnimationFrame(() => setIsSidebarVisible(true));
        return () => window.cancelAnimationFrame(animationFrame);
    }, [selectedStateId, selectedCounty?.properties.id, selectedMunicipality?.properties.id]);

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
        return Object.fromEntries(counties.map((county) => {
            const localAreas = municipalities.filter((place) => place.properties.county_id === county.properties.id);
            return [county.properties.id, countPoliciesForCounty(statePolicies, county, localAreas)];
        }));
    }, [counties, municipalities, statePolicies]);

    const municipalityPolicyCounts = useMemo(() => {
        return Object.fromEntries(municipalities.map((place) => {
            const county = counties.find((item) => item.properties.id === place.properties.county_id);
            return [
                place.properties.id,
                county ? countPoliciesForMunicipality(statePolicies, place, county) : 0,
            ];
        }));
    }, [counties, municipalities, statePolicies]);

    const projectionFeatures = level === "states"
        ? states.filter((state) => state.properties.id !== "AK" && state.properties.id !== "HI")
        : selectedCounty
            ? [selectedCounty]
            : counties;
    const project = useMemo(
        () => createMapProjection(projectionFeatures, mapWidth, mapHeight),
        [projectionFeatures],
    );

    const pins = selectedCounty
        ? allCountyMunicipalities
        : level === "counties"
            ? municipalities
            : [];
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

    async function openState(stateId: string) {
        setIsLoading(true);
        setErrorMessage("");
        setPolicyErrorMessage("");
        setStatePolicies([]);
        setCountySearch("");
        setMunicipalitySearch("");

        try {
            const [countyData, municipalityData] = await Promise.all([
                getMapData(`${stateId}_counties.geojson`),
                getMapData(`${stateId}_munis.geojson`),
            ]);
            setCounties(countyData.features);
            setMunicipalities(municipalityData.features);
            setSelectedStateId(stateId);
            setSelectedCounty(null);
            setSelectedMunicipality(null);
            setMapTransform({ scale: 1, x: 0, y: 0 });

            try {
                setStatePolicies(await getPoliciesForState(stateId));
            } catch {
                setPolicyErrorMessage("Policy data could not be loaded from the database.");
            }
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : `Could not load ${stateNames[stateId]}.`);
        } finally {
            setIsLoading(false);
        }
    }

    function showAllStates() {
        setSelectedStateId(null);
        setSelectedCounty(null);
        setSelectedMunicipality(null);
        setStatePolicies([]);
        setCountySearch("");
        setMunicipalitySearch("");
        setErrorMessage("");
        setMapTransform({ scale: 1, x: 0, y: 0 });
    }

    function showCounties() {
        setSelectedCounty(null);
        setSelectedMunicipality(null);
        setMunicipalitySearch("");
        setMapTransform({ scale: 1, x: 0, y: 0 });
    }

    function projectFeature(feature: MapFeature) {
        return getFeaturePath(feature, project);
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
        const bounds = mapStageRef.current?.getBoundingClientRect();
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
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
        const start = dragStart.current;
        if (!start || start.pointerId !== event.pointerId) {
            return;
        }

        const distanceX = event.clientX - start.clientX;
        const distanceY = event.clientY - start.clientY;
        if (Math.abs(distanceX) + Math.abs(distanceY) > 4) {
            start.moved = true;
            setIsDragging(true);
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
            className={`${styles.mapApp} ${isFullscreen ? "gap-4 rounded-none p-4" : ""}`}
            ref={mapAppRef}
            style={isFullscreen ? { height: "100dvh", width: "100dvw", minHeight: 0, maxWidth: "none" } : undefined}
        >
            <aside className={`${styles.sidebar} transition-opacity duration-200 ease-out ${isSidebarVisible ? "opacity-100" : "opacity-0"}`}>
                <header className={styles.sidebarHeader}>
                    <h2>Explore Policies by Place</h2>
                    <p>Browse real policy records across states, counties, and local areas.</p>
                </header>

                {level !== "states" && (
                    <nav aria-label="Map location" className={styles.breadcrumbs}>
                        <button onClick={showAllStates} type="button">United States</button>
                        <span aria-hidden="true">›</span>
                        {selectedCounty ? (
                            <button onClick={showCounties} type="button">{stateName}</button>
                        ) : <span>{stateName}</span>}
                        {selectedCounty && <><span aria-hidden="true">›</span><span>{selectedCounty.properties.name}</span></>}
                    </nav>
                )}

                <div className={styles.locationIntro}>
                    <h3>{level === "states" ? "Choose a state" : level === "counties" ? stateName : selectedCounty?.properties.name}</h3>
                    <p>
                        {level === "states"
                            ? "The colors show how many database policies are recorded for each state."
                            : level === "counties"
                                ? "Select a county or pin to see the policies that apply there."
                                : `Browse local pins in ${selectedCounty?.properties.name}.`}
                    </p>
                </div>

                {level === "states" && (
                    <div className={styles.locationList}>
                        <h4>States with detailed boundaries</h4>
                        {supportedStateIds.map((stateId) => (
                            <button
                                className={styles.locationCard}
                                key={stateId}
                                onClick={() => void openState(stateId)}
                                type="button"
                            >
                                <span className={styles.locationName}>{stateNames[stateId]}</span>
                                <span className={styles.locationHint}>{policyCounts[stateId] ?? 0} database policies · Browse boundaries</span>
                            </button>
                        ))}
                    </div>
                )}

                {level === "counties" && (
                    <div className={styles.locationList}>
                        <h4>Counties ({counties.length}) · {policyCounts[selectedStateId ?? ""] ?? statePolicies.length} state policies</h4>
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
                                    onClick={() => {
                                        setSelectedCounty(county);
                                        setSelectedMunicipality(null);
                                        setMunicipalitySearch("");
                                        setMapTransform({ scale: 1, x: 0, y: 0 });
                                    }}
                                    type="button"
                                >
                                    <span className={styles.locationName}>{county.properties.name}</span>
                                    <span className={styles.locationHint}>{count} applicable {count === 1 ? "policy" : "policies"} · View local areas</span>
                                </button>
                            );
                        })}
                        <h4 className="mt-3 border-t border-lightest-green pt-3">Database policies ({statePolicies.length})</h4>
                        {statePolicies.length === 0 && !policyErrorMessage && (
                            <p className="text-sm text-slate-600">No policies in the database match this state.</p>
                        )}
                        {statePolicies.map((policy, index) => (
                            <a
                                className="rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-darkest-green transition hover:bg-lightest-green"
                                href={policy.source?.source_url || undefined}
                                key={policy.policy_id ?? policy._id ?? `${policy.title}-${index}`}
                                rel="noreferrer"
                                target={policy.source?.source_url ? "_blank" : undefined}
                            >
                                <span className="block font-medium">{policy.title || "Untitled policy"}</span>
                                {policy.status && <span className="mt-1 block text-xs text-slate-500">{policy.status}</span>}
                            </a>
                        ))}
                    </div>
                )}

                {level === "municipalities" && (
                    <div className={styles.municipalityList}>
                        <h4>Local areas ({filteredMunicipalities.length})</h4>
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
                                    className={`${styles.locationCard} ${selectedMunicipality?.properties.id === place.properties.id ? styles.activeLocation : ""}`}
                                    key={place.properties.id}
                                    onClick={() => setSelectedMunicipality(place)}
                                    type="button"
                                >
                                    <span className={styles.locationName}>{place.properties.name}</span>
                                    <span className={styles.locationHint}>{count} applicable {count === 1 ? "policy" : "policies"}</span>
                                </button>
                            );
                        })}
                    </div>
                )}

                {(selectedCounty || selectedMunicipality) && (
                    <section aria-live="polite" className={styles.placeDetails}>
                        <h4>{selectedMunicipality ? "Pin details" : "County details"}</h4>
                        <dl>
                            <dt>State</dt><dd>{stateName}</dd>
                            {selectedCounty && <><dt>County</dt><dd>{selectedCounty.properties.name}</dd></>}
                            {selectedMunicipality && <><dt>Local area</dt><dd>{selectedMunicipality.properties.name}</dd></>}
                            <dt>Boundary ID</dt><dd>{(selectedMunicipality ?? selectedCounty)?.properties.id}</dd>
                            <dt>Applicable policies</dt><dd>{selectedMunicipality ? selectedMunicipalityPolicyCount : selectedCountyPolicyCount}</dd>
                        </dl>
                        <p>Counts include statewide policies and records matching this county or local area.</p>
                    </section>
                )}

                {(policyErrorMessage || summaryErrorMessage) && (
                    <p className="mt-3 text-sm text-amber-800" role="status">{policyErrorMessage || summaryErrorMessage}</p>
                )}

                <p className={styles.sidebarFooter}>County boundaries are available for New Jersey and California.</p>
            </aside>

            <div className={styles.mapPane}>
                <div
                    className={styles.mapStage}
                    ref={mapStageRef}
                >
                    <svg
                        aria-label="Interactive heatmap of database policy counts by place"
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
                        role="img"
                        viewBox={`0 0 ${mapWidth} ${mapHeight}`}
                    >
                        <g
                            transform={`translate(${mapTransform.x} ${mapTransform.y}) scale(${mapTransform.scale})`}
                            style={{ transition: isDragging ? "none" : "transform 180ms ease-out" }}
                        >
                            {level === "states" && projectionFeatures.map((state) => {
                                const count = policyCounts[state.properties.id] ?? 0;
                                const canExplore = supportedStateIds.includes(state.properties.id);
                                return (
                                    <path
                                        aria-label={`${state.properties.name}: ${count} database policies`}
                                        className={`${styles.availableArea} focus-visible:outline-none`}
                                        d={getFeaturePath(state, project)}
                                        key={state.properties.id}
                                        onClick={() => canExplore && void openState(state.properties.id)}
                                        onKeyDown={(event) => {
                                            if (canExplore && (event.key === "Enter" || event.key === " ")) {
                                                event.preventDefault();
                                                void openState(state.properties.id);
                                            }
                                        }}
                                        role={canExplore ? "button" : undefined}
                                        style={{ fill: getHeatColor(count, maximumPolicyCount), vectorEffect: "non-scaling-stroke" }}
                                        tabIndex={canExplore ? 0 : -1}
                                    >
                                        <title>{state.properties.name}: {count} database policies{canExplore ? " · select to explore" : ""}</title>
                                    </path>
                                );
                            })}

                            {level !== "states" && (selectedCounty ? [selectedCounty] : counties).map((county) => {
                                const count = countyPolicyCounts[county.properties.id] ?? 0;
                                return (
                                    <path
                                        aria-label={`${county.properties.name} County: ${count} applicable policies`}
                                        className={`${styles.availableArea} focus-visible:outline-none`}
                                        d={getFeaturePath(county, project)}
                                        key={county.properties.id}
                                        onClick={() => {
                                            if (!selectedCounty) {
                                                setSelectedCounty(county);
                                                setSelectedMunicipality(null);
                                                setMunicipalitySearch("");
                                                setMapTransform({ scale: 1, x: 0, y: 0 });
                                            }
                                        }}
                                        onKeyDown={(event) => {
                                            if (!selectedCounty && (event.key === "Enter" || event.key === " ")) {
                                                event.preventDefault();
                                                setSelectedCounty(county);
                                                setSelectedMunicipality(null);
                                            }
                                        }}
                                        role={selectedCounty ? undefined : "button"}
                                        style={{
                                            fill: selectedCounty ? "#edf2ef" : getHeatColor(count, maximumPolicyCount),
                                            vectorEffect: "non-scaling-stroke",
                                        }}
                                        tabIndex={selectedCounty ? -1 : 0}
                                    >
                                        <title>{county.properties.name} County: {count} applicable policies</title>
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
                                        aria-label={`${place.properties.name}: ${count} applicable policies`}
                                        className="cursor-pointer focus-visible:outline-none"
                                        key={place.properties.id}
                                        onClick={() => setSelectedMunicipality(place)}
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter" || event.key === " ") {
                                                event.preventDefault();
                                                setSelectedMunicipality(place);
                                            }
                                        }}
                                        role="button"
                                        style={{ outline: "none" }}
                                        tabIndex={0}
                                        transform={`translate(${x} ${y}) scale(${1 / mapTransform.scale})`}
                                    >
                                        <path
                                            d={`M0,${size * 1.5} C-${size / 2},${size * 0.7} -${size},-${size / 4} -${size},-${size} A${size},${size} 0 1 1 ${size},-${size} C${size},-${size / 4} ${size / 2},${size * 0.7} 0,${size * 1.5} Z`}
                                            style={{
                                                fill: getHeatColor(count, maximumPolicyCount),
                                                stroke: isSelected ? "#02542d" : "#ffffff",
                                                strokeWidth: isSelected ? 2 : 1,
                                                vectorEffect: "non-scaling-stroke",
                                            }}
                                        />
                                        <circle cx="0" cy={-size} fill="white" r={size / 3} />
                                        <title>{place.properties.name}: {count} applicable policies</title>
                                    </g>
                                );
                            })}
                        </g>
                    </svg>

                    <p className={styles.mapCaption}>
                        {level === "states"
                            ? "State colors show database policy counts. Select New Jersey or California to explore local boundaries."
                            : level === "counties"
                                ? `${stateName}: county colors and pins show applicable database policies.`
                                : `${stateName} · ${selectedCounty?.properties.name}: pins show applicable database policies.`}
                    </p>

                    <div aria-label="Policy count heatmap legend" className={styles.mapLegend}>
                        <p className="font-semibold text-darkest-green">Policies by location</p>
                        <div aria-hidden="true" className={styles.legendRamp} />
                        <div className="mt-1 flex justify-between"><span>0</span><span>{maximumPolicyCount}</span></div>
                    </div>

                    <div aria-label="Map controls" className={styles.controlGroup}>
                        <button aria-label="Zoom in" className={styles.squareControl} onClick={() => zoomMap(1.4)} title="Zoom in" type="button">+</button>
                        <button aria-label="Zoom out" className={styles.squareControl} onClick={() => zoomMap(1 / 1.4)} title="Zoom out" type="button">−</button>
                        <button className={styles.resetControl} onClick={() => setMapTransform({ scale: 1, x: 0, y: 0 })} title="Reset map position and zoom" type="button">Reset</button>
                        <button
                            aria-label={isFullscreen ? "Exit fullscreen" : "View map fullscreen"}
                            className={styles.fullscreenControl}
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
