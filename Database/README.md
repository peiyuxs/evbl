# EVBL Backend (FastAPI + MongoDB)

This folder (`Database/`) is the **backend** of the Electric Vehicle Battery Lifecycle (EVBL) Policy Index. It is a web API built with **FastAPI**. It stores and serves policies and summaries from **MongoDB**, checks who is signed in through **Clerk**, and includes tools that collect bills from **LegiScan** and write summaries with **Google Gemini**.

The website in [`../Frontend`](../Frontend/README.md) calls this API. Nobody needs to open this folder to *use* the site, but you need it running to *develop* the site.

> Looking for the big picture, accounts, and the full project workflow? Start with the [root README](../README.md).

---

## Table of contents

1. [What you need first](#1-what-you-need-first)
2. [First-time setup](#2-first-time-setup)
3. [Running the API](#3-running-the-api)
4. [Environment variables](#4-environment-variables)
5. [Project structure](#5-project-structure)
6. [Database and data model](#6-database-and-data-model)
7. [API endpoints](#7-api-endpoints)
8. [Authentication and roles](#8-authentication-and-roles)
9. [Data tools: LegiScan and Gemini](#9-data-tools-legiscan-and-gemini)
10. [Testing](#10-testing)
11. [Development workflow](#11-development-workflow)
12. [Deploying to Render](#12-deploying-to-render)
13. [Known limitations](#13-known-limitations)
14. [Troubleshooting](#14-troubleshooting)

---

## 1. What you need first

- **Python 3** (3.10 or newer recommended) and `pip`. Check with `python --version` (on macOS/Linux, `python3 --version`).
- **A MongoDB connection URI.** Ask a teammate for the team's, or create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas). Step-by-step instructions are in the [root README, Step 2](../README.md#step-2-set-up-mongodb).
- **A Clerk Development secret key** (`sk_test_...`) from the team's Clerk application. It must belong to the same Clerk instance as the frontend's publishable key.
- *Optional:* a LegiScan API key and a Gemini API key, if you will run the data tools.

---

## 2. First-time setup

All commands run from this `Database/` folder. From the repository root, first run `cd Database`.

### Step 1. Create a virtual environment

A virtual environment ("venv") is a private box of Python packages for this project, so it does not clash with other projects.

**macOS / Linux**

```bash
python3 -m venv .venv
source .venv/bin/activate
```

**Windows (PowerShell)**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

When it is active, your prompt starts with `(.venv)`. If PowerShell refuses to run the script, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once and try again. **Activate the venv again every time you open a new terminal.**

### Step 2. Install the dependencies

```bash
python -m pip install -r requirements.txt
```

This installs FastAPI, PyMongo, the Clerk SDK, Pydantic, pytest, Gemini's SDK, and the other packages in `requirements.txt`.

### Step 3. Create your `.env` file

**macOS / Linux:** `cp .env_example .env`
**Windows (PowerShell):** `Copy-Item .env_example .env`

Open `.env` and fill it in:

```dotenv
LAW_URI="mongodb+srv://<user>:<password>@<cluster>.mongodb.net/"
CLERK_SECRET_KEY="sk_test_replace_me"
EVBL_URL="http://127.0.0.1:8000"
```

`.env_example` only contains the first two lines. Add `EVBL_URL` yourself (it is explained in [Section 4](#4-environment-variables)). If you will use the data tools, also add `LEGISCAN_KEY` and `GEMINI_KEY`.

The `.env` file is ignored by Git. Never commit or share it.

### Step 4. Start the API and check it

```bash
python -m uvicorn server:app --reload --host 127.0.0.1 --port 8000
```

Open <http://127.0.0.1:8000/docs>. You should see an interactive page listing every endpoint, where you can try requests directly. If so, setup is done.

---

## 3. Running the API

**Always start the server from inside `Database/`.** The code loads `.env` from the current folder and imports its own modules (`api`, `dao`, `schema`) by relative path, so starting it from elsewhere breaks both.

Pick **one** of these. They do the same job:

| Command | When to use it |
| --- | --- |
| `python -m uvicorn server:app --reload --host 127.0.0.1 --port 8000` | The standard way, same server as production. `--reload` restarts when you edit code. |
| `uv run fastapi dev server.py` | FastAPI's development command (the `uv` tool is in `requirements.txt`). It also reloads automatically and serves on port 8000 by default. |

Stop the server with `Ctrl + C`.

Useful addresses while it runs:

- <http://127.0.0.1:8000/docs> — interactive API documentation (Swagger UI)
- <http://127.0.0.1:8000/redoc> — alternative documentation view
- <http://127.0.0.1:8000/policies> — a quick test that should return a list (empty `[]` for a new database)

The frontend expects the API at `http://127.0.0.1:8000` unless you set `DATABASE_API_URL` in `Frontend/.env.local`.

---

## 4. Environment variables

Set these in `Database/.env` locally, and in Render's dashboard when deployed.

| Variable | Required | Used for |
| --- | --- | --- |
| `LAW_URI` | **Yes** | MongoDB connection URI. The API uses the database named `law`. |
| `CLERK_SECRET_KEY` | **Yes** | Lets the API verify signed-in users and read or update their Clerk metadata. Use `sk_test_...` locally and `sk_live_...` in production. |
| `EVBL_URL` | Needed for admin passthrough endpoints and the data tools | The backend's own base URL (for example `http://127.0.0.1:8000`). Scripts and some admin endpoints use it to call the API. |
| `LEGISCAN_KEY` | Only for LegiScan collection | Your LegiScan API key. |
| `GEMINI_KEY` | Only for summaries | Your Google Gemini API key. |

The scraper in `../Scripts/web_scraper.py` uses a differently named variable, `GENAI_API_KEY`. See the [root README](../README.md#9-optional-data-tools).

---

## 5. Project structure

```text
Database/
├── server.py            Creates the FastAPI app and registers all route groups
├── clerk_lib.py         Clerk helpers: check sign-in, read/change roles, bookmarks, list users
├── api/                 Route files (the URLs the API offers)
│   ├── policy_routes.py     /policies...
│   ├── summary_routes.py    /summaries...
│   ├── bookmark_routes.py   /bookmarks...
│   ├── user_routes.py       /users/auth
│   ├── admin_routes.py      /admin...  (admin only)
│   ├── gemini_routes.py     /gemini...
│   └── legiscan_routes.py   /legiscan...
├── dao/                 "Data access objects": the only code that talks to MongoDB
│   ├── db.py                Opens the MongoDB connection
│   ├── policy_dao.py        Policy queries
│   └── summary_dao.py       Summary queries
├── schema/              Data shapes (Pydantic models)
│   ├── database_models.py   Policy, Summary, Bookmark, ...
│   └── api_models.py
├── Scripts/             legiscan.py and gemini.py (CLI tools, also imported by the API)
├── tests/               pytest tests and shared fixtures (conftest.py)
├── requirements.txt     Python packages
├── .env_example         Template for your private .env
└── .gitignore
```

How a request flows: **route file** (`api/`) → **DAO** (`dao/`) → **MongoDB**. Routes check input and permissions, DAOs run the database queries, and schemas describe valid data.

---

## 6. Database and data model

- **Database name:** `law`
- **Collections:** `policies` and `summaries`. You do not create them by hand. MongoDB makes them the first time data is saved, so a new empty database is fine.
- **Bookmarks** are **not** in MongoDB. They are stored in each user's Clerk public metadata.

### Policy (`policies`)

| Field | Notes |
| --- | --- |
| `policy_id`, `_id` | Same value (a MongoDB ObjectId), created automatically |
| `doc_type`, `title`, `description`, `status` | Required text |
| `jurisdiction` | Required: `level`, `state`, `county`, `municipality` |
| `identifiers` | Required: `official_num`, `bill_num`, `regulation_num` |
| `source` | Required: `source_name`, `source_type`, `source_url` |
| `last_action_date`, `effective_date`, `enacted_date` | Optional date text |
| `source_key` | Optional. If present, saving a policy **upserts** (updates the existing one instead of duplicating) |
| `ai_review` | Optional: `decision` (`relevant`, `irrelevant`, `uncertain`) and `reason` |
| `review_status`, `data` | Optional review state and attached document text (`text`, `mime`) |
| `approved` | `true` or `false`. **New policies are always saved as `false`** |

### Summary (`summaries`)

`policy_id`, `usecase` (the audience, such as `educators`), `summary` (HTML text from Gemini), and `approved`.

The models reject unknown fields (`extra="forbid"`), so requests with misspelled or extra fields return a `422` error. The exact shapes are in `schema/database_models.py`.

---

## 7. API endpoints

Open <http://127.0.0.1:8000/docs> for the always-current list with a "Try it out" button. A summary:

### Policies

| Method and path | Purpose |
| --- | --- |
| `GET /policies` | List policies (`?quantity=10&page=1`) |
| `GET /policies/sorted_by_last_action_date` | Newest activity first (same paging) |
| `POST /policies` | Create a policy (saved with `approved=false`) |
| `POST /policies/search` | Search with MongoDB-style criteria in the JSON body |
| `GET /policies/policy_ids` | All policy IDs |
| `GET /policies/{policy_id}` | One policy |
| `PUT /policies/{policy_id}` | Update a policy |
| `DELETE /policies/{policy_id}` | Delete a policy |
| `GET /policies/approve/{policy_id}` | Mark a policy approved |

### Summaries

| Method and path | Purpose |
| --- | --- |
| `GET /summaries`, `POST /summaries` | List or create |
| `GET`, `PUT`, `DELETE /summaries/{summary_id}` | One summary |
| `GET /summaries/approve/{summary_id}` | Mark approved |
| `GET /summaries/by-policy/{policy_id}` | Summaries for a policy |
| `GET /summaries/usecase` | All use cases in use |
| `GET /summaries/usecase/{usecase}/policy_id/{policy_id}` | One summary by use case and policy |
| `GET /summaries/by_usecase/{usecase}` | Summaries for a use case |
| `GET /summary/valid_usecase/{usecase}` | Check whether a use case exists |

### Bookmarks and users (sign-in required)

| Method and path | Purpose |
| --- | --- |
| `GET /bookmarks`, `POST /bookmarks` | List or add the user's bookmarks |
| `DELETE /bookmarks/{policy_id}` | Remove a bookmark |
| `GET /bookmarks/policies`, `GET /bookmarks/summaries` | Full records for bookmarks |
| `GET /bookmarks/policies/search`, `GET /bookmarks/summaries/search` | Search within bookmarks |
| `GET /users/auth` | Returns `{"is_signed_in": true/false}` |

### Gemini and LegiScan

| Method and path | Purpose |
| --- | --- |
| `POST /gemini/convert_policy?policy_id=...&usecase=...` | Summarize one policy and save it |
| `POST /gemini/generate_summaries?usecase=...` | Summarize every policy lacking one for that use case |
| `PUT /gemini/update_summary` | Regenerate a summary |
| `GET /gemini/list_models` | List available Gemini models |
| `GET /legiscan/generate_policies?state=NJ&query=...` | Collect bills from LegiScan and save them |

### Admin (`/admin/...`, admin only)

Includes `/admin/get_users`, `/admin/change_permissions/{user_id}/{level}`, `/admin/change_model`, `/admin/legiscan/generate_policies`, `/admin/generate_summaries`, `/admin/convert_policy`, and policy and summary management endpoints. See `api/admin_routes.py`. Browse them under the "Admin", "Policy Management", "Summary Management", "User Management", and "Model Management" groups in `/docs`.

---

## 8. Authentication and roles

Authentication uses **Clerk**. The frontend sends the signed-in user's token in an `Authorization: Bearer <token>` header. `clerk_lib.py` checks it with Clerk using `CLERK_SECRET_KEY`.

Roles live in the Clerk user's `publicMetadata.auth` number:

| `auth` | Role | Backend meaning |
| ---: | --- | --- |
| `0` | User | Signed-in user |
| `1` | Moderator | Can open the frontend admin dashboard |
| `2` | Admin | **Can call `/admin/...` backend endpoints** |
| `3` | Developer | Everything an admin can |

Missing metadata is treated as `0` and filled in the first time a user is checked. A person can only set another user's level up to their own level.

To try signed-in endpoints from `/docs`, you need a real Clerk token, which is easiest to get by using the frontend. For routine work, write a test instead (see below).

---

## 9. Data tools: LegiScan and Gemini

Both live in `Scripts/` and run **from inside `Database/`** so they find `.env`. They send their results to the API at `EVBL_URL`, so **check that URL first**. If it points to production, you are changing live data. The API must be running (locally or remotely) for them to work.

### LegiScan: collect state bills

Needs `LEGISCAN_KEY` and `EVBL_URL`.

```bash
python Scripts/legiscan.py NJ Electric Vehicle Batteries
```

- First value: the state code (`NJ`, `CA`, `WA`, ...).
- The rest: the search text.
- Each bill found is converted to the policy format and posted to `EVBL_URL/policies` (saved as unapproved).

### Gemini: generate summaries

Needs `GEMINI_KEY` and `EVBL_URL`.

```bash
python Scripts/gemini.py educators
```

- The value is the *use case*, the audience the summary is written for.
- For every policy that has document text and no summary yet for that use case, it asks Gemini for an HTML summary and uploads it (unapproved).
- It prints progress and ends with counts of uploaded, skipped, and errored policies.
- The model name is set in `Scripts/gemini.py`; an admin can change it while the server runs with `/admin/change_model`.

### After running a tool

Review and approve the new records in the frontend admin dashboard. See [How policy data gets into the site](../README.md#6-how-policy-data-gets-into-the-site).

---

## 10. Testing

With the venv active, from `Database/`:

```bash
python -m pytest -q
```

Useful variants:

```bash
python -m pytest tests/test_policy_routes.py     # one file
python -m pytest -k bookmark                      # tests with "bookmark" in the name
python -m pytest -x                               # stop at the first failure
```

The tests use fakes (monkeypatching), so they need **no** real MongoDB, Clerk, or Gemini keys. `tests/conftest.py` adds `Database/` to Python's path so the imports work. When you add an endpoint, add a matching test file or test in `tests/`.

---

## 11. Development workflow

1. Activate the venv and start the API with `--reload`.
2. Create a branch: `git checkout -b my-change`.
3. Edit code. The server restarts on save. Try the change at <http://127.0.0.1:8000/docs>.
4. Run `python -m pytest -q`.
5. Check `git status` so no `.env` file is included, then commit, push, and open a pull request.

**Adding a new endpoint:**

1. Add the function to the right file in `api/` (or make a new `*_routes.py` with an `APIRouter`).
2. If it is a new router, import it and add `app.include_router(...)` in `server.py`.
3. Put any new database query in `dao/`, and any new data shape in `schema/`.
4. Add a test in `tests/`.
5. If the website needs it, add a matching proxy route in `Frontend/app/api/` (see the [Frontend README](../Frontend/README.md)).

**Adding a dependency:** `python -m pip install <package>`, then add it to `requirements.txt` so teammates and Render get it.

---

## 12. Deploying to Render

The backend runs as a Python web service (currently on Render).

- **Root directory:** `Database`
- **Build command:** `pip install -r requirements.txt`
- **Start command:** `python -m uvicorn server:app --host 0.0.0.0 --port $PORT`
- **Environment variables:** `LAW_URI`, `CLERK_SECRET_KEY` (from the Clerk **Production** instance, `sk_live_...`), and `EVBL_URL` (the service's own public URL). Add `LEGISCAN_KEY` and `GEMINI_KEY` only if those features are used.

After deploying, open `https://<your-service>/docs` to check it. Then point the frontend's `DATABASE_API_URL` at this URL (see the [Frontend README](../Frontend/README.md#11-deploying-to-vercel)). Deploy the backend first, then the frontend.

---

## 13. Known limitations

Worth knowing as you work. These describe the code as it is today.

- **Several write endpoints have no authentication in the backend.** `POST`, `PUT`, and `DELETE` on `/policies` and `/summaries`, and the `approve` endpoints, do not check who is calling. The frontend only reaches them through admin-guarded routes, but anyone who knows the backend URL could call them directly. Treat adding authentication checks to these routes as important work before relying on them.
- **Some `/admin/...` passthrough endpoints build URLs that do not exist.** For example `approve_policy`, `update_policy`, `delete_policy`, and `add_policy` in `api/admin_routes.py` call paths such as `/policies/approve{id}` that are not defined in `policy_routes.py`. The frontend admin dashboard does not rely on these, but they will not work as written.
- **Importing the API also creates the Gemini client.** `Scripts/gemini.py` builds the client when the server starts. If the server fails at startup with a message like "Missing key inputs", set `GEMINI_KEY` in `.env` (a placeholder value is enough if you will not run summaries).
- **`.env_example` is incomplete.** It lacks `EVBL_URL`, `LEGISCAN_KEY`, and `GEMINI_KEY`. Add them by hand as described above.

---

## 14. Troubleshooting

| Symptom | What to do |
| --- | --- |
| `python: command not found` | Use `python3`. On Windows, reinstall Python with "Add to PATH" ticked. |
| `ModuleNotFoundError: No module named 'fastapi'` (or similar) | The venv is not active or packages are not installed. Activate it, then run `python -m pip install -r requirements.txt`. |
| `ModuleNotFoundError: No module named 'api'` or `'dao'` | You started the server (or tests) from the wrong folder. `cd Database` first. |
| Clerk errors or `401 Unauthorized` | `.env` is missing or has the wrong `CLERK_SECRET_KEY`. It must be the Development key matching the frontend's publishable key. Restart after editing. |
| `403 Forbidden` on `/admin/...` | The caller's `auth` level is below `2`. Raise it in Clerk (see the [root README](../README.md#7-admin-permissions)). |
| MongoDB timeout or authentication failed | Check `LAW_URI`: the right password (URL-encode special characters like `@` and `#`), and your IP allowed under Atlas **Network Access**. |
| `GET /policies` returns `[]` | The database is empty. This is normal for a new setup. See [How policy data gets into the site](../README.md#6-how-policy-data-gets-into-the-site). |
| `404 No policy_ids found in database` from `/policies/policy_ids` | The database has no policies. Collect or add some first. |
| `422 Unprocessable Entity` | Your request body has missing, wrong, or extra fields. Compare with the model in `schema/database_models.py`. |
| Startup error about "Missing key inputs" | See [Known limitations](#13-known-limitations): set `GEMINI_KEY` in `.env`. |
| Port 8000 already in use | Stop the other process, or use `--port 8001` and update `DATABASE_API_URL` and `EVBL_URL` to match. |
| LegiScan or Gemini script fails right away | Check `LEGISCAN_KEY` or `GEMINI_KEY` and `EVBL_URL` in `.env`, and that the API is running. |
| Tests fail with import errors | Run `python -m pytest` from `Database/` with the venv active. |
| Changes to `.env` are ignored | Stop and restart the server. It reads `.env` at startup. |
