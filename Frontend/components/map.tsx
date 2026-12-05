'use client';

import Link from "next/link";
import {
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type KeyboardEvent as ReactKeyboardEvent,
    type PointerEvent,
    type ReactNode,
} from "react";
import { createPortal } from "react-dom";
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
const policyPageSize = 25;
const searchDebounceMs = 200;
const policyPinSize = 6;
const policyPinHighlightGrowth = 2.5;
const focusZoomScale = 4;
const popupMargin = 8;
const mobileBreakpointPx = 767;

// useLayoutEffect warns during server rendering, so fall back to useEffect there.
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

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

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-darkest-green";

const styles = {
    mapApp: "box-border flex min-h-screen w-full min-w-0 shrink-0 flex-col gap-5 overflow-x-clip border border-lightest-green bg-white p-4 text-gray-800 shadow-sm md:h-screen md:flex-row md:overflow-hidden md:p-12",
    // Positioning (relative vs fixed) and height are chosen in the mobile <section> so the two never conflict.
    mobileMapApp: "box-border flex w-full min-w-0 flex-col overflow-hidden bg-background text-gray-800",
    // No padding on the scroll container itself so sticky children sit flush at the top. Sections add their own px-5.
    sidebar: "flex min-h-0 w-full min-w-0 shrink-0 flex-col overflow-y-auto scroll-pt-40 rounded-xl border border-lightest-green bg-white shadow-sm md:w-80 lg:w-96",
    mobileSheet: "map-mobile-sheet-shadow map-sheet-transition relative z-20 -mt-3 flex min-h-0 flex-1 flex-col rounded-t-2xl border-t border-lightest-green bg-white duration-200 ease-out motion-reduce:transition-none",
    mobileSheetScroll: "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain",
    sidebarHeader: "border-b border-lightest-green px-5 pb-4 pt-5",
    headerButton: `inline-flex h-11 w-11 md:h-8 md:w-8 items-center justify-center rounded-lg border border-lightest-green bg-white text-darkest-green transition hover:border-logo-green hover:bg-lightest-green ${focusRing}`,
    helpPanel: "mt-3 rounded-lg border border-lightest-green bg-background p-3 text-xs leading-5 text-gray-800",
    crumbLink: `rounded font-medium text-darker-green underline underline-offset-2 hover:text-darkest-green ${focusRing}`,
    inlineAction: `rounded font-semibold text-darker-green underline underline-offset-2 hover:text-darkest-green ${focusRing}`,
    locationIntro: "px-4 pb-2.5 md:px-5 md:pb-3",
    stickyControls: "sticky top-0 z-10 flex flex-col gap-2 border-b border-lightest-green bg-white px-4 py-2.5 md:px-5 md:py-3",
    locationList: "flex flex-col gap-2 px-4 pb-6 pt-2.5 md:px-5 md:pb-5 md:pt-3",
    locationCard: `map-location-card flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border border-lightest-green bg-background px-3.5 py-2.5 text-left transition hover:border-logo-green hover:bg-lightest-green md:px-4 md:py-3 ${focusRing}`,
    activeLocation: "border-darker-green bg-lightest-green ring-1 ring-darker-green",
    highlightedLocation: "border-logo-green bg-lightest-green",
    locationName: "font-semibold text-darkest-green",
    locationHint: "text-xs md:text-sm text-gray-700",
    listSearch: `w-full rounded-lg border border-gray-500 bg-white py-2 pl-3 pr-11 text-base md:text-sm text-gray-800 placeholder:text-gray-700 focus:border-darker-green ${focusRing}`,
    select: `min-h-11 md:min-h-9 rounded-lg border border-gray-500 bg-white px-2 py-1.5 text-xs text-gray-800 focus:border-darker-green ${focusRing}`,
    showMore: `min-h-11 w-full rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm font-semibold text-darker-green transition hover:bg-lightest-green ${focusRing}`,
    placeDetails: "mx-5 mt-3 scroll-mt-44 rounded-lg border border-lightest-green bg-background p-4 text-sm",
    searchNavButton: `mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-darker-green px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-darkest-green ${focusRing}`,
    mapPane: "flex min-h-96 min-w-0 flex-1 flex-col gap-2",
    mapStage: "relative flex-1 min-h-80 overflow-hidden rounded-xl border border-lightest-green bg-background shadow-sm",
    mobileMapStage: "map-stage-transition relative w-full shrink-0 overflow-hidden bg-background duration-200 ease-out motion-reduce:transition-none",
    mapSvg: "map-focus-offset block h-full min-h-80 w-full touch-none focus-visible:outline-2 focus-visible:outline-darkest-green",
    mobileMapSvg: "map-focus-offset block h-full w-full touch-none focus-visible:outline-2 focus-visible:outline-darkest-green",
    availableArea: "map-area-outline cursor-pointer stroke-black/75 transition-colors hover:brightness-90 outline-none focus:outline-none focus-visible:outline-none",
    unavailableArea: "map-area-outline cursor-default fill-gray-200 stroke-gray-500 outline-none focus:outline-none focus-visible:outline-none",
    outerBoundary: "map-boundary-outline pointer-events-none fill-none stroke-black",
    townArea: "map-area-outline cursor-pointer fill-transparent stroke-black transition-colors hover:fill-white/25 outline-none focus:outline-none focus-visible:outline-none",
    backButton: `inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-darker-green bg-white/95 px-3 py-1.5 text-sm font-semibold text-darker-green shadow-sm backdrop-blur-sm transition hover:bg-lightest-green ${focusRing}`,
    controlGroup: "absolute right-3 top-3 z-10 flex flex-col divide-y divide-lightest-green overflow-hidden rounded-lg border border-lightest-green bg-white shadow-md sm:right-4 sm:top-4",
    mobileControlGroup: "absolute right-2.5 top-16 z-10 flex flex-col divide-y divide-lightest-green overflow-hidden rounded-lg border border-lightest-green bg-white/95 shadow-md backdrop-blur-sm",
    controlButton: "map-focus-offset rounded-none bg-white font-medium text-darkest-green transition hover:bg-lightest-green focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-darkest-green",
    squareControl: "h-11 w-11 px-0 py-0 text-xl sm:h-10 sm:w-auto",
    resetControl: "h-11 min-w-14 px-2.5 py-0 text-xs sm:h-10 sm:min-w-20 sm:px-3 sm:text-sm",
    fullscreenControl: "flex h-11 items-center justify-center px-0 py-0 sm:h-10",
    mapCaption: "rounded-lg border border-lightest-green bg-white/95 px-3 py-2 text-xs font-medium text-darkest-green shadow-sm backdrop-blur-sm sm:absolute sm:left-4 sm:right-24 sm:top-4 sm:z-10 sm:px-4 sm:text-sm",
    mapCaptionStacked: "pointer-events-auto rounded-lg border border-lightest-green bg-white/95 px-3 py-2 text-xs font-medium text-darkest-green shadow-sm backdrop-blur-sm sm:px-4 sm:text-sm",
    mapHoverNotice: "map-hover-notice absolute left-4 top-4 z-10 rounded-lg border border-gray-500 bg-white px-3 py-2 text-xs font-medium text-gray-800 shadow-sm sm:top-24 sm:px-4 sm:text-sm",
    hoverTooltip: "absolute z-30 w-max max-w-64 -translate-y-full rounded-lg border border-darker-green bg-white px-3 py-1.5 text-xs font-medium text-darkest-green shadow-md",
    mapLegend: "rounded-lg border border-lightest-green bg-white/95 p-3 text-xs text-gray-800 shadow-md backdrop-blur-sm sm:absolute sm:bottom-4 sm:left-4 sm:z-10 sm:w-64",
    mobileLegendDrawer: "absolute bottom-16 left-2.5 right-16 z-20 max-h-60 overflow-y-auto rounded-xl border border-darker-green bg-white/95 p-3 text-xs text-gray-800 shadow-lg backdrop-blur-sm",
    pinPopup: "map-pin-popup absolute z-40 w-72 rounded-xl border-2 border-darker-green bg-white p-4 text-sm text-gray-800 shadow-xl outline-none focus-visible:ring-2 focus-visible:ring-darkest-green",
    mobilePinPopup: "map-mobile-popup fixed inset-x-3 bottom-3 z-50 overflow-y-auto rounded-2xl border-2 border-darker-green bg-white p-4 text-sm text-gray-800 shadow-2xl outline-none focus-visible:ring-2 focus-visible:ring-darkest-green",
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
    kind: "state" | "county" | "municipality" | "pin";
    id: string;
};

type AreaTooltip = {
    name: string;
    detail: string;
    x: number;
    y: number;
};

type SortMode = "count" | "name";
type CountyTab = "policies" | "counties";
type StateScope = "states" | "federal";
type MunicipalityTab = "municipalities" | "policies";
type MobileSheetSnap = "peek" | "half" | "full";
type MapProjection = ReturnType<typeof createMapProjection>;

/** Shape of the fictional demo samples from legalMapDemoData. */
type DemoPolicyLike = { title: string; description?: string };

/** One policy shown in the "Municipal Policies" list. Policies with a municipality also become map pins. */
type PolicyEntry = {
    key: string;
    title: string;
    summary: string;
    isDemo: boolean;
    placeName: string;
    place: MapFeature | null;
    countyName: string;
    date: string;
    status: string;
    billNumber: string;
    sourceName: string;
    pageUrl: string | null;
};

type PolicyPin = PolicyEntry & {
    place: MapFeature;
    /** Projected location of the municipality. */
    x: number;
    y: number;
    /** Screen-space offset so several policies in one municipality fan out instead of stacking. */
    dx: number;
    dy: number;
};

type PopupPosition = { left: number; top: number };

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

function getPolicyKey(policy: MapPolicy) {
    return policy.policy_id
        ?? policy._id
        ?? `${policy.title}|${policy.status ?? ""}|${policy.last_action_date ?? ""}|${policy.source?.source_url ?? ""}`;
}

function getUniquePolicies(policies: MapPolicy[]) {
    const seen = new Set<string>();
    return policies.filter((policy) => {
        const key = getPolicyKey(policy);
        if (seen.has(key)) {
            return false;
        }
        seen.add(key);
        return true;
    });
}

/**
 * Where the "View policy page" button goes. Today that is the policy's source page.
 * If the site gets its own policy detail route, change it here and every button follows.
 */
function getPolicyPageHref(policy: MapPolicy) {
    return getPolicySourceUrl(policy) || null;
}

/** Some records store a bare numeric status code, which means nothing to a reader, so it is skipped. */
function getReadableStatus(status?: string) {
    const value = status?.trim() ?? "";
    return value && !/^\d+$/.test(value) ? value : "";
}

function projectPlacePin(place: MapFeature, project: MapProjection) {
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

/** Centers the map on a municipality at a zoom level where its pins are easy to tell apart. */
function getFocusTransform(place: MapFeature, project: MapProjection): MapTransform {
    const [x, y] = projectPlacePin(place, project);
    return {
        scale: focusZoomScale,
        x: mapWidth / 2 - x * focusZoomScale,
        y: mapHeight / 2 - y * focusZoomScale,
    };
}

type Pt = [number, number];

/** Douglas–Peucker on an open polyline (iterative, so very detailed boundaries cannot overflow the stack). */
function simplifyOpen(points: Pt[], tolerance: number): Pt[] {
    const count = points.length;
    if (count <= 2) {
        return points;
    }
    const keep = new Uint8Array(count);
    keep[0] = 1;
    keep[count - 1] = 1;
    const tolSq = tolerance * tolerance;
    const stack: [number, number][] = [[0, count - 1]];
    while (stack.length > 0) {
        const [first, last] = stack.pop() as [number, number];
        const [ax, ay] = points[first];
        const [bx, by] = points[last];
        const dx = bx - ax;
        const dy = by - ay;
        const lenSq = dx * dx + dy * dy;
        let maxSq = 0;
        let index = -1;
        for (let i = first + 1; i < last; i += 1) {
            const [px, py] = points[i];
            let distSq: number;
            if (lenSq === 0) {
                distSq = (px - ax) ** 2 + (py - ay) ** 2;
            } else {
                const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
                distSq = (px - (ax + t * dx)) ** 2 + (py - (ay + t * dy)) ** 2;
            }
            if (distSq > maxSq) {
                maxSq = distSq;
                index = i;
            }
        }
        if (index > -1 && maxSq > tolSq) {
            keep[index] = 1;
            stack.push([first, index], [index, last]);
        }
    }
    return points.filter((_, i) => keep[i] === 1);
}

/** Simplifies a closed ring by splitting it at the point farthest from its start. */
function simplifyRing(ring: Pt[], tolerance: number): Pt[] {
    if (ring.length <= 4) {
        return ring;
    }
    let farthest = 0;
    let best = -1;
    for (let i = 1; i < ring.length; i += 1) {
        const distSq = (ring[i][0] - ring[0][0]) ** 2 + (ring[i][1] - ring[0][1]) ** 2;
        if (distSq > best) {
            best = distSq;
            farthest = i;
        }
    }
    const firstHalf = simplifyOpen(ring.slice(0, farthest + 1), tolerance);
    const secondHalf = simplifyOpen([...ring.slice(farthest), ring[0]], tolerance);
    return [...firstHalf, ...secondHalf.slice(1, -1)];
}

/** Straight edges stay straight; only the corners are rounded, by at most `radius` and never more than half an edge. */
function roundedRingPath(ring: Pt[], radius: number): string {
    const count = ring.length;
    const fmt = (value: number) => value.toFixed(2);
    const corner = (index: number) => {
        const previous = ring[(index + count - 1) % count];
        const vertex = ring[index];
        const next = ring[(index + 1) % count];
        const inLength = Math.hypot(vertex[0] - previous[0], vertex[1] - previous[1]) || 1;
        const outLength = Math.hypot(next[0] - vertex[0], next[1] - vertex[1]) || 1;
        const inDistance = Math.min(radius, inLength / 2);
        const outDistance = Math.min(radius, outLength / 2);
        return {
            vertex,
            start: [vertex[0] + ((previous[0] - vertex[0]) / inLength) * inDistance, vertex[1] + ((previous[1] - vertex[1]) / inLength) * inDistance] as Pt,
            end: [vertex[0] + ((next[0] - vertex[0]) / outLength) * outDistance, vertex[1] + ((next[1] - vertex[1]) / outLength) * outDistance] as Pt,
        };
    };
    const first = corner(0);
    let path = `M${fmt(first.end[0])},${fmt(first.end[1])}`;
    for (let i = 1; i < count; i += 1) {
        const c = corner(i);
        path += `L${fmt(c.start[0])},${fmt(c.start[1])}Q${fmt(c.vertex[0])},${fmt(c.vertex[1])} ${fmt(c.end[0])},${fmt(c.end[1])}`;
    }
    path += `L${fmt(first.start[0])},${fmt(first.start[1])}Q${fmt(first.vertex[0])},${fmt(first.vertex[1])} ${fmt(first.end[0])},${fmt(first.end[1])}Z`;
    return path;
}

/**
 * Cleans up a raw boundary path: drops sub-pixel zig-zags, then softens the remaining corners.
 * Only absolute M/L/Z paths are understood; anything else is returned untouched.
 */
function smoothFeaturePath(path: string, tolerance: number, radius: number): string {
    if (/[^MLZ0-9eE+\-.,\s]/.test(path)) {
        return path;
    }
    const commands = path.match(/[MLZ][^MLZ]*/g);
    if (!commands) {
        return path;
    }
    const rings: Pt[][] = [];
    let current: Pt[] | null = null;
    for (const command of commands) {
        if (command[0] === "Z") {
            current = null;
            continue;
        }
        const numbers = command.slice(1).match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? [];
        for (let i = 0; i + 1 < numbers.length; i += 2) {
            const point: Pt = [Number(numbers[i]), Number(numbers[i + 1])];
            if (!Number.isFinite(point[0]) || !Number.isFinite(point[1])) {
                return path;
            }
            if (command[0] === "M" && i === 0) {
                current = [point];
                rings.push(current);
            } else if (current) {
                current.push(point);
            } else {
                return path;
            }
        }
    }
    const pieces: string[] = [];
    for (const raw of rings) {
        const ring = raw.filter((point, i) => i === 0 || point[0] !== raw[i - 1][0] || point[1] !== raw[i - 1][1]);
        if (ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) {
            ring.pop();
        }
        if (ring.length < 3) {
            continue;
        }
        const simplified = simplifyRing(ring, tolerance);
        if (simplified.length >= 3) {
            pieces.push(roundedRingPath(simplified, radius));
        }
    }
    return pieces.length > 0 ? pieces.join("") : path;
}

/** Deterministic spiral: the first policy sits on the location, later ones fan out around it. */
function getPinOffset(index: number): [number, number] {
    if (index === 0) {
        return [0, 0];
    }
    const radius = 13 * Math.sqrt(index);
    const angle = index * 2.399963;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}

function buildRealEntry(policy: MapPolicy, place: MapFeature | null, placeName: string, countyName: string): PolicyEntry {
    return {
        key: `db-${place?.properties.id ?? "county"}-${getPolicyKey(policy)}`,
        title: getPolicyDisplayTitle(policy) || "Untitled policy",
        summary: policy.description?.trim() ?? "",
        isDemo: false,
        placeName,
        place,
        countyName,
        date: formatPolicyDate(policy.last_action_date),
        status: getReadableStatus(policy.status),
        billNumber: policy.identifiers?.bill_num || policy.identifiers?.official_num || "",
        sourceName: policy.source?.source_name ?? "",
        pageUrl: getPolicyPageHref(policy),
    };
}

function buildDemoEntry(policy: DemoPolicyLike, index: number, place: MapFeature | null, placeName: string, countyName: string): PolicyEntry {
    return {
        key: `demo-${place?.properties.id ?? "county"}-${index}-${policy.title}`,
        title: policy.title,
        summary: policy.description?.trim() ?? "",
        isDemo: true,
        placeName,
        place,
        countyName,
        date: "",
        status: "",
        billNumber: "",
        sourceName: "",
        pageUrl: null,
    };
}

function escapeRegExp(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countPhrase(count: number, singular: string, plural: string) {
    return count === 0 ? `No ${plural} found` : `${count} ${count === 1 ? singular : plural} found`;
}

function formatPolicyDate(value?: string) {
    if (!value) {
        return "";
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return value;
    }
    return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

function sortPlaces(features: MapFeature[], getCount: (feature: MapFeature) => number, mode: SortMode) {
    return [...features].sort((first, second) => {
        if (mode === "count") {
            const diff = getCount(second) - getCount(first);
            if (diff !== 0) {
                return diff;
            }
        }
        return first.properties.name.localeCompare(second.properties.name);
    });
}

function scrollBehavior(): ScrollBehavior {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth";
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

function useDebouncedValue<T>(value: T, delay: number) {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const timer = window.setTimeout(() => setDebounced(value), delay);
        return () => window.clearTimeout(timer);
    }, [value, delay]);
    return debounced;
}

function useIsMobile() {
    const [isMobile, setIsMobile] = useState(false);
    useEffect(() => {
        const media = window.matchMedia(`(max-width: ${mobileBreakpointPx}px)`);
        const update = () => setIsMobile(media.matches);
        update();
        media.addEventListener("change", update);
        return () => media.removeEventListener("change", update);
    }, []);
    return isMobile;
}

/* ---------- Small presentational components ---------- */

function Highlight({ text, terms }: { text: string; terms: string[] }) {
    if (terms.length === 0) {
        return <>{text}</>;
    }
    const pattern = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi");
    const parts = text.split(pattern);
    return (
        <>
            {parts.map((part, index) =>
                index % 2 === 1
                    ? <mark className="rounded bg-lightest-green px-0.5 font-semibold text-darkest-green" key={index}>{part}</mark>
                    : part,
            )}
        </>
    );
}

function ClearButton({ label, onClick }: { label: string; onClick: () => void }) {
    return (
        <button
            aria-label={label}
            className={`absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-gray-700 transition hover:bg-lightest-green hover:text-darkest-green ${focusRing}`}
            onClick={onClick}
            type="button"
        >
            <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />
            </svg>
        </button>
    );
}

function SearchField({
    id,
    label,
    value,
    onChange,
    placeholder,
    onFocusExpand,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    onFocusExpand?: () => void;
}) {
    return (
        <div className="relative">
            <label className="sr-only" htmlFor={id}>{label}</label>
            <input
                autoComplete="off"
                className={styles.listSearch}
                id={id}
                inputMode="search"
                onChange={(event) => onChange(event.target.value)}
                onFocus={onFocusExpand}
                onKeyDown={(event) => {
                    if (event.key === "Escape" && value) {
                        event.stopPropagation();
                        onChange("");
                    }
                }}
                placeholder={placeholder}
                spellCheck={false}
                type="text"
                value={value}
            />
            {value && (
                <ClearButton
                    label={`Clear ${label.toLowerCase()}`}
                    onClick={() => {
                        onChange("");
                        document.getElementById(id)?.focus();
                    }}
                />
            )}
        </div>
    );
}

function Tabs<T extends string>({
    label,
    idPrefix,
    options,
    value,
    onChange,
}: {
    label: string;
    idPrefix: string;
    options: { value: T; label: string }[];
    value: T;
    onChange: (value: T) => void;
}) {
    function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
        if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) {
            return;
        }
        event.preventDefault();
        const index = options.findIndex((option) => option.value === value);
        const nextIndex = event.key === "Home"
            ? 0
            : event.key === "End"
                ? options.length - 1
                : (index + (event.key === "ArrowRight" ? 1 : -1) + options.length) % options.length;
        const next = options[nextIndex];
        onChange(next.value);
        document.getElementById(`${idPrefix}-tab-${next.value}`)?.focus();
    }

    return (
        <div aria-label={label} className="flex gap-1 rounded-lg bg-background p-1" onKeyDown={handleKeyDown} role="tablist">
            {options.map((option) => {
                const selected = option.value === value;
                return (
                    <button
                        aria-controls={`${idPrefix}-panel`}
                        aria-selected={selected}
                        className={`min-h-11 flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${focusRing} ${selected
                                ? "bg-white font-semibold text-darkest-green shadow-sm ring-2 ring-inset ring-darker-green"
                                : "text-gray-700 hover:text-darkest-green"
                            }`}
                        id={`${idPrefix}-tab-${option.value}`}
                        key={option.value}
                        onClick={() => onChange(option.value)}
                        role="tab"
                        tabIndex={selected ? 0 : -1}
                        type="button"
                    >
                        {option.label}
                    </button>
                );
            })}
        </div>
    );
}

