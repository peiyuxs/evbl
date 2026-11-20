type PolicyTitleFields = {
    title: string;
    description?: string;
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

const stateNames: Record<string, string> = {
    CA: "California",
    NJ: "New Jersey",
};

function normalizeText(value: string) {
    return value
        .trim()
        .replace(/\s+/g, " ")
        .replace(/[.!?]+$/, "")
        .toLowerCase();
}

function getBillType(billNumber: string) {
    if (/^(?:AB|A)\d/i.test(billNumber)) {
        return "Assembly Bill";
    }

    if (/^(?:SB|S)\d/i.test(billNumber)) {
        return "Senate Bill";
    }

    return "Bill";
}

export function getPolicyDisplayTitle(policy: PolicyTitleFields) {
    const title = policy.title.trim();
    const description = policy.description?.trim() ?? "";
    const isLegiScan = policy.source?.source_name?.toLowerCase().includes("legiscan")
        || policy.source?.source_url?.toLowerCase().includes("legiscan.com/");

    if (!isLegiScan || !description || normalizeText(title) !== normalizeText(description)) {
        return title;
    }

    const billNumber = policy.identifiers?.bill_num || policy.identifiers?.official_num;
    if (!billNumber) {
        return title;
    }

    const state = policy.jurisdiction?.state?.trim().toUpperCase();
    const stateName = state ? stateNames[state] ?? state : "";
    const billType = getBillType(billNumber);

    return [stateName, billType, billNumber].filter(Boolean).join(" ");
}
