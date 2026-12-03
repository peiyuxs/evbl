const databaseApiBaseUrl = (
    process.env.DATABASE_API_URL ?? "https://electric-vehicle-battery-lifecycle.onrender.com/"
).replace(/\/+$/, "");

export function getDatabaseApiUrl(path: string) {
    return new URL(path.replace(/^\/+/, ""), `${databaseApiBaseUrl}/`);
}
