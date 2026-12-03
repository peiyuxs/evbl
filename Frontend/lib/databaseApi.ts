const databaseApiBaseUrl = (
    process.env.DATABASE_API_URL ?? "http://127.0.0.1:8000/"
).replace(/\/+$/, "");

export function getDatabaseApiUrl(path: string) {
    return new URL(path.replace(/^\/+/, ""), `${databaseApiBaseUrl}/`);
}
