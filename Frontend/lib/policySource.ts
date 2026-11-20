export type PolicySourceReference = {
    last_action_date?: string;
    jurisdiction?: {
        state?: string;
    };
    identifiers?: {
        bill_num?: string;
        official_num?: string;
    };
    source?: {
        source_name?: string;
        source_url?: string;
    };
};

export function getPolicySourceUrl(policy: PolicySourceReference) {
    const sourceUrl = policy.source?.source_url;

    if (!sourceUrl) {
        return undefined;
    }

    const isLegiScan = policy.source?.source_name?.toLowerCase().includes("legiscan")
        || sourceUrl.toLowerCase().includes("legiscan.com/");
    if (!isLegiScan) {
        return sourceUrl;
    }

    const state = policy.jurisdiction?.state?.trim().toUpperCase();
    const billNumber = policy.identifiers?.bill_num || policy.identifiers?.official_num;
    const actionYear = Number(policy.last_action_date?.slice(0, 4));

    if (!state || !billNumber || !actionYear) {
        return sourceUrl;
    }

    // These cards contain California and New Jersey bills from biennial sessions.
    let sessionYear = actionYear;
    if (state === "CA" && actionYear % 2 === 0) {
        sessionYear -= 1;
    } else if (state === "NJ" && actionYear % 2 === 1) {
        sessionYear -= 1;
    }

    const canonicalUrl = `https://legiscan.com/${state}/bill/${encodeURIComponent(billNumber)}/${sessionYear}`;
    let isCanonicalBillUrl = false;
    try {
        const parsedSourceUrl = new URL(sourceUrl);
        const urlParts = parsedSourceUrl.pathname.split("/").filter(Boolean);
        const urlBillNumber = urlParts[2] ? decodeURIComponent(urlParts[2]) : "";
        isCanonicalBillUrl = parsedSourceUrl.hostname.toLowerCase() === "legiscan.com"
            && urlParts.length === 4
            && urlParts[0].toUpperCase() === state
            && urlParts[1].toLowerCase() === "bill"
            && urlBillNumber.toUpperCase() === billNumber.toUpperCase()
            && /^\d+$/.test(urlParts[3]);
    } catch {
        // Fall back to the canonical link when the stored source URL is malformed.
    }

    return isCanonicalBillUrl ? sourceUrl : canonicalUrl;
}
