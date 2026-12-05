# EVBL Frontend (Next.js website)

This folder is the **website** for the Electric Vehicle Battery Lifecycle (EVBL) Policy Index: the home page with its interactive map, policy search, bookmarks, updates, and the admin dashboard.

It is built with **Next.js 16** (App Router), **React 19**, **TypeScript**, and **Tailwind CSS 4**. Sign-in is handled by **Clerk**. All policy data comes from the backend API in [`../Database`](../Database/README.md). The frontend never connects to MongoDB itself.

> Looking for the big picture, accounts, and the full project workflow? Start with the [root README](../README.md).

---

## Table of contents

1. [What you need first](#1-what-you-need-first)
2. [First-time setup](#2-first-time-setup)
3. [Running the site](#3-running-the-site)
4. [Environment variables](#4-environment-variables)
5. [Project structure](#5-project-structure)
6. [Pages and API routes](#6-pages-and-api-routes)
7. [How the frontend talks to the backend](#7-how-the-frontend-talks-to-the-backend)
8. [Clerk authentication](#8-clerk-authentication)
9. [Development workflow](#9-development-workflow)
10. [Checks to run before you push](#10-checks-to-run-before-you-push)
11. [Deploying to Vercel](#11-deploying-to-vercel)
12. [Clerk domain DNS (production)](#12-clerk-domain-dns-production)
13. [Google sign-in (optional)](#13-google-sign-in-optional)
14. [Troubleshooting](#14-troubleshooting)

---

## 1. What you need first

- **Node.js 20.9.0 or newer** (this is enforced in `package.json`). It includes `npm`. Check with:
  ```bash
  node --version
  npm --version
  ```
- **The backend running locally** if you want the map and search to show data. See [`../Database/README.md`](../Database/README.md).
- **Clerk Development keys** (`pk_test_...` and `sk_test_...`) from the team's Clerk application.

---

## 2. First-time setup

All commands run from this `Frontend/` folder.

**Step 1. Open the folder.** From the repository root:

```bash
cd Frontend
```

**Step 2. Install the packages.** This downloads everything in `package.json` into a `node_modules/` folder. It takes a minute or two the first time.

```bash
npm install
```

**Step 3. Create `.env.local`.** Make a new file named `.env.local` in `Frontend/` (the same folder as `package.json`) and paste:

```dotenv
DATABASE_API_URL=http://127.0.0.1:8000
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_replace_me
CLERK_SECRET_KEY=sk_test_replace_me
```

Replace the two Clerk values using [Section 8](#8-clerk-authentication). There is currently no `.env.example` file to copy, so create `.env.local` by hand. Git ignores it, so your keys stay private.

**Step 4. Start the backend** in another terminal (see the [Database README](../Database/README.md)). Check <http://127.0.0.1:8000/docs> opens.

**Step 5. Start the website** (next section).

---

## 3. Running the site

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server at <http://localhost:3000> with live reload. Use this while coding. |
| `npm run build` | Makes an optimized production build. Run this to check the site compiles. |
| `npm run start` | Serves the production build made by `npm run build`. |
| `npm run lint` | Checks code with ESLint. |
| `npx tsc --noEmit` | Type-checks all TypeScript without producing files. |

**Windows PowerShell:** if you see an error about `npm.ps1` and execution policies, use `npm.cmd` (for example `npm.cmd run dev`).

To stop the server, press `Ctrl + C` in its terminal.

**Check it worked:** <http://localhost:3000> shows the home page. Edit `app/page.tsx`, save, and the browser updates on its own.

> Next.js reads `.env.local` only when it starts. **Restart `npm run dev` after any change to it.**

---

## 4. Environment variables

Set these in `Frontend/.env.local` for local work, and in Vercel for production.

| Variable | Required | Example | Purpose |
| --- | --- | --- | --- |
| `DATABASE_API_URL` | Strongly recommended | `http://127.0.0.1:8000` | Base URL of the backend API. If it is missing or not a valid `http(s)` URL, the site falls back to the **hosted** backend at `https://electric-vehicle-battery-lifecycle.onrender.com`, which can be confusing during local work. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | `pk_test_...` | Clerk publishable key. Safe to appear in browser code. |
| `CLERK_SECRET_KEY` | Yes | `sk_test_...` | Clerk secret key. **Server only.** Never put it in a `NEXT_PUBLIC_` variable or in client code. |

Rules of thumb:

- Local = Development keys (`pk_test_` / `sk_test_`). Deployed site = Production keys (`pk_live_` / `sk_live_`).
- The publishable and secret key must come from the **same** Clerk instance.
- Never commit `.env*` files. This project ignores them (except `.env.example`).

---

## 5. Project structure

```text
Frontend/
├── app/                    Pages and API routes (Next.js App Router)
│   ├── page.tsx            Home page (map, latest legislation, objectives, partners)
│   ├── layout.tsx          Wraps every page; includes ClerkProvider
│   ├── template.tsx        Per-navigation wrapper
│   ├── globals.css         Global styles and Tailwind
│   ├── search/             Policy search page
│   ├── bookmarks/          Signed-in user's bookmarked policies
│   ├── updates/            Updates feed
│   ├── admin/              Admin dashboard, policy editor, users panel
│   ├── about/ accessibility/ privacy/ terms/   Information pages
│   └── api/                Server routes that call the backend (see Section 6)
├── components/             Reusable UI: navbar, footer, map, policyCard, team, partners, ...
├── lib/                    Helpers: backend URL, auth headers, policy formatting, map data, bookmarks
├── public/                 Static files: logos, headshots, and map boundary files (legal-map/)
├── proxy.ts                Clerk middleware; hides /admin from non-staff
├── next.config.ts          Next.js configuration
├── eslint.config.mjs       Lint rules
├── tsconfig.json           TypeScript settings (the "@/" import alias points at this folder)
├── clerk.d.ts              TypeScript types for Clerk metadata
├── package.json            Dependencies and scripts
└── AGENTS.md               Notes written automatically by `next dev` for AI coding tools
```

Useful details:

- Import from the project root with the `@/` alias, for example `import { getDatabaseApiUrl } from "@/lib/databaseApi"`.
- Components are re-exported from `components/index.ts`.
- `public/legal-map/data/` has the raw boundary files and `public/legal-map/processed/` the simplified ones the map prefers. They only provide shapes. Policy counts come from the backend. To regenerate processed files, see the [root README](../README.md#9-optional-data-tools).
- `public/headshots/` and `public/partners/` hold team and partner images. Team and partner lists are wired up in `lib/teamHeadshots.ts` and `lib/partnerLogos.ts`.

---

## 6. Pages and API routes

### Pages

| URL | What it shows | Who can see it |
| --- | --- | --- |
| `/` | Interactive map, Latest Legislation, Objectives, Partners | Everyone |
| `/search` | Searchable policy records | Everyone |
| `/updates` | Policy updates | Everyone |
| `/bookmarks` | The signed-in user's saved policies | Signed-in users |
| `/about`, `/accessibility`, `/privacy`, `/terms` | Information pages | Everyone |
| `/admin` | Admin dashboard | Clerk `auth` level 1 or higher. Everyone else gets a plain 404. |

Entries on the Updates page are created by staff in the admin dashboard and saved in the **browser's local storage** (key `evbl-admin-updates`), not in the database. They are not shared across browsers yet.

### API routes (in `app/api/`)

These run on the Next.js server and forward to the backend. Browser code calls these, not the backend directly.

| Route | Purpose |
| --- | --- |
| `/api/policies/search` | Search policies |
| `/api/policies/map-summary` | Policy counts per state, county, and municipality for the map |
| `/api/latest-legistlation` | Latest legislation list (note the spelling in the folder name) |
| `/api/bookmarks`, `/api/bookmarks/[policyId]` | List, add, and remove a signed-in user's bookmarks |
| `/api/admin/policies`, `.../[policyId]`, `.../[policyId]/approve` | Admin: list, edit, and approve policies |
| `/api/admin/users`, `.../[userId]/permissions` | Admin: list users and change their permission level |
| `/api/admin/legiscan/generate-policies` | Admin: trigger LegiScan policy collection |

---

## 7. How the frontend talks to the backend

```text
Browser  ──►  /api/... route (Next.js server)  ──►  FastAPI backend  ──►  MongoDB
                │
                └── adds the user's Clerk token as "Authorization: Bearer ..."
```

- `lib/databaseApi.ts` decides the backend address from `DATABASE_API_URL`.
- `lib/backendProxy.ts` gets the signed-in user's Clerk token and attaches it, and passes the backend's response back.
- If the user is not signed in, protected routes answer `401`. Never rely on hiding a button as protection. Note that the backend does not yet check permissions on every write endpoint (see [Known limitations](../Database/README.md#13-known-limitations)), so the guarded `/api/admin/...` routes and `proxy.ts` are currently the main gate.

---

## 8. Clerk authentication

Clerk manages sign-up, sign-in, and user accounts. **Development and Production are two separate Clerk instances** with separate users and separate keys. Someone who signs up in one does not appear in the other.

### Local development (Development instance)

1. Sign in to the [Clerk Dashboard](https://dashboard.clerk.com/) and open the EVBL application.
2. In the instance selector, choose **Development**.
3. Open **API keys**. Copy the publishable key (`pk_test_...`) and secret key (`sk_test_...`).
4. Put them in `Frontend/.env.local` (see [Section 4](#4-environment-variables)).
5. Restart `npm run dev`, click **Sign in** on the site, and create an account.
6. Confirm the account under **Development → Users** in Clerk.

The secret key is private: server environments only, never in client code or screenshots. If one is exposed, rotate it in Clerk and update every place that uses it.

### Giving yourself admin access

New accounts have no admin access. In the Clerk Dashboard, open **Users → your user → Metadata → Public** and set:

```json
{ "auth": 2 }
```

Levels: `0` User, `1` Moderator, `2` Admin, `3` Developer. Levels `1` and up can open `/admin`. See the [root README](../README.md#7-admin-permissions) for details. Bookmarks are also stored in the user's public metadata (`bookmarks`), not in the database.

---

## 9. Development workflow

1. **Start both services** (backend, then `npm run dev`).
2. **Create a branch:** `git checkout -b my-change`.
3. **Edit and save.** The browser reloads automatically. Watch the terminal running `npm run dev` for errors.
4. **Find the right file:**
   - Page content or layout: `app/<route>/page.tsx`
   - Shared UI: `components/`
   - Data fetching or helpers: `lib/` and `app/api/`
5. **Run the checks** in the next section.
6. **Commit, push, and open a pull request.** Make sure no `.env*` file is included (`git status`).

Adding a new page: create `app/<name>/page.tsx` that exports a default React component. It becomes available at `/<name>`. Adding a link to the navbar is done in `lib/navItems.js`.

Adding a new image: put it in `public/` and refer to it as `/filename.png`.

Heads-up: this project uses a very recent Next.js version with changes from older versions (for example `proxy.ts` instead of `middleware.ts`, and `cacheComponents` enabled in `next.config.ts`). When a Next.js tutorial disagrees with the code you see, check the docs that ship with the installed version in `node_modules/next/dist/docs/` or at [nextjs.org/docs](https://nextjs.org/docs).

---

## 10. Checks to run before you push

```bash
npm run lint
npx tsc --noEmit
npm run build
```

All three should finish without errors. There is no automated frontend test command yet, so also open the pages you changed in the browser. Check both signed-out and signed-in (and admin, if relevant) views.

---

## 11. Deploying to Vercel

The live site is **https://evbl.select/**, using the Clerk **Production** instance.

1. Make sure the backend is deployed and note its URL.
2. In the [Clerk Dashboard](https://dashboard.clerk.com/), select the EVBL application and its **Production** instance. If none exists, create one from the instance selector and finish Clerk's domain setup. Production starts with its own empty user list.
3. In Production, open **API keys** and copy the live keys: `pk_live_...` and `sk_live_...`.
4. In the [Vercel Dashboard](https://vercel.com/dashboard), open the project that serves `evbl.select`. Confirm its **Root Directory** is `Frontend`.
5. Go to **Settings → Environment Variables** and set these for the **Production** environment:

   ```text
   DATABASE_API_URL = https://your-backend-host
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = pk_live_...
   CLERK_SECRET_KEY = sk_live_...
   ```

6. Save, then **redeploy** from the **Deployments** page. Changed variables only apply to new deployments.
7. Visit <https://evbl.select/>, sign up, and check **Production → Users** in Clerk. (Production sign-ups do not show under Development.)

Keep Development keys in your local `.env.local` and Production keys in Vercel. Do not put Production keys on your computer to make a deployment use Production.

---

## 12. Clerk domain DNS (production)

If Clerk asks you to verify the `evbl.select` domain, add these records at the domain's authoritative DNS provider. Use the relative host if the DNS form appends `evbl.select` automatically. Use the full hostname only if the form asks for one. Always copy the exact values Clerk shows in its dashboard if they differ.

| Type | Host | Value |
| --- | --- | --- |
| TXT | `_dmarc` | `v=DMARC1; p=none;` |
| CNAME | `accounts` | `accounts.clerk.services` |
| CNAME | `clerk` | `frontend-api.clerk.services` |
| CNAME | `clk._domainkey` | `dkim1.lt7d9p1u5k5x.clerk.services` |
| CNAME | `clk2._domainkey` | `dkim2.lt7d9p1u5k5x.clerk.services` |
| CNAME | `clkmail` | `mail.lt7d9p1u5k5x.clerk.services` |

- The `evbl.select` nameservers were last observed pointing to **Porkbun**, so add records in the DNS account that controls them. In Porkbun: **Account → Domain Management → Details → DNS Records → Add Record**.
- If the DNS provider is **Cloudflare**, set Clerk's CNAME records to **DNS only** (not proxied).
- **Do not replace an existing DMARC policy.** Clerk accepts existing ones. The `p=none` record is only for domains without one.
- After saving, return to Clerk's domain setup and run verification again. DNS changes can take time to spread.

---

## 13. Google sign-in (optional)

Google sign-in uses Google OAuth credentials. It does not need paid Google APIs. Clerk Development can use shared Google credentials. **Production needs your own.**

1. In Clerk, select the **Production** instance and open **SSO connections**. Choose **Add connection → For all users → Google** (or open the existing Google connection).
2. Turn on **Enable for sign-up and sign-in** and **Use custom credentials**. Copy the **Authorized Redirect URI** Clerk shows. Do not guess it.
3. Open the [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
4. Configure the consent screen (Google Auth Platform) with an app name and support email. Choose **External** if people outside your organization will sign in.
5. Go to **Clients** (or **APIs & Services → Credentials** in the older console) and create an OAuth client of type **Web application**.
6. Add `https://evbl.select` as an authorized JavaScript origin, and the exact Redirect URI from Clerk as an authorized redirect URI.
7. Create the client. Copy its **Client ID** and **Client Secret** into the matching fields in Clerk's Google connection and save.
8. Test sign-in on <https://evbl.select/>. While the Google app is in Testing, add test accounts under **Audience → Test users**. For public sign-in, publish the consent configuration and complete any verification Google requires.

The Client Secret belongs **only** in Clerk's dashboard. Never put it in frontend code, commit it, or send it in chat. See [Clerk's Google guide](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google) for current screenshots.

---

## 14. Troubleshooting

| Symptom | What to do |
| --- | --- |
| `npm: command not found` | Install Node.js 20.9.0+ and reopen your terminal. |
| `npm.ps1 cannot be loaded` (PowerShell) | Use `npm.cmd` instead of `npm`. |
| Error about the Node version | Run `node --version`. It must be 20.9.0 or higher. |
| Site loads but shows a Clerk error or keys error | Check both Clerk variables in `.env.local`, make sure they are a matching `pk_test_` / `sk_test_` pair, then restart `npm run dev`. |
| Clerk says Production keys only work on `evbl.select` | You used `pk_live_` / `sk_live_` locally. Switch to the Development keys. |
| "The policy search API could not be reached" | Start the backend, check <http://127.0.0.1:8000/docs>, check `DATABASE_API_URL`, and restart Next.js. |
| Local site shows data from the live site | `DATABASE_API_URL` is missing or invalid, so the hosted backend is used. Set it and restart. |
| Map or search is empty | The database may have no policies yet. See the [root README](../README.md#6-how-policy-data-gets-into-the-site). |
| `/admin` shows a 404 | Your Clerk `publicMetadata.auth` is `0` (or missing). See [Section 8](#giving-yourself-admin-access). |
| Changes to `.env.local` are ignored | Restart the dev server. |
| Weird build or cache problems | Stop the server, delete the `.next/` folder, and run `npm run dev` again. If packages seem broken, delete `node_modules/` and run `npm install`. |
| Port 3000 is busy | Stop the other program, or run `npm run dev -- -p 3001`. |
| Google says `Missing required parameter: client_id` | The Google connection in that Clerk instance has no Client ID/Secret. See [Section 13](#13-google-sign-in-optional). |
| User missing from Clerk's list | Check the right instance. Development and Production users are separate. |

---

## Learn more

- [Next.js documentation](https://nextjs.org/docs)
- [Clerk documentation](https://clerk.com/docs)
- [Tailwind CSS documentation](https://tailwindcss.com/docs)
- [Vercel deployment docs](https://vercel.com/docs)
