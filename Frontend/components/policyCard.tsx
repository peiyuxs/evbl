'use client';

import { useState, type ReactNode } from "react";
import { getPolicySourceUrl } from "@/lib/policySource";
import { getPolicyDisplayTitle } from "@/lib/policyTitle";

export type PolicyCardData = {
    policy_id?: string | null;
    doc_type?: string;
    title: string;
    description?: string;
    status?: string | number;
    effective_date?: string;
    enacted_date?: string;
    last_action_date?: string;
    jurisdiction?: {
        level?: string;
        state?: string;
        county?: string;
        municipality?: string;
    };
    source?: {
        source_name?: string;
        source_type?: string;
        source_url?: string;
    };
    identifiers?: {
        bill_num?: string;
        official_num?: string;
        regulation_num?: string;
    };
    data?: {
        text?: string | null;
        mime?: string;
    } | null;
};

type PolicyCardProps = {
    policy: PolicyCardData;
    isBookmarked?: boolean;
    onBookmark?: () => void;
    onDetails?: () => void;
    footerActions?: ReactNode;
    titleBadge?: ReactNode;
    headingLevel?: "h2" | "h3";
    centerText?: boolean;
};

function getThumbnailTitleLines(title: string) {
    const words = title.split(/\s+/);
    const lines: string[] = [];
    let currentLine = "";

    for (const word of words) {
        const nextLine = currentLine ? `${currentLine} ${word}` : word;

        if (nextLine.length > 18 && currentLine) {
            lines.push(currentLine);
            currentLine = word;
        } else {
            currentLine = nextLine;
        }

        if (lines.length === 3) {
            break;
        }
    }

    if (lines.length < 3 && currentLine) {
        lines.push(currentLine);
    }

    return lines.slice(0, 3);
}

function getStatusLabel(status?: string | number) {
    if (status === undefined || status === "") {
        return "";
    }

    const statusLabels: Record<string, string> = {
        "1": "Introduced",
        "2": "Engrossed",
        "3": "Enrolled",
        "4": "Passed",
        "5": "Vetoed",
    };
    const statusValue = String(status).trim();
    const statusLabel = statusLabels[statusValue];

    if (statusLabel) {
        return statusLabel;
    }

    return /^\d+$/.test(statusValue) ? "" : statusValue;
}

