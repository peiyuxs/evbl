# Electric Vehicle Battery Lifecycle (EVBL) Policy Index

![EVBL Index Logo](Electric-Vehicle-Battery-Lifecycle-Policy-Index/Frontend/public/evbl_logo_large.png)

[evbl.select](https://evbl.select)

The EVBL Index tracks state and local policies about electric-vehicle (EV) battery manufacturing, use, reuse, recycling, and end-of-life management. The website combines an interactive map, searchable policy records, AI-assisted summaries, and project information.

This README is the **starting point for the whole project**. It explains what each part does, which tools and accounts you need, how to set everything up from zero, how we work day to day, and how to fix common problems. Two more READMEs go deeper:

- [`Frontend/README.md`](Frontend/README.md): the website (Next.js), Clerk sign-in, and deploying to Vercel.
- [`Database/README.md`](Database/README.md): the backend API (FastAPI), MongoDB, and the data-collection scripts. *(This is our "backend" folder. It is named `Database/` in the repo.)*

> **New here?** Read [How the project fits together](#1-how-the-project-fits-together), then follow [First-time setup](#4-first-time-setup-step-by-step) from top to bottom.

---

## Table of contents

1. [How the project fits together](#1-how-the-project-fits-together)
2. [Repository layout](#2-repository-layout)
3. [Tools, accounts, and resources](#3-tools-accounts-and-resources)
4. [First-time setup (step by step)](#4-first-time-setup-step-by-step)
5. [Everyday workflow](#5-everyday-workflow)
6. [How policy data gets into the site](#6-how-policy-data-gets-into-the-site)
7. [Admin permissions](#7-admin-permissions)
8. [Testing and checks](#8-testing-and-checks)
9. [Optional data tools](#9-optional-data-tools)
10. [Production deployment](#10-production-deployment)
11. [Troubleshooting](#11-troubleshooting)
12. [Security rules](#12-security-rules)
13. [Glossary](#13-glossary)

---

## 1. How the project fits together

There are two programs you run on your computer, plus a few online services they talk to.

```text
 Your browser
      |
      v
 FRONTEND  (Next.js website)          http://localhost:3000
      |   \
      |    \__ Clerk  (sign-in, user accounts, roles, bookmarks)
      v
 BACKEND   (FastAPI, in Database/)    http://127.0.0.1:8000
      |   \
      |    \__ Clerk   (checks who is signed in)
      |     \_ Gemini  (optional: writes policy summaries)
      |      \ LegiScan (optional: finds state bills)
      v
 MongoDB   (database named "law")
```

In plain words:

- **The frontend** is what visitors see: the home page with the map, policy search, updates, bookmarks, and the admin dashboard. It never talks to the database directly. It asks the backend.
- **The backend** is a web API. It reads and writes policies and summaries in MongoDB and checks Clerk to learn who is signed in and what they are allowed to do.
- **MongoDB** stores policies (`policies` collection) and AI summaries (`summaries` collection) inside a database called `law`.
- **Clerk** handles sign-up and sign-in. It also stores each user's role and bookmarks (in the user's *public metadata*), so bookmarks are **not** stored in MongoDB.
- **Updates page entries** are written by admins in the dashboard and saved in the browser's local storage (key `evbl-admin-updates`). They are **not** stored in MongoDB, so they are not shared between browsers or users yet.
- **Map shapes** (state, county, and municipality borders) are GeoJSON files inside the frontend. Policy *counts* on the map come from the backend, not from those files.

Both programs must be running for the site to work fully. The map and search show errors if the backend is off.

---

## 2. Repository layout

| Folder / file | What it is |
| --- | --- |
| `Frontend/` | Next.js website: pages (`app/`), reusable pieces (`components/`), helpers (`lib/`), images and map data (`public/`), and the `proxy.ts` that protects `/admin`. |
| `Database/` | The backend. FastAPI server (`server.py`), route files (`api/`), database access code (`dao/`), data shapes (`schema/`), Clerk helpers (`clerk_lib.py`), and tests (`tests/`). |
| `Database/Scripts/` | `legiscan.py` (collect state bills) and `gemini.py` (generate summaries). The backend also imports these. |
| `Scripts/web_scraper.py` | Collects municipal (local) policies from websites and has Gemini review them for relevance. |
| `Scripts/legal_map/` | `prepare_boundaries.py` converts raw map files into lighter, faster ones for the frontend. |
| `README.md` | This file. |

---

## 3. Tools, accounts, and resources

### Software to install on your computer

| Tool | Version | Used for | Check it works |
| --- | --- | --- | --- |
| [Git](https://git-scm.com/downloads) | any recent | Downloading the code and saving changes | `git --version` |
| [Node.js](https://nodejs.org/) (includes `npm`) | **20.9.0 or newer** | Running the frontend | `node --version` and `npm --version` |
| [Python](https://www.python.org/downloads/) (includes `pip`) | 3.10 or newer recommended | Running the backend and scripts | `python --version` (on macOS/Linux you may need `python3 --version`) |
| A code editor, such as [VS Code](https://code.visualstudio.com/) | any | Reading and editing code | n/a |

Windows tip: when installing Python, tick **"Add python.exe to PATH"**.

### Online accounts

| Service | Required? | What you need from it | Where it goes |
| --- | --- | --- | --- |
| [MongoDB Atlas](https://www.mongodb.com/atlas) (or another MongoDB) | **Yes** | A connection URI to a database | `LAW_URI` in `Database/.env` |
| [Clerk](https://dashboard.clerk.com/) | **Yes** | A **Development** publishable key (`pk_test_...`) and secret key (`sk_test_...`) | `Frontend/.env.local` and `Database/.env` |
| [LegiScan](https://legiscan.com/legiscan) | Optional | An API key | `LEGISCAN_KEY` |
| [Google AI Studio (Gemini)](https://aistudio.google.com/) | Optional | An API key | `GEMINI_KEY` (and `GENAI_API_KEY` for `web_scraper.py`) |
| [Render](https://render.com/) | Deployment only | Hosts the backend | n/a |
| [Vercel](https://vercel.com/) | Deployment only | Hosts the frontend | n/a |

Ask a teammate to invite you to the team's **Clerk application** and **MongoDB project** rather than creating separate ones, so everyone shares the same data and settings. If you are working alone, create your own free accounts.

### Technologies used

Next.js 16, React 19, TypeScript, Tailwind CSS (frontend). FastAPI, Pydantic, PyMongo, pytest (backend). Clerk (authentication). Google Gemini (summaries and reviews). LegiScan API (state legislation). GeoPandas (map boundary processing).

---

## 4. First-time setup (step by step)

Do these in order. Each step ends with a way to check that it worked.

### Step 1. Download the code

```bash
git clone <repository-url>
cd Electric-Vehicle-Battery-Lifecycle-Policy-Index
```

Replace `<repository-url>` with the repository's clone link from GitHub. If you downloaded a ZIP instead, unzip it and open a terminal inside the unzipped folder. (A ZIP from GitHub is usually named with a `-main` suffix.)

All commands in this README start from this **repository root** unless they say otherwise.

### Step 2. Set up MongoDB

If a teammate gave you an existing connection URI, skip to Step 3 and use that.

To create your own free database on MongoDB Atlas (the website may look slightly different from these steps):

1. Create an Atlas account and a **free (M0) cluster**.
2. Create a **database user** with a username and password. Save the password somewhere safe.
3. Under **Network Access**, allow your current IP address. (Allowing access from anywhere works for quick local testing, but is less secure.)
4. Click **Connect → Drivers** and copy the connection string. It looks like `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/`. Put your real password in place of `<password>`.

You do **not** need to create the database or collections by hand. The backend uses a database named `law` with `policies` and `summaries` collections, and MongoDB creates them automatically the first time data is saved. A brand-new database is simply empty. See [How policy data gets into the site](#6-how-policy-data-gets-into-the-site) to fill it.

### Step 3. Get your Clerk keys

1. Sign in to the [Clerk Dashboard](https://dashboard.clerk.com/) and open the EVBL application.
2. Choose the **Development** instance in the instance selector. (Never use Production keys on your computer.)
3. Open **API keys** and copy:
   - the **publishable key**, which starts with `pk_test_`
   - the **secret key**, which starts with `sk_test_`

Both keys must come from the **same** Development instance.

### Step 4. Set up and start the backend

Open **Terminal 1**.

**macOS / Linux**

```bash
cd Database
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env_example .env
```

**Windows (PowerShell)**

```powershell
cd Database
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env_example .env
```

(`venv` creates a private box of Python packages for this project. When it is active, your prompt starts with `(.venv)`. If PowerShell blocks the activate script, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, then try again.)

Open the new `Database/.env` file in your editor and fill it in:

```dotenv
LAW_URI="your_mongodb_connection_uri"
CLERK_SECRET_KEY="your_clerk_development_secret_key"
EVBL_URL="http://127.0.0.1:8000"
```

`.env_example` only lists the first two values. Add `EVBL_URL` yourself: admin tools and the data scripts use it to call the backend. Add `LEGISCAN_KEY` and `GEMINI_KEY` later if you will use [the data tools](#9-optional-data-tools).

Start the backend (still in `Database/`, with `(.venv)` showing):

```bash
python -m uvicorn server:app --reload --host 127.0.0.1 --port 8000
```

**Check it worked:** open <http://127.0.0.1:8000/docs>. You should see a page listing the API's endpoints. Leave this terminal running.

### Step 5. Set up and start the frontend

Open **Terminal 2** at the repository root.

```bash
cd Frontend
npm install
```

Create a file named `.env.local` inside `Frontend/` with:

```dotenv
DATABASE_API_URL=http://127.0.0.1:8000
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_development_publishable_key
CLERK_SECRET_KEY=your_clerk_development_secret_key
```

Important: if you leave out `DATABASE_API_URL`, the website quietly falls back to the **hosted** backend on Render instead of your local one.

Start the website:

```bash
npm run dev
```

On Windows PowerShell, use `npm.cmd run dev` if you see an execution-policy error.

**Check it worked:** open <http://localhost:3000>. The home page loads. With the backend running and data in the database, the map shows policy counts.

### Step 6. Create your account and test sign-in

1. On the site, click **Sign in** and create an account.
2. In the Clerk Dashboard, check **Development → Users**. Your account should appear there.

New accounts are regular users (`auth` level `0`) with no admin access. See [Admin permissions](#7-admin-permissions) to learn how to be promoted.

### Setup checklist

- [ ] `git --version`, `node --version` (20.9.0+), and `python --version` all work
- [ ] `Database/.env` has `LAW_URI`, `CLERK_SECRET_KEY`, and `EVBL_URL`
- [ ] <http://127.0.0.1:8000/docs> opens
- [ ] `Frontend/.env.local` has `DATABASE_API_URL`, the publishable key, and the secret key
- [ ] <http://localhost:3000> opens and you can sign in

---

## 5. Everyday workflow

### Starting work each day

1. Pull the latest code: `git pull`.
2. If `Database/requirements.txt` changed, activate the venv and run `python -m pip install -r requirements.txt` again. If `Frontend/package.json` changed, run `npm install` in `Frontend/`.
3. Start the backend (Terminal 1) and the frontend (Terminal 2) as in Steps 4 and 5. The venv must be activated again in each new terminal.
4. Restart the frontend after changing `.env.local`. Next.js only reads it at startup.

### Making a change

The steps below are a sensible default. If the team uses a different branching or review process, follow that instead and update this section.

1. **Create a branch** from the latest main branch: `git checkout -b short-description-of-change`.
2. **Edit the code.** The frontend reloads automatically when you save. The backend reloads automatically because of `--reload`.
3. **Check your work** with the commands in [Testing and checks](#8-testing-and-checks).
4. **Review what changed:** `git status` and `git diff`. Make sure no `.env` file or secret key appears.
5. **Commit:** `git add <files>` then `git commit -m "Describe what and why"`.
6. **Push and open a pull request:** `git push -u origin your-branch-name`, then open a pull request on GitHub and ask a teammate to review it.

### Where to make common changes

| I want to... | Look here |
| --- | --- |
| Change a page's content or layout | `Frontend/app/<page>/page.tsx` |
| Edit a shared piece (navbar, footer, policy card, map) | `Frontend/components/` |
| Change team members, partner logos, or objectives | `Frontend/components/team.tsx`, `partners.tsx`, `objectives.tsx` and images in `Frontend/public/` |
| Add or change a backend endpoint | `Database/api/*_routes.py`, then register it in `Database/server.py` if it is a new router |
| Change how data is stored or queried | `Database/dao/` and `Database/schema/` |
| Change who can do what | `Database/clerk_lib.py`, `Database/api/admin_routes.py`, `Frontend/proxy.ts` |

---

## 6. How policy data gets into the site

A new database starts empty. Policies arrive through one of these routes:

1. **State bills from LegiScan:** run `Database/Scripts/legiscan.py`, or use the admin dashboard's LegiScan generation. See [Optional data tools](#9-optional-data-tools).
2. **Local (municipal) policies:** run `Scripts/web_scraper.py`, which scrapes sites and uses Gemini to judge relevance.
3. **Manual entry:** moderators and admins can add and edit policies in the `/admin` dashboard.

Every new policy is saved with `approved: false`, whichever route it comes from. A moderator or admin then reviews it and approves it in the admin dashboard.

**Summaries:** after policies exist, `Database/Scripts/gemini.py` asks Gemini to write a summary for a given *use case* (for example `educators`). Summaries are also saved as unapproved and need review.

Typical flow: **collect → store (unapproved) → human review and approve → generate summaries → review summaries → visible to users**.

Map shapes live in `Frontend/public/legal-map/`. Only if the borders themselves need to change, regenerate them (see [Optional data tools](#9-optional-data-tools)).

---

## 7. Admin permissions

The admin dashboard (`/admin`) and the admin API read the signed-in Clerk user's `publicMetadata.auth` number:

| `auth` value | Role | Admin dashboard |
| ---: | --- | --- |
| `0` | User | No access (the page returns a 404) |
| `1` | Moderator | Access |
| `2` | Admin | Access; backend admin endpoints require level 2 or higher |
| `3` | Developer | Access |

Notes:

- Missing metadata is treated as `0` and filled in automatically the first time the user is checked.
- A person can only grant levels up to their own level.
- **To make your first admin on your own Development instance:** in the Clerk Dashboard open **Users → (your user) → Metadata → Public** and set `{"auth": 2}`. After that, admins can change other users' levels from the dashboard.
- Never let users set their own permissions from frontend code.
- The backend's policy and summary write endpoints do not check permissions themselves yet. See [`Database/README.md` Known limitations](Database/README.md#13-known-limitations).
- Development and Production Clerk users are separate. Promote people in each instance separately.

---

## 8. Testing and checks

Run these before every pull request.

**Frontend** (from `Frontend/`):

```bash
npm run lint            # style and common mistakes
npx tsc --noEmit        # type check
npm run build           # makes sure the site builds
```

**Backend** (from `Database/`, venv active):

```bash
python -m pytest -q
```

The backend tests use fakes, so they need **no** real database, Clerk, or API keys. There is no automated frontend test command yet. For the frontend, also click through the pages you changed in the browser.

---

## 9. Optional data tools

You only need these to collect or summarize data. Run the two `Database/Scripts` tools **from inside `Database/`** with the venv active, so they find `Database/.env`. They send results to the backend at `EVBL_URL`, so **check that URL before running them**. A production URL means you are changing live data.

### LegiScan (state bills)

Needs `LEGISCAN_KEY` and `EVBL_URL` in `Database/.env`.

```bash
python Scripts/legiscan.py NJ Electric Vehicle Batteries
```

The first value is a state code (`NJ`, `CA`, and so on). Everything after it is the search query.

### Gemini summaries

Needs `GEMINI_KEY` and `EVBL_URL`. Run the backend first, since the script calls its API.

```bash
python Scripts/gemini.py educators
```

The value is the summary *use case*. The script skips policies that already have a summary for that use case.

### Municipal web scraper

Run from the repository root. It needs its own packages:

```bash
python -m pip install -r Scripts/requirements.txt
python Scripts/web_scraper.py NJ
```

It supports `NJ` and `CA`. This script reads the Gemini key from **`GENAI_API_KEY`** (not `GEMINI_KEY`) and sends to `EVBL_URL`, so set these in the environment or a `.env` file in the folder you run it from. It currently has `test_mode = True` and dry-run behavior built in. It processes one municipality and sends nothing. A developer must change that setting in the code to import for real.

> ⚠️ **Known issue:** as of this writing `Scripts/web_scraper.py` fails to start with `IndentationError: expected an indented block after 'if' statement` (around line 716, inside `send_to_EVBL`). The `raise ValueError(...)` under `if not policy.get("source_key"):` needs to be indented one level. Check with `python -m py_compile Scripts/web_scraper.py` before relying on this tool.

### Regenerate map boundaries

Only needed if the files in `Frontend/public/legal-map/data/` change. From the repository root:

```bash
python -m pip install -r Scripts/legal_map/requirements.txt
python Scripts/legal_map/prepare_boundaries.py
```

This writes simplified files to `Frontend/public/legal-map/processed/`. The map prefers those files and falls back to the originals. More detail is in [`Scripts/legal_map/README.md`](Scripts/legal_map/README.md).

---

## 10. Production deployment

The live site is **https://evbl.select**. The backend runs on Render and the frontend on Vercel. Deploy the **backend first**, then the frontend.

### Backend (Render)

- **Root directory:** `Database`
- **Build command:** `pip install -r requirements.txt`
- **Start command:** `python -m uvicorn server:app --host 0.0.0.0 --port $PORT`
- **Environment variables:** `LAW_URI`; `CLERK_SECRET_KEY` from the Clerk **Production** instance (`sk_live_...`); `EVBL_URL` set to the deployed backend's own base URL. Add `LEGISCAN_KEY` and `GEMINI_KEY` only if those features are used.

### Frontend (Vercel)

- **Root directory:** `Frontend`
- **Environment variables** (scope: **Production**): `DATABASE_API_URL` (the deployed backend URL), `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (`pk_live_...`), `CLERK_SECRET_KEY` (`sk_live_...`). Both Clerk keys come from the same Production instance.
- **After changing variables, redeploy.** Existing deployments do not pick them up.

Keep `pk_test_` / `sk_test_` keys on your computer and `pk_live_` / `sk_live_` keys in Vercel and Render. Production keys will not work on localhost.

For Clerk domain DNS records and Google sign-in setup, follow [`Frontend/README.md`](Frontend/README.md).

---

## 11. Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| `command not found: python` | Try `python3`. On Windows, reinstall Python with "Add to PATH" ticked. |
| `npm.ps1 cannot be loaded` (PowerShell) | Use `npm.cmd` instead of `npm`. |
| `ModuleNotFoundError` in the backend | The venv is not active, or dependencies are not installed. Activate it and run `python -m pip install -r requirements.txt`. |
| The backend cannot find settings or crashes about `LAW_URI` or `CLERK_SECRET_KEY` | You are not in the `Database/` folder, or `.env` is missing or unfilled. The backend loads `.env` from the folder it is started in. |
| "The policy search API could not be reached" | The backend is not running, or `DATABASE_API_URL` is wrong. Check <http://127.0.0.1:8000/docs>, then restart Next.js. |
| The site shows data you did not expect | `DATABASE_API_URL` is missing, so the site is using the hosted Render backend. Set it in `Frontend/.env.local` and restart. |
| MongoDB connection fails or times out | Wrong password, special characters in the password not URL-encoded, or your IP is not allowed in Atlas **Network Access**. |
| The map or search is empty | The database has no policies yet. See [How policy data gets into the site](#6-how-policy-data-gets-into-the-site). |
| `/admin` shows a 404 | Your user's `auth` level is `0`. Ask an admin to raise it, or set it in Clerk as described in [Admin permissions](#7-admin-permissions). |
| Clerk says Production keys only work on `evbl.select` | You used `pk_live_` / `sk_live_` locally. Use the Development `pk_test_` / `sk_test_` keys and restart. |
| Google sign-in says `Missing required parameter: client_id` | The Google connection in that Clerk instance has no Client ID and Secret. See [`Frontend/README.md`](Frontend/README.md). |
| A user is missing from Clerk's Users list | You are looking at the wrong instance. Development and Production lists are separate. |
| Port 3000 or 8000 is already in use | Close the other process, or start on another port (for example `--port 8001`) and update `DATABASE_API_URL` and `EVBL_URL` to match. |

---

## 12. Security rules

- **Never commit** `.env` or `.env.local` files, API keys, database passwords, or Clerk secret keys. `.env` files are ignored by Git. Still, check `git status` before every commit. The repository's `.gitignore` files do not currently list the Python virtual environment, so add a line `.venv/` to the root `.gitignore` to avoid accidentally committing `Database/.venv`.
- Only the Clerk *publishable* key may be public (it is designed for browser code). Never put a secret key in a variable that starts with `NEXT_PUBLIC_`.
- Never paste secrets into chat, issues, pull requests, or screenshots.
- **If a secret is exposed**, rotate it immediately in its provider (Clerk, MongoDB, LegiScan, Google) and update every place that uses it.
- Use Development keys locally, Production keys only in deployment.

---

## 13. Glossary

| Term | Meaning |
| --- | --- |
| **API** | A set of web addresses a program can call to get or change data. |
| **Backend** | The server program that talks to the database. Here, the FastAPI app in `Database/`. |
| **Frontend** | The website users see in their browser. Here, the Next.js app in `Frontend/`. |
| **Virtual environment (venv)** | A private folder of Python packages for one project. |
| **Environment variable** | A named setting (like a key or URL) kept outside the code, usually in a `.env` file. |
| **Clerk** | The service that manages sign-in, users, and roles. |
| **MongoDB / Atlas** | The database and its hosted cloud service. |
| **LegiScan** | A service with data on state legislation. |
| **Gemini** | Google's AI model, used to write summaries and judge relevance. |
| **Use case** | The audience a summary is written for (for example `educators`). |
| **GeoJSON** | A file format for map shapes. |
| **Pull request (PR)** | A request to merge your branch into the main code, reviewed by teammates. |