function ListSkeleton({ rows = 5, label }: { rows?: number; label: string }) {
    return (
        <div aria-live="polite" className="flex flex-col gap-2" role="status">
            <span className="sr-only">{label}</span>
            {Array.from({ length: rows }).map((_, index) => (
                <div aria-hidden="true" className="h-14 rounded-lg bg-lightest-green/60 motion-safe:animate-pulse" key={index} />
            ))}
        </div>
    );
}

function EmptyMessage({ children }: { children: ReactNode }) {
    return <p className="rounded-lg bg-background p-3 text-sm leading-5 text-gray-700">{children}</p>;
}

function NewTabIcon() {
    return (
        <>
            <svg aria-hidden="true" className="ml-1 inline h-3.5 w-3.5 align-text-bottom" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
            </svg>
            <span className="sr-only"> (opens in a new tab)</span>
        </>
    );
}

function PlaceCard({
    name,
    count,
    demoCount = 0,
    hint,
    isSelected,
    isHighlighted,
    isBusy,
    onClick,
    onHighlight,
    onClearHighlight,
}: {
    name: string;
    count: number;
    demoCount?: number;
    hint?: string;
    isSelected?: boolean;
    isHighlighted?: boolean;
    isBusy?: boolean;
    onClick: () => void;
    onHighlight: () => void;
    onClearHighlight: () => void;
}) {
    const unit = count === 1 ? "policy record" : "policy records";
    return (
        <button
            aria-busy={isBusy || undefined}
            aria-pressed={isSelected}
            className={`${styles.locationCard} ${isSelected ? styles.activeLocation : ""} ${isHighlighted && !isSelected ? styles.highlightedLocation : ""}`}
            onBlur={onClearHighlight}
            onClick={isBusy ? undefined : onClick}
            onFocus={onHighlight}
            onPointerEnter={onHighlight}
            onPointerLeave={onClearHighlight}
            type="button"
        >
            <span className="flex min-w-0 flex-col gap-0.5">
                <span className={styles.locationName}>{name}</span>
                {(isBusy || hint || isSelected) && (
                    <span className={styles.locationHint}>
                        {isBusy ? "Loading…" : (
                            <>
                                {isSelected && <span aria-hidden="true">✓ Selected</span>}
                                {isSelected && hint ? " · " : ""}
                                {hint}
                            </>
                        )}
                    </span>
                )}
            </span>
            <span aria-hidden="true" className="flex shrink-0 flex-col items-end gap-0.5">
                <span className={`inline-flex min-w-7 items-center justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${count > 0 ? "bg-lightest-green text-darkest-green" : "bg-gray-200 text-gray-800"}`}>
                    {isBusy ? (
                        <svg className="h-3.5 w-3.5 motion-safe:animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" />
                            <path className="opacity-90" d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeLinecap="round" strokeWidth="3" />
                        </svg>
                    ) : count}
                </span>
                {demoCount > 0 && <span className="text-xs text-gray-700">+{demoCount} demo</span>}
            </span>
            <span className="sr-only">
                {count} {unit}
                {demoCount > 0 ? `, plus ${demoCount} fictional demo sample${demoCount === 1 ? "" : "s"}` : ""}
            </span>
        </button>
    );
}

function PolicyCard({ policy, terms, fallbackTitle }: { policy: MapPolicy; terms: string[]; fallbackTitle: string }) {
    const sourceUrl = getPolicySourceUrl(policy);
    const title = getPolicyDisplayTitle(policy) || fallbackTitle;
    const date = formatPolicyDate(policy.last_action_date);
    const className = `block min-h-11 rounded-lg border border-lightest-green bg-white px-3.5 py-2.5 text-sm text-darkest-green transition hover:bg-lightest-green ${focusRing}`;
    const content = (
        <>
            <span className="block font-medium">
                <Highlight terms={terms} text={title} />
                {sourceUrl && <NewTabIcon />}
            </span>
            {date && <span className="mt-1.5 block text-xs text-gray-700">Last action {date}</span>}
        </>
    );

    return sourceUrl ? (
        <a className={className} href={sourceUrl} rel="noreferrer" target="_blank">{content}</a>
    ) : (
        <div className={className}>{content}</div>
    );
}

function MunicipalPolicyCard({
    entry,
    terms,
    onShowOnMap,
}: {
    entry: PolicyEntry;
    terms: string[];
    onShowOnMap: (entry: PolicyEntry, opener: HTMLElement) => void;
}) {
    const actionClass = `inline-flex min-h-11 items-center rounded-md border border-darker-green bg-white px-3 py-1.5 text-xs font-semibold text-darker-green transition hover:bg-lightest-green ${focusRing}`;
    return (
        <li className={`flex flex-col gap-2 rounded-lg border px-4 py-3 ${entry.isDemo ? "border-amber-700 bg-amber-50" : "border-lightest-green bg-background"}`}>
            <div className="flex min-w-0 flex-col gap-1">
                {entry.isDemo && (
                    <span className="w-fit rounded border border-amber-700 bg-white px-1.5 py-0.5 text-xs font-semibold text-amber-950">
                        Demo sample — fictional
                    </span>
                )}
                <span className={`font-semibold ${entry.isDemo ? "text-amber-950" : "text-darkest-green"}`}>
                    <Highlight terms={terms} text={entry.title} />
                </span>
                <span className="text-sm text-gray-700">
                    {entry.placeName}
                    {entry.date ? ` · Last action ${entry.date}` : ""}
                    {entry.place ? "" : " · Not shown on the map"}
                </span>
            </div>
            <div className="flex flex-wrap gap-2">
                {entry.place && (
                    <button className={actionClass} onClick={(event) => onShowOnMap(entry, event.currentTarget)} type="button">
                        Show on map<span className="sr-only">: {entry.title}</span>
                    </button>
                )}
                {entry.pageUrl && (
                    <a className={actionClass} href={entry.pageUrl} rel="noreferrer" target="_blank">
                        View policy page<span className="sr-only"> for {entry.title}</span>
                        <NewTabIcon />
                    </a>
                )}
            </div>
        </li>
    );
}

/* ---------- Main component ---------- */