export function PolicyCard({ policy, isBookmarked: controlledBookmark, onBookmark, onDetails, footerActions, titleBadge, headingLevel: Heading = "h2", centerText = false }: PolicyCardProps) {
    const [localBookmark, setLocalBookmark] = useState(false);
    const isBookmarked = controlledBookmark ?? localBookmark;
    const jurisdiction = policy.jurisdiction;
    const jurisdictionName = jurisdiction
        ? [jurisdiction.municipality, jurisdiction.county, jurisdiction.state]
            .filter(Boolean)
            .join(", ") || jurisdiction.level
        : "";
    const statusLabel = getStatusLabel(policy.status);
    const thumbnailState = jurisdiction?.state || "";
    const documentText = policy.data?.text;
    const documentMime = policy.data?.mime?.toLowerCase() ?? "";
    const isPdf = Boolean(documentText) && documentMime.includes("pdf");
    const pdfSource = documentText?.startsWith("data:")
        ? documentText
        : `data:application/pdf;base64,${documentText}`;
    const sourceUrl = getPolicySourceUrl(policy);
    const displayTitle = getPolicyDisplayTitle(policy);
    const thumbnailTitleLines = getThumbnailTitleLines(displayTitle);

    return (
        <article className={`relative flex h-full min-w-0 flex-col gap-4 rounded-xl border border-lightest-green bg-white p-4 shadow-sm sm:flex-row sm:gap-5 sm:p-5 ${centerText ? "text-center" : "text-left"}`}>
            <div className="relative flex h-36 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg bg-lightest-green text-darker-green sm:h-auto sm:min-h-48 sm:w-36">
                {isPdf && pdfSource ? (
                    <iframe
                        aria-hidden="true"
                        inert
                        tabIndex={-1}
                        className="pointer-events-none absolute inset-0 h-full w-full border-0"
                        loading="lazy"
                        src={`${pdfSource}#page=1&toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
                        title={`First page preview of ${displayTitle}`}
                    />
                ) : (
                    <svg aria-hidden="true" className="h-full w-full" viewBox="0 0 144 192">
                        <rect className="fill-lightest-green" height="192" width="144" />
                        <circle className="fill-logo-green" cx="126" cy="18" opacity="0.18" r="56" />
                        <path className="fill-darkest-green" d="M18 23h20v2H18zm0 5h14v2H18z" />
                        <text className="fill-darkest-green" fontSize="7" fontWeight="700" letterSpacing="1" x="18" y="20">
                            EV POLICY INDEX
                        </text>
                        <path className="fill-darker-green" d="M18 43h108v1H18z" />
                        {thumbnailTitleLines.map((line, index) => (
                            <text
                                className="fill-darkest-green"
                                fontSize="14"
                                fontWeight="700"
                                key={`${line}-${index}`}
                                x="18"
                                y={67 + index * 15}
                            >
                                {line}
                            </text>
                        ))}
                        <text className="fill-darkest-green" fontSize="14" fontWeight="700" x="18" y="158">
                            {thumbnailState || "POLICY"}
                        </text>
                        <path className="fill-darker-green" d="M18 166h76v1H18zM18 171h94v1H18z" />
                    </svg>
                )}
            </div>

            <div className={`flex min-w-0 flex-1 flex-col gap-3 sm:pr-9 ${centerText ? "items-center" : "items-start"}`}>
                <div className="flex w-full min-w-0 flex-wrap items-start gap-2">
                    <Heading className={`min-w-0 flex-1 break-words text-xl font-bold text-title sm:text-2xl ${centerText ? "text-center" : "text-left"}`}>
                        {displayTitle}
                    </Heading>
                </div>

                {titleBadge && <div>{titleBadge}</div>}

                {policy.description && (
                    <p className={`line-clamp-3 text-sm leading-relaxed text-gray-700 sm:text-base ${centerText ? "text-center" : "text-left"}`}>
                        {policy.description}
                    </p>
                )}

                <div className={`flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-600 sm:text-sm ${centerText ? "justify-center" : ""}`}>
                    {statusLabel && (
                        <span className="rounded-full border border-lightest-green bg-lightest-green px-3 py-1 font-medium text-darkest-green">
                            Legislative stage: {statusLabel}
                        </span>
                    )}
                    {jurisdictionName && <span>Jurisdiction: {jurisdictionName}</span>}
                    {policy.effective_date && <span>Effective: {policy.effective_date}</span>}
                    {policy.last_action_date && <span>Last action: {policy.last_action_date}</span>}
                </div>

                <div className={`mt-auto flex w-full flex-wrap gap-2 sm:w-auto ${centerText ? "justify-center" : ""}`}>
                    {sourceUrl ? (
                        <a
                            aria-label={`Read ${displayTitle} (opens in a new tab)`}
                            className="inline-flex items-center justify-center gap-2 rounded-lg bg-button-light px-3 py-2 text-sm transition-colors hover:bg-button-dark hover:text-white max-sm:min-h-11 max-sm:flex-1"
                            href={sourceUrl}
                            rel="noreferrer"
                            target="_blank"
                        >
                            Read (opens in a new tab)
                            <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                            </svg>
                        </a>
                    ) : (
                        <button className="button-light text-sm text-gray-500 max-sm:min-h-11 max-sm:flex-1" disabled type="button">
                            Source unavailable
                        </button>
                    )}
                    {onDetails && (
                        <button aria-label={`Details for ${displayTitle}`} className="button-dark text-sm max-sm:min-h-11 max-sm:flex-1" onClick={onDetails} type="button">
                            Details
                        </button>
                    )}
                    {footerActions}
                </div>
            </div>

            <button
                aria-label={`Bookmark ${displayTitle}`}
                aria-pressed={isBookmarked}
                className={`absolute right-4 top-4 flex min-h-8 min-w-8 items-center justify-center p-1 max-sm:right-6 max-sm:top-6 max-sm:size-11 max-sm:rounded-full! max-sm:bg-white/90 max-sm:p-0! max-sm:shadow ${isBookmarked ? "text-darkest-green" : "text-gray-600 hover:text-darker-green"}`}
                onClick={() => {
                    if (onBookmark) {
                        onBookmark();
                    } else {
                        setLocalBookmark((current) => !current);
                    }
                }}
                type="button"
            >
                <svg
                    aria-hidden="true"
                    className="h-5 w-5"
                    fill={isBookmarked ? "currentColor" : "none"}
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="1.5"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 3.75h10a1.5 1.5 0 0 1 1.5 1.5v14l-6.5-3.75L5.5 19.25v-14A1.5 1.5 0 0 1 7 3.75Z" />
                </svg>
            </button>
        </article>
    );
}
