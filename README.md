# Electric Vehicle Battery Lifecycle Policy Index

The EVBL Index tracks state and local policies related to electric-vehicle battery manufacturing, use, reuse, recycling, and end-of-life management. The site combines an interactive map, searchable policy records, summaries, and project information.

## Project Scope

The policy taxonomy includes:

- End-of-life management and circularity, including producer responsibility, take-back programs, recycling, landfill restrictions, hazardous-waste transport, and second-life battery use.
- Supply-chain and sustainable manufacturing, including incentives, sourcing transparency, and battery-passport standards.
- State, county, and municipal policy tracking, supported by legislative data, agency sources, and geographic boundary files.

## Repository Layout

| Folder | Purpose |
| --- | --- |
| `Frontend/` | Next.js website, Clerk sign-in, map, policy search, Updates, and API proxy routes. |
| `Database/` | FastAPI service, MongoDB access, Clerk verification, API routes, and backend tests. |
| `Database/Scripts/` | LegiScan collection and Gemini policy-summary tools. |
| `Scripts/legal_map/` | Prepares local boundary GeoJSON files for the frontend map. |

## Requirements

- Node.js **20.9.0 or newer** and npm for the frontend.
- Python 3 and pip for the backend and data scripts.
- A MongoDB database and connection URI for local backend use.
- Clerk account and API keys for authentication. Use Development keys locally and Production keys only in deployment.
- Optional: LegiScan and Gemini API credentials if you plan to run those data-collection tools.

Never commit `.env` files or share secret keys. Frontend environment files are ignored by Git; `Database/.env_example` is a placeholder template and contains no credentials.

## Local Development

The site has two services. Run the backend and frontend in separate terminals.

### 1. Configure and run the database API

In PowerShell, from the repository root:

```powershell
cd Database
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env_example .env
```

Open `Database/.env` and set:

```dotenv
LAW_URI=your_mongodb_connection_uri
CLERK_SECRET_KEY=your_clerk_development_secret_key
EVBL_URL=http://127.0.0.1:8000
```

`CLERK_SECRET_KEY` must come from the same **Clerk Development instance** as the frontend's Development publishable key. `EVBL_URL` is used by backend admin operations that call the API itself. Keep this file private.

Start the API while the virtual environment is active:

```powershell
python -m uvicorn server:app --reload --host 127.0.0.1 --port 8000
```

Check that it is running by opening [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs). The interactive page lists the FastAPI endpoints.

### 2. Configure and run the frontend

Open a second terminal and run:

```powershell
cd Frontend
npm install
```

Create `Frontend/.env.local` and add:

```dotenv
DATABASE_API_URL=http://127.0.0.1:8000
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_development_publishable_key
CLERK_SECRET_KEY=your_clerk_development_secret_key
```

Copy the two Clerk Development keys from **Clerk Dashboard → Development → API keys**. They must belong to the same instance. The publishable key starts with `pk_test_`; the secret key starts with `sk_test_`. Never put a secret key in a `NEXT_PUBLIC_` variable.

Start the website:

```powershell
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000). In PowerShell, use `npm.cmd` if the execution policy blocks `npm.ps1`.

The map and policy search need the FastAPI service running. If the site reports **“The policy search API could not be reached”**, check that `http://127.0.0.1:8000/docs` opens and that `DATABASE_API_URL` points to the same backend. Restart Next.js after changing environment variables.

## Website Pages and API Flow

- `/` — home page, interactive policy map, Latest Legislation, Objectives, and Partners.
- `/search` — searchable policy records.
- `/updates` — community-submitted policy updates.
- `/about` and `/accessibility` — project and accessibility information.
- `/admin` — admin dashboard; access is controlled by Clerk public metadata.
- `/api/policies/search`, `/api/policies/map-summary`, and `/api/latest-legistlation` — frontend routes that call the FastAPI service.

The map boundary files are served from `Frontend/public/legal-map/`. Processed boundary files are preferred; source files are used as a fallback. Policy data and counts come from the database API, not the GeoJSON files.

## Admin Permissions

The admin UI and API use the signed-in Clerk user's `publicMetadata.auth` numeric value:

| `auth` value | Role | Admin dashboard |
| ---: | --- | --- |
| `0` | User | No access |
| `1` | Moderator | Access |
| `2` | Admin | Access |
| `3` | Developer | Access |

Set trusted users' public metadata through an authorized Clerk/backend workflow. Do not let users set their own permissions from frontend code. A user must sign in to the same Clerk instance configured by the service.

## Testing and Checks

From `Frontend/`:

```powershell
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd run build
```

From `Database/` with the Python environment activated:

```powershell
python -m pytest -q
```

The backend tests use test fixtures and do not require production credentials. The frontend package currently has lint, type-check, and build checks; no separate automated frontend unit-test command is configured.

## Optional Data Tools

The LegiScan and Gemini tools are in `Database/Scripts/`. Run them from the `Database/` directory so they load `Database/.env`:

```powershell
python Scripts/legiscan.py NJ Electric Vehicle Batteries
python Scripts/gemini.py educators
```

Set `LEGISCAN_KEY` for LegiScan, `GEMINI_KEY` for Gemini, and `EVBL_URL` to the backend API base URL. These tools send results to the EVBL API; confirm the target URL before running them against production.

To regenerate processed geographic boundaries, run from the repository root:

```powershell
python -m pip install -r Scripts/legal_map/requirements.txt
python Scripts/legal_map/prepare_boundaries.py
```

## Production Deployment

### Backend

Deploy `Database/` as a Python web service (the project currently uses Render). Install dependencies with:

```text
pip install -r requirements.txt
```

Use this start command:

```text
python -m uvicorn server:app --host 0.0.0.0 --port $PORT
```

Configure the service's environment variables: `LAW_URI`, `CLERK_SECRET_KEY` from the Clerk **Production** instance, and `EVBL_URL` set to the deployed backend base URL. Add `LEGISCAN_KEY` or `GEMINI_KEY` only when those optional integrations are used.

### Frontend

Deploy `Frontend/` as the Vercel project root. Add these variables in **Vercel → Project → Settings → Environment Variables**, scoped to **Production**:

```text
DATABASE_API_URL=https://your-backend-host/
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...
```

Use matching keys from the same Clerk **Production** instance. `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is public by design; `CLERK_SECRET_KEY` is private and server-side only. Save the variables and redeploy—existing deployments do not receive changed variables.

The app's Production Clerk instance is configured for `evbl.select`. Keep local development on `pk_test_...` and `sk_test_...`; production keys reject localhost. Development and Production Clerk users are separate and do not transfer automatically.

### Clerk Domain and Google Sign-In

For Clerk domain verification, add the exact records Clerk displays at the authoritative DNS provider. The records previously supplied for `evbl.select` were:

| Type | Host | Value |
| --- | --- | --- |
| TXT | `_dmarc` | `v=DMARC1; p=none;` |
| CNAME | `accounts` | `accounts.clerk.services` |
| CNAME | `clerk` | `frontend-api.clerk.services` |
| CNAME | `clk._domainkey` | `dkim1.lt7d9p1u5k5x.clerk.services` |
| CNAME | `clk2._domainkey` | `dkim2.lt7d9p1u5k5x.clerk.services` |
| CNAME | `clkmail` | `mail.lt7d9p1u5k5x.clerk.services` |

Use relative hostnames if the DNS provider appends `evbl.select`; use full hostnames only if requested. Do not overwrite an existing DMARC policy. If using a proxying DNS service, Clerk CNAMEs must be DNS-only, not proxied. After saving, run Clerk's domain verification again.

Google sign-in is optional. Clerk Development can use shared Google OAuth credentials; Production requires a Google OAuth **Web application** client. In Google Cloud, configure the OAuth consent screen, add `https://evbl.select` as an authorized JavaScript origin, and add the exact Authorized Redirect URI shown in Clerk. Enter the Google Client ID and Client Secret in the Clerk Production Google connection, never in frontend source or a public environment variable. See the [Clerk Google connection guide](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google).

## Troubleshooting

- **Local Clerk says Production keys only work on `evbl.select`:** use Development `pk_test_...` and matching `sk_test_...` in `Frontend/.env.local`; restart Next.js.
- **Policy search cannot reach the API:** start FastAPI and check `DATABASE_API_URL`. For a deployed frontend, point it to the deployed backend, not localhost.
- **Google says `Missing required parameter: client_id`:** add a Google Client ID and Secret to the Google connection in the same Clerk instance the site uses.
- **User is missing from Clerk's Users list:** check the correct instance. Development and Production user lists are separate.
- **An exposed secret:** rotate it in its provider immediately and update every environment where it is used. Never paste secrets into chat or commit them.

For frontend-specific Clerk setup details, see [`Frontend/README.md`](Frontend/README.md). For backend details, see [`Database/README.md`](Database/README.md). For the data tools, see [`Database/Scripts/`](Database/Scripts/) and [`Scripts/legal_map/README.md`](Scripts/legal_map/README.md).
