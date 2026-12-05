const defaultDatabaseApiBaseUrl = "https://electric-vehicle-battery-lifecycle.onrender.com";
const configuredDatabaseApiBaseUrl = process.env.DATABASE_API_URL?.trim();

function resolveDatabaseApiBaseUrl() {
    if (!configuredDatabaseApiBaseUrl) {
        return defaultDatabaseApiBaseUrl;
    }

    try {
        const url = new URL(configuredDatabaseApiBaseUrl);
        if (url.protocol === "http:" || url.protocol === "https:") {
            return url.toString().replace(/\/+$/, "");
        }
    } catch {
        // Fall back to the hosted API when the environment value is not a URL.
    }

    return defaultDatabaseApiBaseUrl;
}

const databaseApiBaseUrl = resolveDatabaseApiBaseUrl();

export function getDatabaseApiUrl(path: string) {
    return new URL(path.replace(/^\/+/, ""), `${databaseApiBaseUrl}/`);
}