export function Map() {
    const isMobile = useIsMobile();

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
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isSummaryLoading, setIsSummaryLoading] = useState(true);
    const [loadingStateId, setLoadingStateId] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState("");
    const [policyErrorMessage, setPolicyErrorMessage] = useState("");
    const [summaryErrorMessage, setSummaryErrorMessage] = useState("");
    const [isPolicyCountUnavailable, setIsPolicyCountUnavailable] = useState(false);

    // Mobile-specific UI state
    const [mobileSheetSnap, setMobileSheetSnap] = useState<MobileSheetSnap>("half");
    const [isMobileMapFullscreen, setIsMobileMapFullscreen] = useState(false);
    const [isFullscreenListOpen, setIsFullscreenListOpen] = useState(false);
    // Height in px of the places list panel while the mobile map is full screen (null = default height)
    const [fullscreenListHeight, setFullscreenListHeight] = useState<number | null>(null);
    const fullscreenListDrag = useRef<{ pointerId: number; startY: number; startHeight: number; moved: boolean } | null>(null);
    const suppressFullscreenListClick = useRef(false);
    const [isMobileLegendOpen, setIsMobileLegendOpen] = useState(false);

    // Sidebar organization
    const [countyTab, setCountyTab] = useState<CountyTab>("counties");
    const [muniTab, setMuniTab] = useState<MunicipalityTab>("municipalities");
    const [municipalPolicySearch, setMunicipalPolicySearch] = useState("");
    const [municipalPolicyVisibleCount, setMunicipalPolicyVisibleCount] = useState(policyPageSize);
    const [openPinKey, setOpenPinKey] = useState<string | null>(null);
    const [popupPos, setPopupPos] = useState<PopupPosition | null>(null);
    const [focusMunicipalityId, setFocusMunicipalityId] = useState<string | null>(null);
    const [scope, setScope] = useState<StateScope>("states");
    const [sortMode, setSortMode] = useState<SortMode>("count");
    const [showEmpty, setShowEmpty] = useState(false);
    const [showDemo, setShowDemo] = useState(true);
    const [policyVisibleCount, setPolicyVisibleCount] = useState(policyPageSize);
    const [federalVisibleCount, setFederalVisibleCount] = useState(policyPageSize);

    const debouncedPolicySearch = useDebouncedValue(statePolicySearch, searchDebounceMs);
    const debouncedMunicipalPolicySearch = useDebouncedValue(municipalPolicySearch, searchDebounceMs);

    const mapAppRef = useRef<HTMLElementTagNameMap["section"] | null>(null);
    const mapStageRef = useRef<HTMLDivElement | null>(null);
    const mapSvgRef = useRef<SVGSVGElement | null>(null);
    const sidebarRef = useRef<HTMLElement | null>(null);
    const mobileScrollRef = useRef<HTMLDivElement | null>(null);
    const mobileFullscreenButtonRef = useRef<HTMLButtonElement | null>(null);
    const popupRef = useRef<HTMLDivElement | null>(null);
    const popupOpenerRef = useRef<HTMLElement | SVGElement | null>(null);
    const levelHeadingRef = useRef<HTMLHeadingElement | null>(null);
    const panelToggleRef = useRef<HTMLButtonElement | null>(null);
    const scrollMemory = useRef({ states: 0, counties: 0 });
    const isTooltipHoveredRef = useRef(false);
    const tooltipCloseTimerRef = useRef<number | null>(null);
    const activePointers = useRef<globalThis.Map<number, { clientX: number; clientY: number }>>(new globalThis.Map());
    const pinchStart = useRef<{
        distance: number;
        scale: number;
        midX: number;
        midY: number;
        x: number;
        y: number;
    } | null>(null);
    const sheetDragStart = useRef<{ pointerId: number; startY: number } | null>(null);
    const suppressSheetClick = useRef(false);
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
    const effectiveCountyTab: CountyTab = hasLocalBoundaries ? countyTab : "policies";
    const showFederal = federalPolicyCount > 0;
    const effectiveScope: StateScope = showFederal ? scope : "states";
    const arePoliciesLoading = isLoading && !policyErrorMessage;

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
                    throw new Error("State policy counts are temporarily unavailable.");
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
                    setIsPolicyCountUnavailable(false);
                }
            } catch {
                if (isActive) {
                    setIsPolicyCountUnavailable(true);
                    setSummaryErrorMessage("State policy counts are temporarily unavailable.");
                }
            } finally {
                if (isActive) {
                    setIsSummaryLoading(false);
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
                    setSummaryErrorMessage("Federal policy records are temporarily unavailable.");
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
            if (event.key !== "Escape") {
                return;
            }
            if (areaTooltip) {
                setAreaTooltip(null);
            }
            if (isHelpOpen) {
                setIsHelpOpen(false);
                return;
            }
            if (isMobileLegendOpen) {
                setIsMobileLegendOpen(false);
                return;
            }
            if (openPinKey) {
                closePolicyPopup();
                return;
            }
            if (isFullscreenListOpen) {
                closeFullscreenList();
                return;
            }
            if (isMobileMapFullscreen) {
                void exitMobileMapFullscreen();
            }
        }
        document.addEventListener("keydown", handleEscape);
        return () => document.removeEventListener("keydown", handleEscape);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [areaTooltip, isHelpOpen, isMobileLegendOpen, openPinKey, isMobileMapFullscreen, isFullscreenListOpen]);

    // While the mobile map is full screen, freeze the page behind it.
    // `overflow: hidden` alone is unreliable on iOS Safari, so the body is pinned in place
    // and the scroll position is restored when fullscreen ends.
    useEffect(() => {
        if (!isMobileMapFullscreen) {
            return;
        }
        const scrollY = window.scrollY;
        const body = document.body;
        const previous = {
            position: body.style.position,
            top: body.style.top,
            width: body.style.width,
            overflow: body.style.overflow,
        };
        body.style.position = "fixed";
        body.style.top = `-${scrollY}px`;
        body.style.width = "100%";
        body.style.overflow = "hidden";
        return () => {
            body.style.position = previous.position;
            body.style.top = previous.top;
            body.style.width = previous.width;
            body.style.overflow = previous.overflow;
            window.scrollTo(0, scrollY);
        };
    }, [isMobileMapFullscreen]);

    useEffect(() => {
        const animationFrame = window.requestAnimationFrame(() => {
            setIsSidebarVisible(true);
        });
        return () => window.cancelAnimationFrame(animationFrame);
    }, [selectedStateId, selectedCounty?.properties.id, selectedMunicipality?.properties.id]);

    useEffect(() => {
        function updateFullscreenState() {
            const fullscreenElement = document.fullscreenElement;
            // Desktop: the map section itself is the native fullscreen element.
            setIsFullscreen(fullscreenElement === mapAppRef.current);
            // Mobile: the map is a portaled overlay, and native fullscreen (where the browser supports it)
            // is requested on <html> so the overlay can re-mount without dropping it. Only leaving native
            // fullscreen entirely (back gesture, system exit) should close the overlay; entering it must not.
            if (!fullscreenElement) {
                setIsMobileMapFullscreen(false);
                setIsFullscreenListOpen(false);
            }
        }
        document.addEventListener("fullscreenchange", updateFullscreenState);
        return () => document.removeEventListener("fullscreenchange", updateFullscreenState);
    }, []);

    // Re-attaches when the SVG is remounted (switching mobile/desktop, or entering/leaving the portaled fullscreen view).
    useEffect(() => {
        if (!isMobile && isMobileMapFullscreen) {
            setIsMobileMapFullscreen(false);
            setIsFullscreenListOpen(false);
            if (document.fullscreenElement === document.documentElement) {
                void document.exitFullscreen().catch(() => { });
            }
        }
    }, [isMobile, isMobileMapFullscreen]);

    // Reset "show more" whenever the (debounced) policy search changes
    useEffect(() => {
        setPolicyVisibleCount(policyPageSize);
    }, [debouncedPolicySearch]);

    // Reset "show more" whenever the municipal policy search or municipality filter changes
    useEffect(() => {
        setMunicipalPolicyVisibleCount(policyPageSize);
    }, [debouncedMunicipalPolicySearch, selectedMunicipality?.properties.id]);

    // States with MongoDB records or local GeoJSON boundaries
    const explorableStates = useMemo(() => {
        const search = stateSearch.trim().toLowerCase();
        const matching = states.filter((state) => {
            const id = state.properties.id;
            const hasData = (policyCounts[id] ?? 0) > 0 || statesWithLocalBoundaries.has(id);
            const matchesSearch = !search
                || state.properties.name.toLowerCase().includes(search)
                || id.toLowerCase() === search;
            return hasData && matchesSearch;
        });
        return sortPlaces(matching, (state) => policyCounts[state.properties.id] ?? 0, sortMode);
    }, [states, policyCounts, stateSearch, sortMode]);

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
                    showDemo
                        ? getMunicipalityDemoPolicies(selectedStateId ?? "", countyName, place.properties.name)
                        : [],
                ] as const;
            }),
        ),
        [municipalities, counties, selectedStateId, showDemo],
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
                showDemo ? getCountyDemoPolicies(selectedStateId ?? "", county.properties.name) : [],
            ]),
        ),
        [counties, selectedStateId, showDemo],
    );

    // Combined totals (database + demo when enabled) used for sorting and hiding empty rows
    const countyTotals = useMemo(
        () => Object.fromEntries(
            counties.map((county) => [
                county.properties.id,
                (countyPolicyCounts[county.properties.id] ?? 0) + (demoPoliciesByCounty[county.properties.id]?.length ?? 0),
            ]),
        ),
        [counties, countyPolicyCounts, demoPoliciesByCounty],
    );

    const municipalityTotals = useMemo(
        () => Object.fromEntries(
            municipalities.map((place) => [
                place.properties.id,
                (municipalityPolicyCounts[place.properties.id] ?? 0) + (municipalityDemoPolicies[place.properties.id]?.length ?? 0),
            ]),
        ),
        [municipalities, municipalityPolicyCounts, municipalityDemoPolicies],
    );

    const countySearchActive = countySearch.trim().length > 0;
    const filteredCounties = useMemo(() => {
        const search = countySearch.trim().toLowerCase();
        const matching = counties.filter((county) =>
            county.properties.name.toLowerCase().includes(search)
            && (Boolean(search) || showEmpty || (countyTotals[county.properties.id] ?? 0) > 0),
        );
        return sortPlaces(matching, (county) => countyTotals[county.properties.id] ?? 0, sortMode);
    }, [counties, countySearch, showEmpty, countyTotals, sortMode]);

    const hiddenEmptyCounties = countySearchActive || showEmpty
        ? 0
        : counties.filter((county) => (countyTotals[county.properties.id] ?? 0) === 0).length;

    const policySearchTerms = useMemo(
        () => debouncedPolicySearch.trim().toLowerCase().split(/\s+/).filter(Boolean),
        [debouncedPolicySearch],
    );

    const filteredStatePolicies = useMemo(() => {
        return statePolicies.filter((policy) => {
            const title = getPolicyDisplayTitle(policy).toLowerCase();
            return policySearchTerms.every((term) => title.includes(term));
        });
    }, [statePolicies, policySearchTerms]);

    const visibleStatePolicies = filteredStatePolicies.slice(0, policyVisibleCount);
    const visibleFederalPolicies = federalPolicies.slice(0, federalVisibleCount);

    const statePolicySuggestions = useMemo(() => {
        const search = debouncedPolicySearch.trim().toLowerCase();
        if (!search) {
            return [];
        }
        return Array.from(new Set(filteredStatePolicies.map(getPolicyDisplayTitle)))
            .filter((title) => title.toLowerCase() !== search)
            .slice(0, 5);
    }, [filteredStatePolicies, debouncedPolicySearch]);

    const allCountyMunicipalities = useMemo(() => {
        if (!selectedCounty) {
            return [];
        }
        return municipalities.filter((place) => place.properties.county_id === selectedCounty.properties.id);
    }, [municipalities, selectedCounty]);

    const municipalitySearchActive = municipalitySearch.trim().length > 0;
    const filteredMunicipalities = useMemo(() => {
        const search = municipalitySearch.trim().toLowerCase();
        const matching = allCountyMunicipalities.filter((place) =>
            place.properties.name.toLowerCase().includes(search)
            && (Boolean(search) || showEmpty || (municipalityTotals[place.properties.id] ?? 0) > 0),
        );
        return sortPlaces(matching, (place) => municipalityTotals[place.properties.id] ?? 0, sortMode);
    }, [allCountyMunicipalities, municipalitySearch, showEmpty, municipalityTotals, sortMode]);

    const hiddenEmptyMunicipalities = municipalitySearchActive || showEmpty
        ? 0
        : allCountyMunicipalities.filter((place) => (municipalityTotals[place.properties.id] ?? 0) === 0).length;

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

    // On the state's county grid, pins still mark municipalities that have policies (select one to drill in).
    // Inside a county, pins are the policies themselves (see policyPins below).
    const pins = useMemo(() => {
        if (level !== "counties") {
            return [];
        }
        return municipalities.filter((place) =>
            (municipalityPolicyCounts[place.properties.id] ?? 0) > 0 ||
            (municipalityDemoPolicies[place.properties.id]?.length ?? 0) > 0,
        );
    }, [level, municipalities, municipalityPolicyCounts, municipalityDemoPolicies]);

    /** Every policy in the open county. Ones tied to a municipality get a map pin; the rest are list-only. */
    const countyPolicyEntries = useMemo(() => {
        if (!selectedCounty) {
            return [];
        }
        const countyName = selectedCounty.properties.name;
        const entries: PolicyEntry[] = [];
        const placedKeys = new Set<string>();
        const sortedPlaces = [...allCountyMunicipalities].sort((first, second) =>
            first.properties.name.localeCompare(second.properties.name),
        );

        for (const place of sortedPlaces) {
            const scoped = localPoliciesByMunicipality.get(getMunicipalityKey(countyName, place.properties.name)) ?? [];
            const unscoped = localPoliciesByMunicipality.get(getMunicipalityKey("", place.properties.name)) ?? [];
            for (const policy of getUniquePolicies([...scoped, ...unscoped])) {
                const key = getPolicyKey(policy);
                if (placedKeys.has(key)) {
                    continue;
                }
                placedKeys.add(key);
                entries.push(buildRealEntry(policy, place, place.properties.name, countyName));
            }
            const demos = (municipalityDemoPolicies[place.properties.id] ?? []) as DemoPolicyLike[];
            demos.forEach((demo, index) => {
                entries.push(buildDemoEntry(demo, index, place, place.properties.name, countyName));
            });
        }

        // Policies recorded for the county (or a municipality name that is not on the map): listed, but no pin.
        const countyPolicies = localPoliciesByCounty.get(normalizePlaceKey(countyName)) ?? [];
        for (const policy of getUniquePolicies(countyPolicies)) {
            const key = getPolicyKey(policy);
            if (placedKeys.has(key)) {
                continue;
            }
            placedKeys.add(key);
            entries.push(buildRealEntry(policy, null, policy.jurisdiction?.municipality?.trim() || "County-wide", countyName));
        }
        const countyDemos = (demoPoliciesByCounty[selectedCounty.properties.id] ?? []) as DemoPolicyLike[];
        countyDemos.forEach((demo, index) => {
            entries.push(buildDemoEntry(demo, index, null, "County-wide", countyName));
        });

        return entries;
    }, [selectedCounty, allCountyMunicipalities, localPoliciesByMunicipality, localPoliciesByCounty, municipalityDemoPolicies, demoPoliciesByCounty]);

    const municipalPolicyTerms = useMemo(
        () => debouncedMunicipalPolicySearch.trim().toLowerCase().split(/\s+/).filter(Boolean),
        [debouncedMunicipalPolicySearch],
    );

    const filteredMunicipalEntries = useMemo(() => {
        return countyPolicyEntries.filter((entry) => {
            if (selectedMunicipality && entry.place?.properties.id !== selectedMunicipality.properties.id) {
                return false;
            }
            const haystack = `${entry.title} ${entry.placeName}`.toLowerCase();
            return municipalPolicyTerms.every((term) => haystack.includes(term));
        });
    }, [countyPolicyEntries, selectedMunicipality, municipalPolicyTerms]);

    const visibleMunicipalEntries = filteredMunicipalEntries.slice(0, municipalPolicyVisibleCount);

    /** One pin per policy. */
    const policyPins = useMemo<PolicyPin[]>(() => {
        const perPlace = new globalThis.Map<string, number>();
        const result: PolicyPin[] = [];
        for (const entry of countyPolicyEntries) {
            if (!entry.place) {
                continue;
            }
            const id = entry.place.properties.id;
            const index = perPlace.get(id) ?? 0;
            perPlace.set(id, index + 1);
            const [x, y] = projectPlacePin(entry.place, project);
            const [dx, dy] = getPinOffset(index);
            result.push({ ...entry, place: entry.place, x, y, dx, dy });
        }
        return result;
    }, [countyPolicyEntries, project]);

    const openPin = openPinKey && level === "municipalities"
        ? policyPins.find((pin) => pin.key === openPinKey) ?? null
        : null;

    // Put the popup next to its pin on desktop. Mobile uses a fixed bottom modal card.
    useIsomorphicLayoutEffect(() => {
        if (!openPin || isMobile) {
            setPopupPos(null);
            return;
        }
        const pin = openPin;
        function placePopup() {
            const stage = mapStageRef.current;
            const svg = mapSvgRef.current;
            const popup = popupRef.current;
            const ctm = svg?.getScreenCTM();
            if (!stage || !svg || !popup || !ctm) {
                return;
            }
            const stageRect = stage.getBoundingClientRect();
            const userX = pin.x * mapTransform.scale + mapTransform.x + pin.dx;
            const userY = pin.y * mapTransform.scale + mapTransform.y + pin.dy;
            const centerX = ctm.a * userX + ctm.e - stageRect.left;
            const centerY = ctm.d * userY + ctm.f - stageRect.top;
            const pinTop = centerY - 2 * (policyPinSize + policyPinHighlightGrowth) * ctm.d - 6;
            const pinBottom = centerY + 1.5 * (policyPinSize + policyPinHighlightGrowth) * ctm.d + 6;
            const width = popup.offsetWidth;
            const height = popup.offsetHeight;
            const left = Math.min(
                Math.max(popupMargin, centerX - width / 2),
                Math.max(popupMargin, stageRect.width - width - popupMargin),
            );
            let top = pinTop - height;
            if (top < popupMargin) {
                // Not enough room above the pin: open below it.
                top = Math.min(pinBottom, Math.max(popupMargin, stageRect.height - height - popupMargin));
            }
            setPopupPos({ left, top: Math.max(popupMargin, top) });
        }
        placePopup();
        window.addEventListener("resize", placePopup);
        return () => window.removeEventListener("resize", placePopup);
    }, [openPin, mapTransform, isSidebarCollapsed, isFullscreen, isMobile]);

    // Move focus into the popup when it opens or switches to another policy
    useEffect(() => {
        if (openPinKey) {
            popupRef.current?.focus();
        }
    }, [openPinKey]);

    useEffect(() => {
        if (!openPinKey || isMobile) {
            return;
        }

        const closeOnOutsidePointerDown = (event: globalThis.PointerEvent) => {
            if (event.target instanceof Node && !popupRef.current?.contains(event.target)) {
                setOpenPinKey(null);
                popupOpenerRef.current = null;
            }
        };

        document.addEventListener("pointerdown", closeOnOutsidePointerDown, true);
        return () => document.removeEventListener("pointerdown", closeOnOutsidePointerDown, true);
    }, [isMobile, openPinKey]);

    // Isolate background map and bottom sheet from screen readers & keyboard while mobile modal is open
    useEffect(() => {
        const active = isMobile && Boolean(openPin);
        if (mapStageRef.current) {
            mapStageRef.current.inert = active;
        }
        if (sidebarRef.current) {
            sidebarRef.current.inert = active;
        }
    }, [isMobile, openPin]);

    // Drop the popup if its pin disappears (for example the demo samples were switched off)
    useEffect(() => {
        if (openPinKey && !openPin) {
            setOpenPinKey(null);
        }
    }, [openPinKey, openPin]);

    // Zoom to a municipality once the map projection for its county is ready
    useEffect(() => {
        if (!focusMunicipalityId) {
            return;
        }
        const place = municipalities.find((item) => item.properties.id === focusMunicipalityId);
        if (!place || selectedCounty?.properties.id !== place.properties.county_id) {
            return;
        }
        setMapTransform(getMunicipalityFitTransform(place));
        setFocusMunicipalityId(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focusMunicipalityId, municipalities, selectedCounty, project]);

    // Town outlines are simplified for the current zoom (re-done only when the zoom crosses a step),
    // so edges look clean when zoomed out and keep their detail when zoomed in.
    const zoomStep = Math.round(Math.log2(Math.max(mapTransform.scale, 0.1)) * 3);
    const townPaths = useMemo(() => {
        const scale = 2 ** (zoomStep / 3);
        return Object.fromEntries(
            allCountyMunicipalities.map((place) => [
                place.properties.id,
                smoothFeaturePath(getFeaturePath(place, project), 1.3 / scale, 3.5 / scale),
            ]),
        ) as Record<string, string>;
    }, [allCountyMunicipalities, project, zoomStep]);

    const outlinedFeature = !activeArea || activeArea.kind === "pin"
        ? undefined
        : (activeArea.kind === "state" ? projectionFeatures : activeArea.kind === "municipality" ? allCountyMunicipalities : counties)
            .find((feature) => feature.properties.id === activeArea.id);
    const outlinedPath = outlinedFeature
        ? (activeArea?.kind === "municipality" ? townPaths[outlinedFeature.properties.id] : undefined)
        ?? getFeaturePath(outlinedFeature, project)
        : "";

    const mapAriaLabel = level === "states"
        ? "Interactive United States policy map. States with policy records can be selected. Shading shows how many policies each state has; the legend and the side panel list the exact counts."
        : selectedCounty
            ? `Interactive map of ${formatCountyLabel(selectedCounty.properties.name)}, ${stateName}, with ${allCountyMunicipalities.length} municipalities and ${policyPins.length} policy ${policyPins.length === 1 ? "pin" : "pins"}. Activate a municipality to zoom in; each pin is one policy, and activating it opens its summary.`
            : `Interactive map of ${stateName}.`;

    const statesWithPolicies = projectionFeatures
        .map((state) => ({ name: state.properties.name, count: policyCounts[state.properties.id] ?? 0 }))
        .filter((state) => state.count > 0)
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    const mapTextSummary = level === "states"
        ? isPolicyCountUnavailable
            ? "State policy counts are temporarily unavailable."
            : statesWithPolicies.length === 0
                ? "No state policy records are available yet."
                : `${statesWithPolicies.length} ${statesWithPolicies.length === 1 ? "state has" : "states have"} policy records. Most policies: ${statesWithPolicies.slice(0, 3).map((state) => `${state.name} (${state.count})`).join(", ")}. All other states have 0 policies and cannot be selected. Map shading uses four groups: 0, 1 to 10, 11 to 25, and 26 or more policies. The side panel lists every state with its exact count.`
        : `${mapAriaLabel} The side panel lists the same places and policies as text.`;

    const keyboardInstructions = "Zoom with the + and − buttons or by holding Ctrl (⌘ on Mac) while scrolling. Pan by dragging, with the arrow buttons, or with the arrow keys while the map is focused. Use the Back button under the caption at the top left of the map to go up one level at a time. Inside a county, press Tab to move between municipality outlines and policy pins. Enter or Space on an outline zooms to that town (press it again to zoom back out); on a pin it opens a summary, and Escape closes it. The side panel lists the same places and policies.";

    const sortLabel = sortMode === "count" ? "most policies first" : "A to Z";
    let resultsAnnouncement = "";
    if (level === "states") {
        resultsAnnouncement = effectiveScope === "federal"
            ? federalPolicies.length === 0 && !summaryErrorMessage
                ? "Loading federal policies"
                : countPhrase(federalPolicies.length, "federal policy", "federal policies")
            : isSummaryLoading
                ? "Loading states"
                : isPolicyCountUnavailable
                    ? "State policy counts are temporarily unavailable"
                    : `${countPhrase(explorableStates.length, "state", "states")}, sorted ${sortLabel}`;
    } else if (level === "counties") {
        if (effectiveCountyTab === "policies") {
            resultsAnnouncement = arePoliciesLoading && statePolicies.length === 0
                ? "Loading state policies"
                : countPhrase(filteredStatePolicies.length, "policy", "policies");
            if (isStatePolicyAutocompleteOpen && statePolicySuggestions.length > 0) {
                resultsAnnouncement += `, ${statePolicySuggestions.length} suggestion${statePolicySuggestions.length === 1 ? "" : "s"} available`;
            }
        } else {
            resultsAnnouncement = arePoliciesLoading
                ? "Loading counties"
                : `${countPhrase(filteredCounties.length, "county", "counties")}, sorted ${sortLabel}`;
        }
    } else if (muniTab === "policies") {
        resultsAnnouncement = arePoliciesLoading && countyPolicyEntries.length === 0
            ? "Loading municipal policies"
            : countPhrase(filteredMunicipalEntries.length, "municipal policy", "municipal policies");
    } else {
        resultsAnnouncement = arePoliciesLoading
            ? "Loading municipalities"
            : `${countPhrase(filteredMunicipalities.length, "municipality", "municipalities")}, sorted ${sortLabel}`;
    }
    const debouncedResultsAnnouncement = useDebouncedValue(resultsAnnouncement, 600);

    function beginNavigation() {
        setOpenPinKey(null);
        popupOpenerRef.current = null;
        setIsSidebarVisible(false);
        setActiveArea(null);
        setAreaTooltip(null);
        setUnavailableStateName(null);
        // Always fade back in. Relying only on the selection-change effect left the
        // sidebar at opacity 0 whenever the selection did not actually change
        // (e.g. clicking the same pin twice).
        window.requestAnimationFrame(() => setIsSidebarVisible(true));
    }

    function setSidebarScroll(top: number) {
        window.requestAnimationFrame(() => {
            if (sidebarRef.current) {
                sidebarRef.current.scrollTop = top;
            }
            if (mobileScrollRef.current) {
                mobileScrollRef.current.scrollTop = top;
            }
        });
    }

    function focusLevelHeading() {
        window.requestAnimationFrame(() => levelHeadingRef.current?.focus());
    }

    function setSidebarCollapsed(collapsed: boolean) {
        setIsSidebarCollapsed(collapsed);
        setScreenReaderAnnouncement(collapsed ? "Side panel hidden." : "Side panel shown.");
        window.requestAnimationFrame(() => {
            (collapsed ? panelToggleRef.current : levelHeadingRef.current)?.focus();
        });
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

    function showPointerTooltip(event: PointerEvent<Element>, name: string, detail: string) {
        if (event.pointerType === "touch") {
            return;
        }
        clearTooltipTimer();
        const bounds = mapStageRef.current?.getBoundingClientRect();
        if (!bounds) {
            return;
        }
        setAreaTooltip({
            name,
            detail,
            x: Math.min(Math.max(12, bounds.width - 276), Math.max(12, event.clientX - bounds.left + 12)),
            y: Math.max(48, event.clientY - bounds.top - 10),
        });
    }

    function showSvgPointTooltip(svgX: number, svgY: number, name: string, detail: string) {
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
            detail,
            x: Math.min(Math.max(12, bounds.width - 276), Math.max(12, pixelX + 12)),
            y: Math.max(48, pixelY - 12),
        });
    }

    async function openState(stateId: string, selectedStateName: string) {
        if (loadingStateId) {
            return;
        }
        scrollMemory.current.states = (isMobile ? mobileScrollRef.current?.scrollTop : sidebarRef.current?.scrollTop) ?? 0;
        setLoadingStateId(stateId);
        setIsLoading(true);
        setErrorMessage("");
        setPolicyErrorMessage("");
        setStatePolicies([]);
        setStatePolicySearch("");
        setCountySearch("");
        setMunicipalitySearch("");
        setMunicipalPolicySearch("");
        setMuniTab("municipalities");
        setFocusMunicipalityId(null);
        setPolicyVisibleCount(policyPageSize);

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
            setCountyTab(stateCounties.length > 0 ? "counties" : "policies");
            setMapTransform({ scale: 1, x: 0, y: 0 });
            if (isMobile && !isMobileMapFullscreen) {
                setMobileSheetSnap("half");
            }
            setSidebarScroll(0);
            focusLevelHeading();

            try {
                const fetchedPolicies = await getPoliciesForState(stateId, selectedStateName);
                setStatePolicies(fetchedPolicies);
                setScreenReaderAnnouncement(
                    `Viewing ${selectedStateName}: ${fetchedPolicies.length} policy records${stateCounties.length > 0 ? ` and ${stateCounties.length} counties` : ""}.`,
                );
            } catch {
                setPolicyErrorMessage(`Could not load ${selectedStateName} policy records.`);
                setScreenReaderAnnouncement(`Viewing ${selectedStateName}. Policy records could not be loaded.`);
            }
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : `Could not load ${selectedStateName}.`);
        } finally {
            setIsLoading(false);
            setLoadingStateId(null);
        }
    }

    function openCounty(county: MapFeature) {
        if (!selectedCounty) {
            scrollMemory.current.counties = (isMobile ? mobileScrollRef.current?.scrollTop : sidebarRef.current?.scrollTop) ?? 0;
        }
        beginNavigation();
        setSelectedCounty(county);
        setSelectedMunicipality(null);
        setMunicipalitySearch("");
        setMunicipalPolicySearch("");
        setMuniTab("municipalities");
        setFocusMunicipalityId(null);
        setMapTransform({ scale: 1, x: 0, y: 0 });
        if (isMobile && !isMobileMapFullscreen) {
            setMobileSheetSnap("half");
        }
        const count = countyPolicyCounts[county.properties.id] ?? 0;
        setScreenReaderAnnouncement(`Viewing ${formatCountyLabel(county.properties.name)}, ${stateName}, ${count} policy records.`);
        setSidebarScroll(0);
        focusLevelHeading();
    }

    function openMunicipality(place: MapFeature) {
        const county = counties.find((item) => item.properties.id === place.properties.county_id);
        if (!county) {
            return;
        }
        const isChangingCounty = selectedCounty?.properties.id !== county.properties.id;
        if (selectedMunicipality?.properties.id === place.properties.id && !isChangingCounty) {
            // Already selected: just make sure the policy list is showing.
            setMuniTab("policies");
            if (isMobile && !isMobileMapFullscreen) {
                setMobileSheetSnap("half");
            }
            return;
        }

        beginNavigation();
        setSelectedCounty(county);
        setSelectedMunicipality(place);
        setMunicipalPolicySearch("");
        setMuniTab("policies");
        if (isChangingCounty) {
            setMunicipalitySearch("");
            setMapTransform({ scale: 1, x: 0, y: 0 });
        }
        if (isMobile && !isMobileMapFullscreen) {
            setMobileSheetSnap("half");
        }
        // The map zooms to the municipality as soon as the county's projection is ready.
        setFocusMunicipalityId(place.properties.id);
        const total = municipalityTotals[place.properties.id] ?? 0;
        setScreenReaderAnnouncement(`Selected ${place.properties.name} in ${formatCountyLabel(county.properties.name)}, ${total} ${total === 1 ? "policy" : "policies"}.`);
    }

    /** Zoom so the whole town fills most of the map, using the outline's real bounding box. */
    function getMunicipalityFitTransform(place: MapFeature): MapTransform {
        const element = Array.from(mapSvgRef.current?.querySelectorAll<SVGGraphicsElement>("[data-muni-id]") ?? [])
            .find((item) => item.dataset.muniId === place.properties.id);
        const box = element?.getBBox();
        if (!box || !box.width || !box.height) {
            return getFocusTransform(place, project);
        }
        const scale = Math.min(14, Math.max(1.5, Math.min((mapWidth * 0.6) / box.width, (mapHeight * 0.6) / box.height)));
        return {
            scale,
            x: mapWidth / 2 - (box.x + box.width / 2) * scale,
            y: mapHeight / 2 - (box.y + box.height / 2) * scale,
        };
    }

    /** Back out to the whole county from the map without moving keyboard focus away from it. */
    function deselectMunicipalityOnMap() {
        setOpenPinKey(null);
        popupOpenerRef.current = null;
        setSelectedMunicipality(null);
        setFocusMunicipalityId(null);
        setMapTransform({ scale: 1, x: 0, y: 0 });
        setScreenReaderAnnouncement(`Showing all of ${selectedCounty ? formatCountyLabel(selectedCounty.properties.name) : "the county"} again.`);
    }

    function openPolicyPin(pin: PolicyPin, opener: HTMLElement | SVGElement | null) {
        popupOpenerRef.current = opener;
        setAreaTooltip(null);
        setActiveArea(null);
        setOpenPinKey(pin.key);
    }

    function closePolicyPopup(returnFocus = true) {
        const opener = popupOpenerRef.current;
        const key = openPinKey;
        setOpenPinKey(null);
        popupOpenerRef.current = null;
        if (!returnFocus) {
            return;
        }
        // Return focus to whatever opened the popup, or to its pin if that control no longer exists.
        window.requestAnimationFrame(() => {
            const fallback = key
                ? Array.from(mapStageRef.current?.querySelectorAll<SVGElement>("[data-pin-key]") ?? [])
                    .find((element) => element.dataset.pinKey === key)
                : undefined;
            const target = opener && opener.isConnected ? opener : fallback ?? mapSvgRef.current;
            target?.focus();
        });
    }

    function showEntryOnMap(entry: PolicyEntry, opener: HTMLElement) {
        const pin = policyPins.find((item) => item.key === entry.key);
        if (!pin) {
            return;
        }
        if (isMobile) {
            setMobileSheetSnap("peek");
        }
        setMapTransform(getFocusTransform(pin.place, project));
        openPolicyPin(pin, opener);
        mapStageRef.current?.scrollIntoView({ block: "nearest", behavior: scrollBehavior() });
    }

    function showAllStates() {
        beginNavigation();
        setSelectedStateId(null);
        setSelectedCounty(null);
        setSelectedMunicipality(null);
        setStatePolicies([]);
        setStatePolicySearch("");
        setCountySearch("");
        setMunicipalitySearch("");
        setMunicipalPolicySearch("");
        setMuniTab("municipalities");
        setFocusMunicipalityId(null);
        setErrorMessage("");
        setPolicyErrorMessage("");
        setMapTransform(defaultUsTransform);
        setScreenReaderAnnouncement("Viewing United States policy map.");
        setSidebarScroll(scrollMemory.current.states);
        focusLevelHeading();
    }

    function showCounties(options?: { keepFocus?: boolean }) {
        beginNavigation();
        setSelectedCounty(null);
        setSelectedMunicipality(null);
        setMunicipalitySearch("");
        setMunicipalPolicySearch("");
        setMuniTab("municipalities");
        setFocusMunicipalityId(null);
        setMapTransform({ scale: 1, x: 0, y: 0 });
        setScreenReaderAnnouncement(`Viewing all counties in ${stateName}.`);
        setSidebarScroll(scrollMemory.current.counties);
        if (!options?.keepFocus) {
            focusLevelHeading();
        }
    }

    function clearMunicipality() {
        beginNavigation();
        setSelectedMunicipality(null);
        setFocusMunicipalityId(null);
        setMapTransform({ scale: 1, x: 0, y: 0 });
        setScreenReaderAnnouncement(`Cleared municipality selection. Viewing all policies in ${selectedCounty ? formatCountyLabel(selectedCounty.properties.name) : "the county"}.`);
        focusLevelHeading();
    }

    /** One step back: town -> whole county -> state's counties -> United States. Never skips a level. */
    function goBack() {
        if (level === "municipalities" && selectedMunicipality) {
            deselectMunicipalityOnMap();
            return;
        }
        if (level === "municipalities") {
            showCounties({ keepFocus: true });
            return;
        }
        if (level === "counties") {
            showAllStates();
        }
    }

    function projectPin(place: MapFeature) {
        return projectPlacePin(place, project);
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

    function resetView() {
        if (level === "municipalities" && selectedMunicipality) {
            deselectMunicipalityOnMap();
            return;
        }
        if (level !== "states") {
            showAllStates();
            return;
        }
        const target = level === "states" ? defaultUsTransform : { scale: 1, x: 0, y: 0 };
        const alreadyDefault = mapTransform.scale === target.scale
            && mapTransform.x === target.x
            && mapTransform.y === target.y;
        dragStart.current = null;
        pinchStart.current = null;
        setIsDragging(false);
        setAreaTooltip(null);
        setMapTransform({ ...target });
        setScreenReaderAnnouncement(alreadyDefault ? "Map is already at its default view." : "Map view reset.");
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
        if (event.button !== 0 && event.pointerType === "mouse") {
            return;
        }
        activePointers.current.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });

        if (activePointers.current.size === 2) {
            const pts = Array.from(activePointers.current.values());
            const distance = Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY) || 1;
            pinchStart.current = {
                distance,
                scale: mapTransform.scale,
                midX: (pts[0].clientX + pts[1].clientX) / 2,
                midY: (pts[0].clientY + pts[1].clientY) / 2,
                x: mapTransform.x,
                y: mapTransform.y,
            };
            dragStart.current = null;
            setIsDragging(true);
            setAreaTooltip(null);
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
        if (activePointers.current.has(event.pointerId)) {
            activePointers.current.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });
        }

        // Two-finger pinch-to-zoom + pan for touch screens
        if (activePointers.current.size === 2 && pinchStart.current) {
            const pts = Array.from(activePointers.current.values());
            const distance = Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY) || 1;
            const midX = (pts[0].clientX + pts[1].clientX) / 2;
            const midY = (pts[0].clientY + pts[1].clientY) / 2;
            const bounds = event.currentTarget.getBoundingClientRect();
            const pinch = pinchStart.current;
            const minScale = pinch.scale < 1 ? defaultUsScale : 1;
            const nextScale = Math.min(14, Math.max(minScale, pinch.scale * (distance / pinch.distance)));
            const ratio = nextScale / pinch.scale;
            const anchorX = ((pinch.midX - bounds.left) * mapWidth) / bounds.width;
            const anchorY = ((pinch.midY - bounds.top) * mapHeight) / bounds.height;
            const panX = ((midX - pinch.midX) * mapWidth) / bounds.width;
            const panY = ((midY - pinch.midY) * mapHeight) / bounds.height;

            suppressClick.current = true;
            setMapTransform({
                scale: nextScale,
                x: anchorX - (anchorX - pinch.x) * ratio + panX,
                y: anchorY - (anchorY - pinch.y) * ratio + panY,
            });
            return;
        }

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
        activePointers.current.delete(event.pointerId);
        if (activePointers.current.size < 2) {
            pinchStart.current = null;
        }
        if (dragStart.current?.pointerId !== event.pointerId) {
            if (activePointers.current.size === 0) {
                setIsDragging(false);
            }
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

    function openFullscreenList() {
        setIsFullscreenListOpen(true);
        setScreenReaderAnnouncement("Places and policies list opened over the full screen map.");
        window.requestAnimationFrame(() => {
            sidebarRef.current?.focus();
        });
    }

    function clampFullscreenListHeight(height: number) {
        const maxHeight = Math.round(window.innerHeight * 0.9);
        return Math.min(Math.max(height, 140), maxHeight);
    }

    function handleFullscreenListPointerDown(event: PointerEvent<HTMLButtonElement>) {
        const startHeight = sidebarRef.current?.getBoundingClientRect().height ?? window.innerHeight * 0.5;
        fullscreenListDrag.current = { pointerId: event.pointerId, startY: event.clientY, startHeight, moved: false };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function handleFullscreenListPointerMove(event: PointerEvent<HTMLButtonElement>) {
        const drag = fullscreenListDrag.current;
        if (!drag || drag.pointerId !== event.pointerId) {
            return;
        }
        const deltaY = event.clientY - drag.startY;
        if (!drag.moved && Math.abs(deltaY) < 6) {
            return;
        }
        drag.moved = true;
        setFullscreenListHeight(clampFullscreenListHeight(drag.startHeight - deltaY));
    }

    function handleFullscreenListPointerUp(event: PointerEvent<HTMLButtonElement>) {
        const drag = fullscreenListDrag.current;
        if (!drag || drag.pointerId !== event.pointerId) {
            return;
        }
        fullscreenListDrag.current = null;
        // A drag resizes the panel; a plain tap falls through to the click handler, which hides it.
        suppressFullscreenListClick.current = drag.moved;
    }

    function resizeFullscreenList(delta: number) {
        const current = sidebarRef.current?.getBoundingClientRect().height ?? window.innerHeight * 0.5;
        setFullscreenListHeight(clampFullscreenListHeight(current + delta));
        setScreenReaderAnnouncement(delta > 0 ? "List panel taller." : "List panel shorter.");
    }

    function handleFullscreenListHandleKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
            return;
        }
        event.preventDefault();
        resizeFullscreenList(event.key === "ArrowUp" ? 48 : -48);
    }

    function closeFullscreenList() {
        setIsFullscreenListOpen(false);
        setScreenReaderAnnouncement("Places and policies list closed. Map is still full screen.");
        window.requestAnimationFrame(() => {
            mobileFullscreenButtonRef.current?.focus();
        });
    }

    async function exitMobileMapFullscreen() {
        setIsMobileMapFullscreen(false);
        setIsFullscreenListOpen(false);
        setScreenReaderAnnouncement("Exited full screen map.");
        if (document.fullscreenElement) {
            try {
                await document.exitFullscreen();
            } catch {
                // Ignore if already exited
            }
        }
        window.requestAnimationFrame(() => {
            mobileFullscreenButtonRef.current?.focus();
        });
    }

    // Mobile "fullscreen" is a fixed, portaled overlay that covers the whole viewport no matter where the page is
    // scrolled (the page behind it is frozen while it is open). On browsers that support the Fullscreen API
    // (Android Chrome, iPadOS), the browser's own fullscreen is requested on <html> as well, so the address bar
    // and system UI hide too. It is deliberately NOT requested on the map section: that element is re-mounted into
    // document.body when this turns on, so a request on the old element would be dropped mid-toggle. iPhone Safari
    // has no Fullscreen API for regular elements, so there the overlay (sized with 100dvh) is the full screen view.
    async function toggleMobileMapFullscreen() {
        if (isMobileMapFullscreen) {
            await exitMobileMapFullscreen();
            return;
        }
        setIsMobileMapFullscreen(true);
        setScreenReaderAnnouncement("Map expanded to full screen.");
        // Must be called synchronously from the tap so the browser accepts it as a user gesture.
        const root = document.documentElement;
        if (document.fullscreenEnabled && typeof root.requestFullscreen === "function") {
            try {
                await root.requestFullscreen({ navigationUI: "hide" });
            } catch {
                // Native fullscreen was refused; the overlay already fills the viewport, so nothing else to do.
            }
        }
    }

    function cycleMobileSheetSnap() {
        setMobileSheetSnap((current) => {
            const next = current === "half" ? "full" : current === "full" ? "peek" : "half";
            setScreenReaderAnnouncement(
                next === "full"
                    ? "List panel expanded."
                    : next === "peek"
                        ? "List panel minimized to show more map."
                        : "List panel set to half screen.",
            );
            return next;
        });
    }

    function handleSheetPointerDown(event: PointerEvent<HTMLButtonElement>) {
        sheetDragStart.current = { pointerId: event.pointerId, startY: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
    }

    function handleSheetPointerUp(event: PointerEvent<HTMLButtonElement>) {
        const start = sheetDragStart.current;
        if (!start || start.pointerId !== event.pointerId) {
            return;
        }
        sheetDragStart.current = null;
        suppressSheetClick.current = true;
        const deltaY = event.clientY - start.startY;
        if (Math.abs(deltaY) < 18) {
            cycleMobileSheetSnap();
            return;
        }
        if (deltaY < 0) {
            setMobileSheetSnap((current) => (current === "peek" ? "half" : "full"));
            setScreenReaderAnnouncement("List panel expanded.");
        } else {
            setMobileSheetSnap((current) => (current === "full" ? "half" : "peek"));
            setScreenReaderAnnouncement("List panel minimized.");
        }
    }

    function highlightArea(kind: ActiveArea["kind"], id: string) {
        return () => setActiveArea({ kind, id });
    }

    function clearHighlight() {
        setActiveArea(null);
    }

    function isAreaHighlighted(kind: ActiveArea["kind"], id: string) {
        return activeArea?.kind === kind && activeArea.id === id;
    }

    /** Sort dropdown plus an optional "show empty" checkbox, shared by every list. */
    function renderListOptions(emptyNoun?: string, hiddenCount = 0) {
        return (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <label className="flex items-center gap-2 text-xs text-gray-700">
                    <span>Sort by</span>
                    <select
                        className={styles.select}
                        onChange={(event) => setSortMode(event.target.value as SortMode)}
                        value={sortMode}
                    >
                        <option value="count">Most policies</option>
                        <option value="name">A–Z</option>
                    </select>
                </label>
                {emptyNoun && (
                    <label className="flex min-h-11 md:min-h-9 items-center gap-2 text-xs text-gray-700">
                        <input
                            checked={showEmpty}
                            className="h-4 w-4 accent-darker-green"
                            onChange={(event) => setShowEmpty(event.target.checked)}
                            type="checkbox"
                        />
                        <span>
                            Show {emptyNoun} with no policies
                            {!showEmpty && hiddenCount > 0 ? ` (${hiddenCount})` : ""}
                        </span>
                    </label>
                )}
            </div>
        );
    }

    function renderPolicyList(
        policies: MapPolicy[],
        totalCount: number,
        onShowMore: () => void,
        terms: string[],
        fallbackTitle: string,
        keyPrefix: string,
    ) {
        const remaining = totalCount - policies.length;
        return (
            <>
                {policies.map((policy, index) => (
                    <PolicyCard
                        fallbackTitle={fallbackTitle}
                        key={policy.policy_id ?? policy._id ?? `${keyPrefix}-${index}`}
                        policy={policy}
                        terms={terms}
                    />
                ))}
                {remaining > 0 && (
                    <button className={styles.showMore} onClick={onShowMore} type="button">
                        Show {Math.min(policyPageSize, remaining)} more ({remaining} remaining)
                    </button>
                )}
            </>
        );
    }

    function renderPinGraphic(pin: PolicyPin, highlighted: boolean) {
        const size = policyPinSize + (highlighted ? policyPinHighlightGrowth : 0);
        const pinPath = `M0,${size * 1.5} C-${size / 2},${size * 0.7} -${size},-${size / 4} -${size},-${size} A${size},${size} 0 1 1 ${size},-${size} C${size},-${size / 4} ${size / 2},${size * 0.7} 0,${size * 1.5} Z`;
        return (
            <>
                <path
                    aria-hidden="true"
                    className={`pointer-events-none fill-none stroke-white ${highlighted ? "map-highlight-outline" : "map-base-outline"}`}
                    d={pinPath}
                    vectorEffect="non-scaling-stroke"
                />
                <path
                    className={`${pin.isDemo ? "fill-amber-300" : "fill-darker-green"} ${highlighted ? "stroke-black map-selected-outline" : pin.isDemo ? "stroke-amber-950 stroke-1" : "stroke-darkest-green stroke-1"}`}
                    d={pinPath}
                    strokeDasharray={pin.isDemo ? "3 2" : undefined}
                    vectorEffect="non-scaling-stroke"
                />
                <circle className="fill-white" cx="0" cy={-size} r={size / 3} />
            </>
        );
    }

    function pinTransform(pin: PolicyPin) {
        return `translate(${pin.x} ${pin.y}) scale(${1 / mapTransform.scale}) translate(${pin.dx} ${pin.dy})`;
    }

    function renderMunicipalityShapes() {
        const countyFill = selectedCounty
            ? getLocalHeatBin(
                (countyPolicyCounts[selectedCounty.properties.id] ?? 0)
                + (demoPoliciesByCounty[selectedCounty.properties.id]?.length ?? 0),
            ).fill
            : "fill-background";
        const pathFor = (place: MapFeature) => townPaths[place.properties.id] ?? getFeaturePath(place, project);
        return (
            <>
                <g aria-label="Municipalities" role="group">
                    {allCountyMunicipalities.map((place) => {
                        const id = place.properties.id;
                        const count = municipalityPolicyCounts[id] ?? 0;
                        const demoCount = municipalityDemoPolicies[id]?.length ?? 0;
                        const detail = `${count} ${count === 1 ? "policy record" : "policy records"}${demoCount > 0 ? ` · ${demoCount} demo sample${demoCount === 1 ? "" : "s"}` : ""}`;
                        const isSelected = selectedMunicipality?.properties.id === id;
                        const activateTown = { kind: "municipality", id } as const;
                        const toggleTown = () => (isSelected ? deselectMunicipalityOnMap() : openMunicipality(place));
                        return (
                            <path
                                aria-label={`${place.properties.name}: ${detail}. ${isSelected ? "Selected. Activate to show the whole county again" : "Activate to zoom in and list its policies"}`}
                                aria-pressed={isSelected}
                                className={`${styles.availableArea} ${countyFill}`}
                                d={pathFor(place)}
                                data-muni-id={id}
                                key={id}
                                onBlur={() => {
                                    setActiveArea(null);
                                    setAreaTooltip(null);
                                }}
                                onClick={toggleTown}
                                onFocus={() => {
                                    setActiveArea(activateTown);
                                    const [cx, cy] = project(getFeatureCenter(place));
                                    showSvgPointTooltip(cx, cy, place.properties.name, detail);
                                }}
                                onKeyDown={onActivateKey(toggleTown)}
                                onPointerEnter={(event) => {
                                    setActiveArea(activateTown);
                                    showPointerTooltip(event, place.properties.name, detail);
                                }}
                                onPointerLeave={() => {
                                    setActiveArea(null);
                                    scheduleTooltipClose();
                                }}
                                onPointerMove={(event) => showPointerTooltip(event, place.properties.name, detail)}
                                role="button"
                                tabIndex={0}
                                vectorEffect="non-scaling-stroke"
                            />
                        );
                    })}
                </g>
                {allCountyMunicipalities.map((place) => (
                    <path
                        aria-hidden="true"
                        className={styles.outerBoundary}
                        d={pathFor(place)}
                        key={`outer-town-${place.properties.id}`}
                        vectorEffect="non-scaling-stroke"
                    />
                ))}
                {selectedMunicipality && (
                    <g aria-hidden="true" className="pointer-events-none">
                        <path className="fill-none stroke-white map-highlight-outline" d={pathFor(selectedMunicipality)} vectorEffect="non-scaling-stroke" />
                        <path className="fill-none stroke-black map-selected-outline" d={pathFor(selectedMunicipality)} vectorEffect="non-scaling-stroke" />
                    </g>
                )}
            </>
        );
    }

    function renderPolicyPins() {
        const isPinActive = (pin: PolicyPin) =>
            (activeArea?.kind === "pin" && activeArea.id === pin.key)
            || (activeArea?.kind === "municipality" && activeArea.id === pin.place.properties.id);
        const highlightedPin = policyPins.find((pin) => pin.key === openPinKey) ?? policyPins.find(isPinActive);
        return (
            <>
                <g aria-label="Policy pins" role="group">
                    {policyPins.map((pin) => {
                        const isOpen = pin.key === openPinKey;
                        const highlighted = isOpen || isPinActive(pin);
                        const tooltipDetail = `${pin.placeName}${pin.isDemo ? " · demo sample" : ""}`;
                        const activatePin = { kind: "pin", id: pin.key } as const;
                        return (
                            <g
                                aria-controls={isOpen ? "policy-popup" : undefined}
                                aria-expanded={isOpen}
                                aria-haspopup="dialog"
                                aria-label={`${pin.title}. ${pin.placeName}${pin.isDemo ? ". Demo sample, fictional" : ""}. Activate to open summary`}
                                className="cursor-pointer outline-none focus:outline-none focus-visible:outline-none"
                                data-pin-key={pin.key}
                                key={pin.key}
                                onBlur={() => {
                                    setActiveArea(null);
                                    setAreaTooltip(null);
                                }}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    openPolicyPin(pin, event.currentTarget);
                                }}
                                onFocus={() => {
                                    setActiveArea(activatePin);
                                    showSvgPointTooltip(pin.x + pin.dx / mapTransform.scale, pin.y + pin.dy / mapTransform.scale, pin.title, tooltipDetail);
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        openPolicyPin(pin, event.currentTarget);
                                    }
                                }}
                                onPointerEnter={(event) => {
                                    setActiveArea(activatePin);
                                    showPointerTooltip(event, pin.title, tooltipDetail);
                                }}
                                onPointerLeave={() => {
                                    setActiveArea(null);
                                    scheduleTooltipClose();
                                }}
                                onPointerMove={(event) => showPointerTooltip(event, pin.title, tooltipDetail)}
                                role="button"
                                tabIndex={0}
                                transform={pinTransform(pin)}
                            >
                                {renderPinGraphic(pin, highlighted)}
                            </g>
                        );
                    })}
                </g>
                {highlightedPin && (
                    <g aria-hidden="true" className="pointer-events-none" transform={pinTransform(highlightedPin)}>
                        {renderPinGraphic(highlightedPin, true)}
                    </g>
                )}
            </>
        );
    }

    const backTarget = level === "municipalities"
        ? selectedMunicipality
            ? formatCountyLabel(selectedCounty?.properties.name ?? "the county")
            : stateName
        : level === "counties"
            ? "the United States"
            : "";

    const captionText = (
        <>
            {level === "states"
                ? "Select any shaded state to view its policy records."
                : level === "counties"
                    ? hasLocalBoundaries
                        ? showDemo
                            ? `${stateName}: county fill combines policy records with fictional demo samples so the heat bands can be previewed.`
                                : `${stateName}: county fill shows policy records only.`
                        : `${stateName}: showing live state policy records (county boundaries not yet mapped).`
                    : `${stateName} · ${formatCountyLabel(selectedCounty?.properties.name ?? "")}: county color shows the policy count. Select a town outline to zoom in, or a pin to read a policy summary.`}
        </>
    );

    const captionContent = <p className={styles.mapCaption}>{captionText}</p>;

    const legendPinPath = "M0,7.5 C-2.5,3.5 -5,-1.25 -5,-5 A5,5 0 1 1 5,-5 C5,-1.25 2.5,3.5 0,7.5 Z";
    const legendInnerContent = (
        <>
            <p className="font-semibold text-darkest-green">
                {level === "states"
                    ? "Policy records by state"
                    : level === "municipalities"
                        ? "Policy pins"
                        : showDemo ? "County heat map (policy records + demo)" : "County heat map (policy records only)"}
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
                    <p className="mt-2">
                        {isMobile ? "Tap any green state to view its policy count and records." : "Hover over or focus a state to see its policy count."}
                    </p>
                </>
            ) : level === "municipalities" ? (
                <>
                    <p className="mt-1">County color (policy count)</p>
                    <ul className="mt-1 grid grid-cols-4 gap-1 text-center">
                        {localHeatBins.map((bin) => (
                            <li className="flex flex-col items-center gap-1" key={bin.label}>
                                <span aria-hidden="true" className={`h-3 w-full border border-darkest-green ${bin.swatch}`} />
                                <span>{bin.label}</span>
                            </li>
                        ))}
                    </ul>
                    <ul className="mt-2 flex flex-col gap-1.5">
                        <li className="flex items-center gap-2">
                            <svg aria-hidden="true" className="h-4 w-4 shrink-0" viewBox="0 0 16 16">
                                <path className="fill-none stroke-white" d="M2 12 L6 4 L11 9 L14 3" strokeWidth="3.5" />
                                <path className="fill-none stroke-black" d="M2 12 L6 4 L11 9 L14 3" strokeWidth="1.2" />
                            </svg>
                            <span>Municipality outline (select to zoom)</span>
                        </li>
                        <li className="flex items-center gap-2">
                            <svg aria-hidden="true" className="h-5 w-4 shrink-0" viewBox="-7 -12 14 21">
                                <path className="fill-darker-green stroke-darkest-green" d={legendPinPath} strokeWidth="1" />
                                <circle className="fill-white" cx="0" cy="-5" r="1.7" />
                            </svg>
                            <span>Policy record</span>
                        </li>
                        {showDemo && (
                            <li className="flex items-center gap-2">
                                <svg aria-hidden="true" className="h-5 w-4 shrink-0" viewBox="-7 -12 14 21">
                                    <path className="fill-amber-300 stroke-amber-950" d={legendPinPath} strokeDasharray="2 1.5" strokeWidth="1" />
                                    <circle className="fill-white" cx="0" cy="-5" r="1.7" />
                                </svg>
                                <span>Demo sample (fictional, dashed outline)</span>
                            </li>
                        )}
                    </ul>
                    <label className="mt-2 flex min-h-11 md:min-h-9 items-center gap-2 font-medium text-darkest-green">
                        <input
                            checked={showDemo}
                            className="h-4 w-4 accent-darker-green"
                            onChange={(event) => setShowDemo(event.target.checked)}
                            type="checkbox"
                        />
                        Show demo samples
                    </label>
                    <p className="mt-2">
                        Each pin is one policy: select it for a summary and a link to the policy page.
                        Pins in the same town fan out around its location.
                    </p>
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
                    <label className="mt-2 flex min-h-11 md:min-h-9 items-center gap-2 font-medium text-darkest-green">
                        <input
                            checked={showDemo}
                            className="h-4 w-4 accent-darker-green"
                            onChange={(event) => setShowDemo(event.target.checked)}
                            type="checkbox"
                        />
                        Include demo samples in heat map
                    </label>
                    <p className="mt-2">
                        {showDemo
                            ? "County fill uses policy records plus fictional demo samples to preview the count bands. "
                            : "County fill uses policy records only. "}
                        Pin color and size show policy-record counts.
                    </p>
                </>
            )}
        </>
    );

    const legendContent = (
        <div
            aria-label={level === "municipalities" ? "Policy pin legend" : "Policy count legend"}
            className={styles.mapLegend}
            role="region"
        >
            {legendInnerContent}
        </div>
    );

    /** Shared interactive map canvas (SVG + layers) used by both mobile and desktop layouts */
    const renderInteractiveSvg = (svgClassName: string) => (
        <svg
            aria-describedby="map-text-summary map-keyboard-instructions"
            aria-label={mapAriaLabel}
            className={`${svgClassName} ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
            onClickCapture={(event) => {
                if (suppressClick.current) {
                    event.preventDefault();
                    event.stopPropagation();
                    suppressClick.current = false;
                }
            }}
            onClick={() => {
                if (openPinKey) {
                    closePolicyPopup(false);
                }
            }}
            onDoubleClick={(event) => zoomMap(1.5, event.clientX, event.clientY)}
            onKeyDown={handleMapKeyDown}
            onPointerCancel={handlePointerUp}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            ref={mapSvgRef}
            aria-roledescription="map"
            role="group"
            tabIndex={0}
            viewBox={`0 0 ${mapWidth} ${mapHeight}`}
        >
            <g
                transform={`translate(${mapTransform.x} ${mapTransform.y}) scale(${mapTransform.scale})`}
                className={isDragging ? "" : "transition-transform duration-200 ease-out motion-reduce:transition-none"}
            >
                {level === "states" && projectionFeatures.map((state) => {
                    const id = state.properties.id;
                    const count = policyCounts[id] ?? 0;
                    const isAvailable = count > 0 || statesWithLocalBoundaries.has(id);
                    const stateNameForFeature = state.properties.name;
                    const activateState = { kind: "state", id } as const;
                    const unit = count === 1 ? "policy record" : "policy records";
                    const bin = getStateHeatBin(count);
                    const countDescription = isPolicyCountUnavailable
                        ? "policy count unavailable"
                        : `${count} ${unit}`;

                    if (!isAvailable) {
                        return (
                            <path
                                aria-hidden="true"
                                className={styles.unavailableArea}
                                d={getFeaturePath(state, project)}
                                key={id}
                                onClick={() => {
                                    if (isMobile) {
                                        setUnavailableStateName(stateNameForFeature);
                                    }
                                }}
                                onMouseEnter={() => {
                                    setUnavailableStateName(stateNameForFeature);
                                    setAreaTooltip(null);
                                }}
                                onMouseLeave={() => setUnavailableStateName(null)}
                                vectorEffect="non-scaling-stroke"
                            >
                                <title>{stateNameForFeature}: {isPolicyCountUnavailable ? "policy count unavailable" : "no policy records"}</title>
                            </path>
                        );
                    }

                    return (
                        <path
                            aria-label={`${stateNameForFeature}: ${countDescription}. Activate to explore`}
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
                                showSvgPointTooltip(cx, cy, stateNameForFeature, countDescription);
                            }}
                            onKeyDown={onActivateKey(() => void openState(id, stateNameForFeature))}
                            onPointerEnter={(event) => {
                                setActiveArea(activateState);
                                showPointerTooltip(event, stateNameForFeature, countDescription);
                            }}
                            onPointerLeave={() => {
                                setActiveArea(null);
                                scheduleTooltipClose();
                            }}
                            onPointerMove={(event) => showPointerTooltip(event, stateNameForFeature, `${count} ${unit}`)}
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
                    const unit = `${count === 1 ? "policy record" : "policy records"}${demoCount > 0 ? ` · ${demoCount} demo sample${demoCount === 1 ? "" : "s"}` : ""}`;
                    const countyLabel = formatCountyLabel(county.properties.name);
                    return (
                        <path
                            aria-label={selectedCounty
                                ? `${countyLabel}: ${count} ${unit}`
                                : `${countyLabel}: ${count} ${unit}. Activate to explore`}
                            className={`${selectedCounty ? "stroke-none outline-none" : styles.availableArea} ${getLocalHeatBin(heatCount).fill}`}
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
                                    showSvgPointTooltip(cx, cy, countyLabel, `${count} ${unit}`);
                                }
                            }}
                            onKeyDown={selectedCounty ? undefined : onActivateKey(() => openCounty(county))}
                            onPointerEnter={(event) => {
                                if (!selectedCounty) {
                                    setActiveArea(activateCounty);
                                }
                                showPointerTooltip(event, countyLabel, `${count} ${unit}`);
                            }}
                            onPointerLeave={() => {
                                setActiveArea(null);
                                scheduleTooltipClose();
                            }}
                            onPointerMove={(event) => showPointerTooltip(event, countyLabel, `${count} ${unit}`)}
                            role={selectedCounty ? "img" : "button"}
                            tabIndex={selectedCounty ? -1 : 0}
                            vectorEffect="non-scaling-stroke"
                        >
                            <title>{countyLabel}: {count} {unit}{selectedCounty ? "" : " · select to explore"}</title>
                        </path>
                    );
                })}

                {level === "counties" && counties.map((county) => (
                    <path
                        aria-hidden="true"
                        className={styles.outerBoundary}
                        d={getFeaturePath(county, project)}
                        key={`outer-county-${county.properties.id}`}
                        vectorEffect="non-scaling-stroke"
                    />
                ))}

                {level === "municipalities" && renderMunicipalityShapes()}

                {outlinedFeature && (
                    <>
                        <path
                            aria-hidden="true"
                            className="pointer-events-none fill-none stroke-white map-highlight-outline"
                            d={outlinedPath}
                            vectorEffect="non-scaling-stroke"
                        />
                        <path
                            aria-hidden="true"
                            className="pointer-events-none fill-none stroke-black map-selected-outline"
                            d={outlinedPath}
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
                    const unit = `${count === 1 ? "policy record" : "policy records"}${demoCount > 0 ? ` · ${demoCount} demo sample${demoCount === 1 ? "" : "s"}` : ""}`;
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
                                showSvgPointTooltip(x, y, place.properties.name, `${count} ${unit}`);
                            }}
                            onKeyDown={onActivateKey(() => openMunicipality(place))}
                            onPointerEnter={(event) => {
                                setActiveArea(activatePin);
                                showPointerTooltip(event, place.properties.name, `${count} ${unit}`);
                            }}
                            onPointerLeave={() => {
                                setActiveArea(null);
                                scheduleTooltipClose();
                            }}
                            onPointerMove={(event) => showPointerTooltip(event, place.properties.name, `${count} ${unit}`)}
                            role="button"
                            tabIndex={0}
                            transform={`translate(${x} ${y}) scale(${1 / mapTransform.scale})`}
                        >
                            {isHighlighted && (
                                <path
                                    aria-hidden="true"
                                    className="pointer-events-none fill-none stroke-white map-highlight-outline"
                                    d={pinPath}
                                    vectorEffect="non-scaling-stroke"
                                />
                            )}
                            <path
                                d={pinPath}
                                className={`${bin.fill} ${isHighlighted ? "stroke-black map-selected-outline" : "stroke-darkest-green stroke-1"}`}
                                vectorEffect="non-scaling-stroke"
                            />
                            <circle className="fill-white" cx="0" cy={-size} r={size / 3} />
                            <title>{place.properties.name}: {count} {unit} · select to explore</title>
                        </g>
                    );
                })}

                {level === "municipalities" && renderPolicyPins()}
            </g>
        </svg>
    );

    /** Shared policy popup dialog content (rendered as floating card on desktop, accessible modal sheet on mobile) */
    const renderPolicyPopup = () => {
        if (!openPin) {
            return null;
        }
        return (
            <>
                {isMobile && (
                    <div
                        aria-hidden="true"
                        className="map-app-backdrop map-backdrop-blur fixed inset-0 z-40"
                        onClick={() => closePolicyPopup(false)}
                    />
                )}
                <div
                    aria-labelledby="policy-popup-title"
                    aria-modal={isMobile ? true : undefined}
                    className={isMobile ? styles.mobilePinPopup : styles.pinPopup}
                    id="policy-popup"
                    key={openPin.key}
                    onKeyDown={(event) => {
                        if (event.key === "Escape") {
                            event.stopPropagation();
                            closePolicyPopup();
                            return;
                        }
                        if (isMobile && event.key === "Tab" && popupRef.current) {
                            const focusables = Array.from(
                                popupRef.current.querySelectorAll<HTMLElement>(
                                    'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
                                ),
                            );
                            if (focusables.length === 0) {
                                return;
                            }
                            const first = focusables[0];
                            const last = focusables[focusables.length - 1];
                            if (event.shiftKey && document.activeElement === first) {
                                event.preventDefault();
                                last.focus();
                            } else if (!event.shiftKey && document.activeElement === last) {
                                event.preventDefault();
                                first.focus();
                            }
                        }
                    }}
                    ref={popupRef}
                    role="dialog"
                    style={isMobile ? undefined : { left: `${popupPos?.left ?? popupMargin}px`, top: `${popupPos?.top ?? popupMargin}px` }}
                    tabIndex={-1}
                >
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-col gap-1">
                            {openPin.isDemo && (
                                <span className="w-fit rounded border border-amber-700 bg-amber-50 px-1.5 py-0.5 text-xs font-semibold text-amber-950">
                                    Demo sample — fictional
                                </span>
                            )}
                            <h3 className="font-semibold leading-snug text-darkest-green" id="policy-popup-title">{openPin.title}</h3>
                        </div>
                        <button
                            aria-label="Close policy summary"
                            className={`${styles.headerButton} shrink-0`}
                            onClick={() => closePolicyPopup()}
                            title="Close policy summary"
                            type="button"
                        >
                            <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />
                            </svg>
                        </button>
                    </div>

                    <dl className="map-detail-grid mt-2 gap-x-3 gap-y-0.5 text-xs text-gray-700">
                        <dt>Location</dt>
                        <dd className="font-medium text-gray-900">{openPin.placeName}, {formatCountyLabel(openPin.countyName)}, {stateName}</dd>
                        {openPin.status && (<><dt>Status</dt><dd className="font-medium text-gray-900">{openPin.status}</dd></>)}
                        {openPin.date && (<><dt>Last action</dt><dd className="font-medium text-gray-900">{openPin.date}</dd></>)}
                        {openPin.billNumber && (<><dt>Number</dt><dd className="font-medium text-gray-900">{openPin.billNumber}</dd></>)}
                        {openPin.sourceName && (<><dt>Source</dt><dd className="font-medium text-gray-900">{openPin.sourceName}</dd></>)}
                    </dl>

                    <h4 className="mt-3 text-xs font-semibold text-darkest-green">Summary</h4>
                    <div
                        aria-label="Policy summary (scrollable)"
                        className={`mt-1 max-h-36 overflow-y-auto overscroll-contain rounded-md bg-background p-2.5 text-sm leading-5 ${focusRing}`}
                        role="region"
                        tabIndex={0}
                    >
                        {openPin.summary || "No summary is available for this policy yet."}
                    </div>

                    {openPin.pageUrl ? (
                        <a className={styles.searchNavButton} href={openPin.pageUrl} rel="noreferrer" target="_blank">
                            <span>View policy page<span className="sr-only"> for {openPin.title}</span></span>
                            <NewTabIcon />
                        </a>
                    ) : (
                        <p className="mt-3 rounded-lg bg-background p-2 text-xs leading-5 text-gray-700">
                            {openPin.isDemo
                                ? "This demo sample is fictional, so it has no policy page."
                                : "A policy page link is not available for this record."}
                        </p>
                    )}
                </div>
            </>
        );
    };

    /** Shared navigation & list body used inside the desktop sidebar and the mobile bottom sheet */
    const renderNavigationBody = () => (
        <>
            <nav aria-label="Breadcrumb" className="px-4 pb-1 pt-2.5 md:px-5 md:pt-4">
                <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs md:text-sm">
                    <li>
                        {level === "states" ? (
                            <span aria-current="page" className="font-semibold text-darkest-green">United States</span>
                        ) : (
                            <button className={styles.crumbLink} onClick={showAllStates} type="button">United States</button>
                        )}
                    </li>
                    {selectedStateId && (
                        <>
                            <li aria-hidden="true" className="text-gray-700">/</li>
                            <li>
                                {selectedCounty ? (
                                    <button className={styles.crumbLink} onClick={() => showCounties()} type="button">{stateName}</button>
                                ) : (
                                    <span aria-current="page" className="font-semibold text-darkest-green">{stateName}</span>
                                )}
                            </li>
                        </>
                    )}
                    {selectedCounty && (
                        <>
                            <li aria-hidden="true" className="text-gray-700">/</li>
                            <li>
                                {selectedMunicipality ? (
                                    <button className={styles.crumbLink} onClick={clearMunicipality} type="button">
                                        {formatCountyLabel(selectedCounty.properties.name)}
                                    </button>
                                ) : (
                                    <span aria-current="page" className="font-semibold text-darkest-green">
                                        {formatCountyLabel(selectedCounty.properties.name)}
                                    </span>
                                )}
                            </li>
                        </>
                    )}
                    {selectedMunicipality && (
                        <>
                            <li aria-hidden="true" className="text-gray-700">/</li>
                            <li>
                                <span aria-current="page" className="font-semibold text-darkest-green">{selectedMunicipality.properties.name}</span>
                            </li>
                        </>
                    )}
                </ol>
            </nav>

            <div className={styles.locationIntro}>
                <h3 className="text-base font-semibold text-darkest-green outline-none" ref={levelHeadingRef} tabIndex={-1}>
                    {level === "states"
                        ? "Choose a state or federal scope"
                        : level === "counties"
                            ? stateName
                            : formatCountyLabel(selectedCounty?.properties.name ?? "")}
                </h3>
                <p className="mt-1 text-xs leading-5 text-gray-700 md:text-sm">
                    {level === "states"
                        ? "Shaded states have live policy records. New Jersey and California also show local records when available."
                        : level === "counties"
                            ? hasLocalBoundaries
                                ? "Browse live state policies, or pick a county to inspect matching local policies."
                                : "Browse live state policy records below."
                            : `Each pin on the map is one policy in ${formatCountyLabel(selectedCounty?.properties.name ?? "")}. Select a pin for a summary, or browse the tabs below.`}
                </p>
                {(policyErrorMessage || summaryErrorMessage) && (
                    <p className="mt-2 rounded-lg bg-background p-2 text-xs md:text-sm text-darkest-green" role="status">
                        {policyErrorMessage || summaryErrorMessage}
                    </p>
                )}
            </div>

            {/* ---------- States level ---------- */}
            {level === "states" && (
                <>
                    <div className={styles.stickyControls}>
                        {showFederal && (
                            <Tabs
                                idPrefix="scope"
                                label="Policy scope"
                                onChange={setScope}
                                options={[
                                    { value: "states", label: "States" },
                                    { value: "federal", label: `Federal (${federalPolicyCount})` },
                                ]}
                                value={effectiveScope}
                            />
                        )}
                        {effectiveScope === "states" && (
                            <>
                                <SearchField
                                    id="state-filter-search"
                                    label="Find a state"
                                    onChange={setStateSearch}
                                    onFocusExpand={isMobile ? () => setMobileSheetSnap("full") : undefined}
                                    placeholder="Find a state (name or abbreviation)"
                                    value={stateSearch}
                                />
                                {renderListOptions()}
                            </>
                        )}
                    </div>

                    <div
                        aria-labelledby={showFederal ? `scope-tab-${effectiveScope}` : undefined}
                        className={styles.locationList}
                        id="scope-panel"
                        role={showFederal ? "tabpanel" : undefined}
                    >
                        {effectiveScope === "federal" ? (
                            federalPolicies.length === 0 && !summaryErrorMessage ? (
                                <ListSkeleton label="Loading federal policies" />
                            ) : (
                                renderPolicyList(
                                    visibleFederalPolicies,
                                    federalPolicies.length,
                                    () => setFederalVisibleCount((current) => current + policyPageSize),
                                    [],
                                    "Untitled federal policy",
                                    "fed",
                                )
                            )
                        ) : (
                            <>
                                <h4 className="text-xs font-semibold uppercase tracking-wide text-darkest-green md:text-sm md:normal-case md:tracking-normal">
                                    {isPolicyCountUnavailable
                                        ? "State policy records unavailable"
                                        : `States with policy records (${explorableStates.length})`}
                                </h4>
                                {isSummaryLoading ? (
                                    <ListSkeleton label="Loading states" />
                                ) : isPolicyCountUnavailable ? (
                                    <EmptyMessage>State policy records could not be loaded. Please try again later.</EmptyMessage>
                                ) : explorableStates.length === 0 ? (
                                    <EmptyMessage>
                                        {stateSearch.trim()
                                            ? <>No states match “{stateSearch.trim()}”. <button className={styles.inlineAction} onClick={() => setStateSearch("")} type="button">Clear search</button></>
                                            : "No state policy records are available yet."}
                                    </EmptyMessage>
                                ) : (
                                    explorableStates.map((state) => {
                                        const id = state.properties.id;
                                        const hasLocal = statesWithLocalBoundaries.has(id);
                                        return (
                                            <PlaceCard
                                                count={policyCounts[id] ?? 0}
                                                hint={hasLocal ? "Local boundaries available" : undefined}
                                                isBusy={loadingStateId === id}
                                                isHighlighted={isAreaHighlighted("state", id)}
                                                key={id}
                                                name={state.properties.name}
                                                onClearHighlight={clearHighlight}
                                                onClick={() => void openState(id, state.properties.name)}
                                                onHighlight={highlightArea("state", id)}
                                            />
                                        );
                                    })
                                )}
                            </>
                        )}
                    </div>
                </>
            )}

            {/* ---------- Counties level ---------- */}
            {level === "counties" && (
                <>
                    <div className={styles.stickyControls}>
                        {hasLocalBoundaries && (
                            <Tabs
                                idPrefix="county-view"
                                label="State view"
                                onChange={setCountyTab}
                                options={[
                                    { value: "counties", label: `Counties (${counties.length})` },
                                    {
                                        value: "policies",
                                        label: arePoliciesLoading && statePolicies.length === 0
                                            ? "State Policies"
                                            : `State Policies (${statePolicies.length})`,
                                    },
                                ]}
                                value={effectiveCountyTab}
                            />
                        )}

                        {effectiveCountyTab === "policies" ? (
                            <div className="relative">
                                <label className="sr-only" htmlFor="state-policy-search">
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
                                    inputMode="search"
                                    onBlur={() => setIsStatePolicyAutocompleteOpen(false)}
                                    onChange={(event) => {
                                        setStatePolicySearch(event.target.value);
                                        setActiveStatePolicySuggestion(-1);
                                        setIsStatePolicyAutocompleteOpen(true);
                                    }}
                                    onFocus={() => {
                                        setIsStatePolicyAutocompleteOpen(true);
                                        if (isMobile) {
                                            setMobileSheetSnap("full");
                                        }
                                    }}
                                    onKeyDown={(event) => {
                                        if (event.key === "Escape" && statePolicySearch && !isStatePolicyAutocompleteOpen) {
                                            event.stopPropagation();
                                            setStatePolicySearch("");
                                            return;
                                        }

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
                                    placeholder={`Search ${stateName} policy titles`}
                                    role="combobox"
                                    spellCheck={false}
                                    type="text"
                                    value={statePolicySearch}
                                />
                                {statePolicySearch && (
                                    <ClearButton
                                        label="Clear policy search"
                                        onClick={() => {
                                            setStatePolicySearch("");
                                            setActiveStatePolicySuggestion(-1);
                                            document.getElementById("state-policy-search")?.focus();
                                        }}
                                    />
                                )}
                                {isStatePolicyAutocompleteOpen && statePolicySuggestions.length > 0 && (
                                    <ul
                                        aria-label="State policy title suggestions"
                                        className="absolute left-0 top-full z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-lightest-green bg-white py-1 shadow-lg"
                                        id="state-policy-suggestions"
                                        role="listbox"
                                    >
                                        {statePolicySuggestions.map((title, index) => (
                                            <li key={title} role="presentation">
                                                <button
                                                    aria-selected={activeStatePolicySuggestion === index}
                                                    className={`min-h-11 w-full px-3 py-2 text-left text-sm text-gray-800 hover:bg-lightest-green focus-visible:bg-lightest-green focus-visible:outline-none ${activeStatePolicySuggestion === index ? "bg-lightest-green" : ""}`}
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
                        ) : (
                            <>
                                <SearchField
                                    id="county-filter-search"
                                    label="Find a county"
                                    onChange={setCountySearch}
                                    onFocusExpand={isMobile ? () => setMobileSheetSnap("full") : undefined}
                                    placeholder="Find a county"
                                    value={countySearch}
                                />
                                {renderListOptions("counties", hiddenEmptyCounties)}
                            </>
                        )}
                    </div>

                    <div
                        aria-labelledby={hasLocalBoundaries ? `county-view-tab-${effectiveCountyTab}` : undefined}
                        className={styles.locationList}
                        id="county-view-panel"
                        role={hasLocalBoundaries ? "tabpanel" : undefined}
                    >
                        {effectiveCountyTab === "policies" ? (
                            <>
                                <h4 className="text-sm font-semibold text-darkest-green">
                                    State policies ({debouncedPolicySearch.trim() ? filteredStatePolicies.length : statePolicies.length})
                                </h4>
                                {arePoliciesLoading && statePolicies.length === 0 ? (
                                    <ListSkeleton label="Loading state policies" />
                                ) : filteredStatePolicies.length === 0 ? (
                                    !policyErrorMessage && (
                                        <EmptyMessage>
                                            {debouncedPolicySearch.trim()
                                                ? <>No state policies match “{debouncedPolicySearch.trim()}”. <button className={styles.inlineAction} onClick={() => setStatePolicySearch("")} type="button">Clear search</button></>
                                                : "No policy records match this state."}
                                        </EmptyMessage>
                                    )
                                ) : (
                                    renderPolicyList(
                                        visibleStatePolicies,
                                        filteredStatePolicies.length,
                                        () => setPolicyVisibleCount((current) => current + policyPageSize),
                                        policySearchTerms,
                                        "Untitled policy",
                                        "state",
                                    )
                                )}
                            </>
                        ) : (
                            <>
                                {arePoliciesLoading ? (
                                    <ListSkeleton label="Loading counties" />
                                ) : filteredCounties.length === 0 ? (
                                    <EmptyMessage>
                                        {countySearchActive
                                            ? <>No counties match “{countySearch.trim()}”. <button className={styles.inlineAction} onClick={() => setCountySearch("")} type="button">Clear search</button></>
                                            : <>No counties have policies yet. <button className={styles.inlineAction} onClick={() => setShowEmpty(true)} type="button">Show all counties</button></>}
                                    </EmptyMessage>
                                ) : (
                                    filteredCounties.map((county) => {
                                        const id = county.properties.id;
                                        return (
                                            <PlaceCard
                                                count={countyPolicyCounts[id] ?? 0}
                                                demoCount={demoPoliciesByCounty[id]?.length ?? 0}
                                                isHighlighted={isAreaHighlighted("county", id)}
                                                key={id}
                                                name={county.properties.name}
                                                onClearHighlight={clearHighlight}
                                                onClick={() => openCounty(county)}
                                                onHighlight={highlightArea("county", id)}
                                            />
                                        );
                                    })
                                )}
                            </>
                        )}
                    </div>
                </>
            )}

            {/* ---------- Municipalities level ---------- */}
            {level === "municipalities" && (
                <>
                    <div className={styles.stickyControls}>
                        <Tabs
                            idPrefix="muni-view"
                            label="County view"
                            onChange={setMuniTab}
                            options={[
                                { value: "municipalities", label: `Municipalities (${allCountyMunicipalities.length})` },
                                {
                                    value: "policies",
                                    label: arePoliciesLoading && countyPolicyEntries.length === 0
                                        ? "Municipal Policies"
                                        : `Municipal Policies (${countyPolicyEntries.length})`,
                                },
                            ]}
                            value={muniTab}
                        />

                        {muniTab === "policies" ? (
                            <SearchField
                                id="municipal-policy-search"
                                label="Search municipal policies"
                                onChange={setMunicipalPolicySearch}
                                onFocusExpand={isMobile ? () => setMobileSheetSnap("full") : undefined}
                                placeholder="Search municipal policy titles"
                                value={municipalPolicySearch}
                            />
                        ) : (
                            <>
                                <SearchField
                                    id="municipality-filter-search"
                                    label="Find a municipality"
                                    onChange={setMunicipalitySearch}
                                    onFocusExpand={isMobile ? () => setMobileSheetSnap("full") : undefined}
                                    placeholder="Find a municipality"
                                    value={municipalitySearch}
                                />
                                {renderListOptions("municipalities", hiddenEmptyMunicipalities)}
                            </>
                        )}
                    </div>

                    <div
                        aria-labelledby={`muni-view-tab-${muniTab}`}
                        className={styles.locationList}
                        id="muni-view-panel"
                        role="tabpanel"
                    >
                        {muniTab === "policies" ? (
                            <>
                                <h4 className="text-sm font-semibold text-darkest-green">
                                    Municipal policies ({filteredMunicipalEntries.length})
                                </h4>
                                {selectedMunicipality && (
                                    <div className="rounded-lg border border-lightest-green bg-background p-3 text-sm text-gray-800">
                                        <p>
                                            Showing policies in{" "}
                                            <span className="font-semibold text-darkest-green">{selectedMunicipality.properties.name}</span>.
                                        </p>
                                        <button className={`${styles.inlineAction} mt-1 min-h-11 md:min-h-9`} onClick={clearMunicipality} type="button">
                                            Show all municipal policies
                                        </button>
                                        <Link className={styles.searchNavButton} href={pinSearchHref}>
                                            <span>Search policies in {selectedMunicipality.properties.name}</span>
                                            <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0-7 7m7-7H3" />
                                            </svg>
                                        </Link>
                                    </div>
                                )}
                                {arePoliciesLoading && countyPolicyEntries.length === 0 ? (
                                    <ListSkeleton label="Loading municipal policies" />
                                ) : filteredMunicipalEntries.length === 0 ? (
                                    <EmptyMessage>
                                        {municipalPolicySearch.trim()
                                            ? <>No municipal policies match “{municipalPolicySearch.trim()}”. <button className={styles.inlineAction} onClick={() => setMunicipalPolicySearch("")} type="button">Clear search</button></>
                                            : selectedMunicipality
                                                ? `No policies are recorded for ${selectedMunicipality.properties.name} yet.`
                                                : "No municipal policies are recorded for this county yet."}
                                    </EmptyMessage>
                                ) : (
                                    <>
                                        <ul className="flex flex-col gap-2">
                                            {visibleMunicipalEntries.map((entry) => (
                                                <MunicipalPolicyCard
                                                    entry={entry}
                                                    key={entry.key}
                                                    onShowOnMap={showEntryOnMap}
                                                    terms={municipalPolicyTerms}
                                                />
                                            ))}
                                        </ul>
                                        {filteredMunicipalEntries.length > visibleMunicipalEntries.length && (
                                            <button
                                                className={styles.showMore}
                                                onClick={() => setMunicipalPolicyVisibleCount((current) => current + policyPageSize)}
                                                type="button"
                                            >
                                                Show {Math.min(policyPageSize, filteredMunicipalEntries.length - visibleMunicipalEntries.length)} more ({filteredMunicipalEntries.length - visibleMunicipalEntries.length} remaining)
                                            </button>
                                        )}
                                    </>
                                )}
                            </>
                        ) : (
                            <>
                                <h4 className="text-sm font-semibold text-darkest-green">Municipalities ({filteredMunicipalities.length})</h4>
                                {arePoliciesLoading ? (
                                    <ListSkeleton label="Loading municipalities" />
                                ) : filteredMunicipalities.length === 0 ? (
                                    <EmptyMessage>
                                        {municipalitySearchActive
                                            ? <>No municipalities match “{municipalitySearch.trim()}”. <button className={styles.inlineAction} onClick={() => setMunicipalitySearch("")} type="button">Clear search</button></>
                                            : <>No municipalities here have policies yet. <button className={styles.inlineAction} onClick={() => setShowEmpty(true)} type="button">Show all municipalities</button></>}
                                    </EmptyMessage>
                                ) : (
                                    filteredMunicipalities.map((place) => {
                                        const id = place.properties.id;
                                        return (
                                            <div id={`muni-${id}`} key={id}>
                                                <PlaceCard
                                                    count={municipalityPolicyCounts[id] ?? 0}
                                                    demoCount={municipalityDemoPolicies[id]?.length ?? 0}
                                                    isHighlighted={isAreaHighlighted("municipality", id)}
                                                    isSelected={selectedMunicipality?.properties.id === id}
                                                    name={place.properties.name}
                                                    onClearHighlight={clearHighlight}
                                                    onClick={() => openMunicipality(place)}
                                                    onHighlight={highlightArea("municipality", id)}
                                                />
                                            </div>
                                        );
                                    })
                                )}
                            </>
                        )}
                    </div>
                </>
            )}
        </>
    );

    /* ---------- Mobile Viewport Layout (< 768px) ---------- */
    if (isMobile) {
        const mobileMapHeightClass = isMobileMapFullscreen
            ? "map-mobile-full-height"
            : mobileSheetSnap === "peek"
                ? "map-sheet-peek"
                : mobileSheetSnap === "full"
                    ? "map-sheet-full"
                    : "map-sheet-half";

        const mobileView = (
            <section
                aria-label="Explore Policies by Place"
                className={`${styles.mobileMapApp} ${isMobileMapFullscreen
                        ? "map-fullscreen-layer fixed inset-0 map-mobile-full-height overscroll-none"
                        : "relative map-mobile-full-height"
                    }`}
                ref={mapAppRef}
            >
                <div aria-atomic="true" aria-live="polite" className="sr-only">
                    {screenReaderAnnouncement}
                </div>
                <div aria-atomic="true" className="sr-only" role="status">
                    {debouncedResultsAnnouncement}
                </div>
                <p className="sr-only" id="map-text-summary">{mapTextSummary}</p>
                <p className="sr-only" id="map-keyboard-instructions">{keyboardInstructions}</p>

                {/* Top Interactive Map Viewport */}
                <div
                    className={`${styles.mobileMapStage} ${mobileMapHeightClass}`}
                    onPointerLeave={scheduleTooltipClose}
                    ref={mapStageRef}
                >
                    {/* Compact Floating Mobile Header Bar */}
                    <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-20 flex items-center justify-between gap-2">
                        <div className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-xl border border-lightest-green bg-white/95 px-2.5 py-1 shadow-sm backdrop-blur-sm">
                            {level !== "states" && (
                                <button
                                    aria-label={`Back to ${backTarget}`}
                                    className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-darker-green bg-white px-2.5 text-xs font-semibold text-darker-green transition hover:bg-lightest-green ${focusRing}`}
                                    onClick={goBack}
                                    type="button"
                                >
                                    <span aria-hidden="true">←</span>
                                    <span>Back</span>
                                </button>
                            )}
                            <h2 className="truncate px-1 text-sm font-bold text-darkest-green">
                                {level === "states"
                                    ? "Explore Policies by Place"
                                    : level === "counties"
                                        ? stateName
                                        : selectedMunicipality
                                            ? selectedMunicipality.properties.name
                                            : formatCountyLabel(selectedCounty?.properties.name ?? "")}
                            </h2>
                        </div>

                        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
                            <button
                                aria-controls="mobile-map-legend"
                                aria-expanded={isMobileLegendOpen}
                                aria-label={isMobileLegendOpen ? "Hide map legend" : "Show map legend"}
                                className={`inline-flex min-h-11 items-center gap-1 rounded-xl border border-lightest-green bg-white/95 px-3 text-xs font-semibold text-darkest-green shadow-sm backdrop-blur-sm transition hover:bg-lightest-green ${focusRing}`}
                                onClick={() => setIsMobileLegendOpen((open) => !open)}
                                type="button"
                            >
                                <span>Legend</span>
                            </button>
                            <button
                                aria-controls="mobile-map-help-panel"
                                aria-expanded={isHelpOpen}
                                aria-label="Map controls help"
                                title="Map controls help"
                                className={`${styles.headerButton} rounded-xl shadow-sm`}
                                onClick={() => setIsHelpOpen((open) => !open)}
                                type="button"
                            >
                                <svg aria-hidden="true" className="size-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                                    <circle cx="12" cy="12" r="9" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.8 9a2.2 2.2 0 1 1 3.8 1.5c-.8.7-1.6 1-1.6 2.5M12 17h.01" />
                                </svg>
                            </button>
                        </div>
                    </div>

                    {isHelpOpen && (
                        <div
                            className="absolute inset-x-2.5 top-16 z-30 rounded-xl border border-darker-green bg-white/95 p-3 text-xs leading-5 text-gray-800 shadow-lg backdrop-blur-sm"
                            id="mobile-map-help-panel"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <p>Pinch with two fingers to zoom, drag with one finger or use the arrow buttons to pan, tap a shaded state or county to drill in, or use the fullscreen button to expand the map.</p>
                                <button
                                    aria-label="Close help"
                                    className={`${styles.headerButton} shrink-0`}
                                    onClick={() => setIsHelpOpen(false)}
                                    type="button"
                                >
                                    <span aria-hidden="true" className="text-base font-bold">×</span>
                                </button>
                            </div>
                        </div>
                    )}

                    {renderInteractiveSvg(styles.mobileMapSvg)}

                    {/* Compact Mobile Zoom, Pan, Reset & Fullscreen Controls */}
                    <div
                        aria-label="Map controls"
                        className={styles.mobileControlGroup}
                        role="group"
                        style={isMobileMapFullscreen ? { maxHeight: "calc(100dvh - 5.5rem)", overflowY: "auto" } : undefined}
                    >
                        <button aria-label="Zoom in" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => zoomMap(1.4)} type="button">+</button>
                        <button aria-label="Zoom out" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => zoomMap(1 / 1.4)} type="button">−</button>
                        {isMobileMapFullscreen && (
                            <>
                                <button aria-label="Pan up" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(0, -1)} type="button">↑</button>
                                <button aria-label="Pan down" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(0, 1)} type="button">↓</button>
                                <button aria-label="Pan left" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(-1, 0)} type="button">←</button>
                                <button aria-label="Pan right" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(1, 0)} type="button">→</button>
                            </>
                        )}
                        <button className={`${styles.controlButton} ${styles.resetControl}`} onClick={resetView} type="button">Reset</button>
                        <button
                            aria-label={isMobileMapFullscreen ? "Exit fullscreen map" : "View map fullscreen"}
                            aria-pressed={isMobileMapFullscreen}
                            className={`${styles.controlButton} ${styles.fullscreenControl}`}
                            onClick={() => void toggleMobileMapFullscreen()}
                            ref={mobileFullscreenButtonRef}
                            type="button"
                        >
                            <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                                {isMobileMapFullscreen ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 3v6H3M15 3v6h6M3 15h6v6M15 21v-6h6" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3" />
                                )}
                            </svg>
                        </button>
                    </div>

                    {/* Opens the places and policies list over the map without leaving full screen */}
                    {isMobileMapFullscreen && !isFullscreenListOpen && (
                        <button
                            aria-expanded={false}
                            className={`absolute bottom-5 left-1/2 z-20 inline-flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full border border-darker-green bg-white/95 px-4 py-2 text-xs font-semibold text-darkest-green shadow-lg backdrop-blur-sm transition hover:bg-lightest-green ${focusRing}`}
                            onClick={openFullscreenList}
                            type="button"
                        >
                            <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                            </svg>
                            <span>Show places &amp; policies</span>
                        </button>
                    )}

                    {level === "states" && unavailableStateName && (
                        <div
                            className={`absolute bottom-5 left-2.5 right-16 z-20 flex items-center justify-between gap-2 rounded-lg border border-gray-500 bg-white/95 px-3 py-1 text-xs font-medium text-gray-800 shadow-sm`}
                            role="status"
                        >
                            <span>{unavailableStateName} {isPolicyCountUnavailable ? "policy count is temporarily unavailable." : "has no policy records."}</span>
                            <button
                                aria-label="Dismiss notice"
                                className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-base font-bold text-gray-700 hover:bg-lightest-green ${focusRing}`}
                                onClick={() => setUnavailableStateName(null)}
                                type="button"
                            >
                                ×
                            </button>
                        </div>
                    )}

                    {level === "counties" && counties.length === 0 && (
                        <p className="absolute inset-x-4 top-1/2 -translate-y-1/2 rounded-lg bg-white/95 p-4 text-center text-xs text-gray-700 shadow-sm">
                            County boundaries are not yet mapped for {stateName}. Live state policies are listed below.
                        </p>
                    )}

                    {isMobileLegendOpen && (
                        <div
                            aria-label={level === "municipalities" ? "Policy pin legend" : "Policy count legend"}
                            className={`${styles.mobileLegendDrawer}`}
                            id="mobile-map-legend"
                            role="region"
                        >
                            <div className="mb-1 flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wide text-darker-green">Map Legend</span>
                                <button
                                    aria-label="Close legend"
                                    className={`inline-flex min-h-11 items-center justify-center rounded-lg px-3 text-xs font-semibold text-gray-800 hover:bg-lightest-green ${focusRing}`}
                                    onClick={() => setIsMobileLegendOpen(false)}
                                    type="button"
                                >
                                    Close
                                </button>
                            </div>
                            {legendInnerContent}
                        </div>
                    )}

                    {(isLoading || errorMessage) && (
                        <p className={styles.mapMessage} role={errorMessage ? "alert" : "status"}>
                            {errorMessage || "Loading map boundaries..."}
                        </p>
                    )}
                </div>

                {/* Bottom Sheet Drawer for Places & Policies (hidden in fullscreen map mode) */}
                {(!isMobileMapFullscreen || isFullscreenListOpen) && (
                    <aside
                        aria-label="Location and policy navigation"
                        className={isMobileMapFullscreen
                            ? `map-mobile-sheet absolute inset-x-0 bottom-0 z-30 flex min-h-0 flex-col rounded-t-2xl border-t border-lightest-green bg-white ${isSidebarVisible ? "opacity-100" : "opacity-0"}`
                            : `${styles.mobileSheet} ${isSidebarVisible ? "opacity-100" : "opacity-0"}`}
                        id="map-sidebar"
                        ref={sidebarRef}
                        style={
                            isMobileMapFullscreen
                                ? { height: fullscreenListHeight !== null ? `${fullscreenListHeight}px` : "50dvh" }
                                : undefined
                        }
                        tabIndex={-1}
                    >
                        {isMobileMapFullscreen ? (
                            <div className="flex shrink-0 items-center gap-1 px-2">
                                <button
                                    aria-controls="map-sidebar"
                                    aria-expanded={true}
                                    aria-label="Hide places and policies. Drag, or use the up and down arrow keys, to resize the list."
                                    className={`flex min-h-11 min-w-0 flex-1 cursor-grab touch-none flex-col items-center justify-center gap-1 pb-1.5 pt-2.5 ${focusRing}`}
                                    onClick={() => {
                                        if (suppressFullscreenListClick.current) {
                                            suppressFullscreenListClick.current = false;
                                            return;
                                        }
                                        closeFullscreenList();
                                    }}
                                    onKeyDown={handleFullscreenListHandleKeyDown}
                                    onPointerCancel={handleFullscreenListPointerUp}
                                    onPointerDown={handleFullscreenListPointerDown}
                                    onPointerMove={handleFullscreenListPointerMove}
                                    onPointerUp={handleFullscreenListPointerUp}
                                    type="button"
                                >
                                    <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-gray-400" />
                                    <span aria-hidden="true" className="text-xs font-medium text-gray-700">Hide places and policies</span>
                                </button>
                                {/* Single-tap alternatives to dragging the handle */}
                                <button
                                    aria-label="Make places and policies list shorter"
                                    className={styles.headerButton}
                                    onClick={() => resizeFullscreenList(-96)}
                                    type="button"
                                >
                                    <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                    </svg>
                                </button>
                                <button
                                    aria-label="Make places and policies list taller"
                                    className={styles.headerButton}
                                    onClick={() => resizeFullscreenList(96)}
                                    type="button"
                                >
                                    <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                                    </svg>
                                </button>
                            </div>
                        ) : (
                            <button
                                aria-expanded={mobileSheetSnap !== "peek"}
                                aria-label={`Resize panel (currently ${mobileSheetSnap === "full" ? "expanded" : mobileSheetSnap === "peek" ? "minimized" : "half screen"})`}
                                className={`flex min-h-11 w-full shrink-0 flex-col items-center justify-center gap-1 pb-1.5 pt-2.5 touch-none ${focusRing}`}
                                onClick={() => {
                                    if (suppressSheetClick.current) {
                                        suppressSheetClick.current = false;
                                        return;
                                    }
                                    cycleMobileSheetSnap();
                                }}
                                onPointerDown={handleSheetPointerDown}
                                onPointerUp={handleSheetPointerUp}
                                type="button"
                            >
                                <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-gray-400" />
                                <span className="text-xs font-medium text-gray-700">
                                    {mobileSheetSnap === "full" ? "Tap or swipe down to show more map" : "Tap or swipe up to expand list"}
                                </span>
                            </button>
                        )}

                        <div className={styles.mobileSheetScroll} ref={mobileScrollRef}>
                            {renderNavigationBody()}
                        </div>
                    </aside>
                )}

                {renderPolicyPopup()}
            </section>
        );

        // In fullscreen, render the section straight into <body> so no ancestor (transform, filter,
        // backdrop-filter, contain...) can trap `position: fixed`. The spacer keeps the page layout
        // from collapsing while the section is out of the normal flow.
        if (isMobileMapFullscreen) {
            return (
                <>
                    <div aria-hidden="true" className="map-mobile-full-height" />
                    {createPortal(mobileView, document.body)}
                </>
            );
        }
        return mobileView;
    }

    /* ---------- Desktop Viewport Layout (>= 768px) ---------- */
    return (
        <section
            aria-label="Explore Policies by Place"
            className={`${styles.mapApp} ${isFullscreen ? "h-screen w-screen min-h-0 max-w-none gap-4 rounded-none p-4" : ""}`}
            ref={mapAppRef}
        >
            <div aria-atomic="true" aria-live="polite" className="sr-only">
                {screenReaderAnnouncement}
            </div>
            {/* Search / filter result counts, debounced so typing does not flood screen readers */}
            <div aria-atomic="true" className="sr-only" role="status">
                {debouncedResultsAnnouncement}
            </div>
            <p className="sr-only" id="map-text-summary">{mapTextSummary}</p>
            <p className="sr-only" id="map-keyboard-instructions">{keyboardInstructions}</p>

            <a
                className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-darkest-green"
                href="#map-sidebar"
                onClick={(event) => {
                    event.preventDefault();
                    sidebarRef.current?.focus();
                }}
            >
                Skip map and go to the places and policies list
            </a>

            <aside
                aria-label="Location and policy navigation"
                className={`${styles.sidebar} transition-opacity duration-200 ease-out motion-reduce:transition-none ${isSidebarVisible ? "opacity-100" : "opacity-0"} ${isSidebarCollapsed ? "md:hidden" : ""}`}
                id="map-sidebar"
                ref={sidebarRef}
                tabIndex={-1}
            >
                <header className={styles.sidebarHeader}>
                    <div className="flex items-start justify-between gap-2">
                        <h2 className="text-xl font-bold text-darkest-green">Explore Policies by Place</h2>
                        <div className="flex shrink-0 gap-1.5">
                            <button
                                aria-controls="map-help-panel"
                                aria-expanded={isHelpOpen}
                                aria-label="Map controls help"
                                className={styles.headerButton}
                                onClick={() => setIsHelpOpen((open) => !open)}
                                title="Map controls help"
                                type="button"
                            >
                                <svg aria-hidden="true" className="size-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                                    <circle cx="12" cy="12" r="9" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.8 9a2.2 2.2 0 1 1 3.8 1.5c-.8.7-1.6 1-1.6 2.5M12 17h.01" />
                                </svg>
                            </button>
                            <button
                                aria-controls="map-sidebar"
                                aria-label="Hide side panel"
                                className={`${styles.headerButton} hidden md:inline-flex`}
                                onClick={() => setSidebarCollapsed(true)}
                                title="Hide side panel"
                                type="button"
                            >
                                <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                                </svg>
                            </button>
                        </div>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-gray-700">Browse federal, state, county, and municipality policy records.</p>
                    {isHelpOpen && (
                        <div className={styles.helpPanel} id="map-help-panel">
                            {keyboardInstructions}
                        </div>
                    )}
                </header>

                {renderNavigationBody()}
            </aside>

            <div className={styles.mapPane}>
                {/* Above-map caption on mobile / 400% zoom so nothing overlaps */}
                <div className="sm:hidden">
                    {captionContent}
                </div>

                {selectedCounty && policyPins.length === 0 && !arePoliciesLoading && (
                    <p className="rounded-lg border border-lightest-green bg-white px-3 py-2 text-sm text-gray-800" role="status">
                        No policies in {formatCountyLabel(selectedCounty.properties.name)} are tied to a town yet, so there are no pins.
                        {countyPolicyEntries.length > 0
                            ? ` ${countyPolicyEntries.length} county-wide ${countyPolicyEntries.length === 1 ? "policy is" : "policies are"} listed in the Municipal Policies tab. `
                            : " "}
                        Town outlines can still be selected.
                    </p>
                )}

                <div
                    className={styles.mapStage}
                    onPointerLeave={scheduleTooltipClose}
                    ref={mapStageRef}
                >
                    {renderInteractiveSvg(styles.mapSvg)}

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
                            <span className="font-semibold">{areaTooltip.name}</span>
                            {areaTooltip.detail && <span> · {areaTooltip.detail}</span>}
                        </div>
                    )}

                    {/* Policy summary: a non-modal dialog so the map stays usable while it is open */}
                    {renderPolicyPopup()}

                    {/* Caption stays anchored in the top-left of the map stage on desktop */}
                    {level === "states" ? (
                        <div className="hidden sm:block">
                            {captionContent}
                        </div>
                    ) : (
                        <div className="pointer-events-none absolute left-3 top-3 z-20 flex flex-col items-start gap-2 sm:left-4 sm:right-24 sm:top-4">
                            <p className={`${styles.mapCaptionStacked} hidden sm:block`}>{captionText}</p>
                            <button
                                aria-label={`Back to ${backTarget}`}
                                className={`${styles.backButton} pointer-events-auto`}
                                onClick={goBack}
                                title={`Back to ${backTarget}`}
                                type="button"
                            >
                                <span aria-hidden="true">←</span>
                                <span>Back</span>
                            </button>
                        </div>
                    )}

                    {level === "states" && unavailableStateName && (
                        <p aria-hidden="true" className={styles.mapHoverNotice}>
                            {unavailableStateName} {isPolicyCountUnavailable ? "policy count is temporarily unavailable." : "has no policy records."}
                        </p>
                    )}

                    {level === "counties" && counties.length === 0 && (
                        <p className="absolute inset-x-8 top-1/2 -translate-y-1/2 rounded-lg bg-white p-5 text-center text-sm text-gray-700 shadow-sm">
                            County boundary shapes are not yet mapped for {stateName}. All live state policy records are listed in the sidebar.
                        </p>
                    )}

                    {/* Single legend element: anchored bottom-left on desktop, flows below map on narrow/zoomed screens */}
                    <div className="hidden sm:block">
                        {legendContent}
                    </div>

                    <div aria-label="Map controls" className={styles.controlGroup} role="group">
                        <button
                            aria-controls="map-sidebar"
                            aria-expanded={!isSidebarCollapsed}
                            aria-label={isSidebarCollapsed ? "Show side panel" : "Hide side panel"}
                            className={`${styles.controlButton} ${styles.squareControl} hidden items-center justify-center md:flex`}
                            onClick={() => setSidebarCollapsed(!isSidebarCollapsed)}
                            ref={panelToggleRef}
                            title={isSidebarCollapsed ? "Show side panel" : "Hide side panel"}
                            type="button"
                        >
                            <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d={isSidebarCollapsed ? "M9 5l7 7-7 7" : "M15 19l-7-7 7-7"} />
                            </svg>
                        </button>
                        <button aria-label="Zoom in" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => zoomMap(1.4)} title="Zoom in" type="button">+</button>
                        <button aria-label="Zoom out" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => zoomMap(1 / 1.4)} title="Zoom out" type="button">−</button>
                        <button aria-label="Pan up" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(0, -1)} title="Pan up" type="button">↑</button>
                        <button aria-label="Pan down" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(0, 1)} title="Pan down" type="button">↓</button>
                        <button aria-label="Pan left" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(-1, 0)} title="Pan left" type="button">←</button>
                        <button aria-label="Pan right" className={`${styles.controlButton} ${styles.squareControl}`} onClick={() => panMap(1, 0)} title="Pan right" type="button">→</button>
                        <button className={`${styles.controlButton} ${styles.resetControl}`} onClick={resetView} title={level === "municipalities" && selectedMunicipality ? "Zoom back out to the whole county" : "Reset the map and return to the United States view"} type="button">Reset</button>
                        <button
                            aria-label={isFullscreen ? "Exit fullscreen" : "View map fullscreen"}
                            aria-pressed={isFullscreen}
                            className={`${styles.controlButton} ${styles.fullscreenControl}`}
                            onClick={() => void toggleFullscreen()}
                            title={isFullscreen ? "Exit fullscreen" : "View map fullscreen"}
                            type="button"
                        >
                            <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                                {isFullscreen ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 3v6H3M15 3v6h6M3 15h6v6M15 21v-6h6" />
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
