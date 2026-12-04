This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Install Node.js 20.9.0 or newer before continuing. Next.js 16 requires this version.

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Clerk Authentication

Clerk manages sign-up, sign-in, and user accounts. Development and Production are separate Clerk instances with separate users and API keys. A user who signs up in one instance does not automatically appear in the other.

### Local Development

1. Sign in to the [Clerk Dashboard](https://dashboard.clerk.com/) and open the EVBL application.
2. Select the **Development** instance from the instance selector.
3. Open **API keys** and copy the Development publishable key (`pk_test_...`) and secret key (`sk_test_...`).
4. In the `Frontend` directory, create or update `.env.local` with:

	```dotenv
	NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=replace_with_your_development_publishable_key
	CLERK_SECRET_KEY=replace_with_your_development_secret_key
	```

5. Replace the example values with the keys from your Clerk Development instance. Do not commit environment files. This project ignores `.env*` files other than `.env.example`.
6. Run `npm run dev` from `Frontend` and sign up using the sign-in dialog. Find the account under **Development → Users** in the Clerk Dashboard.

`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is intended to be visible in browser code. `CLERK_SECRET_KEY` is private: use it only in server environments, never in client code or screenshots. If a secret key is exposed, rotate it in Clerk and update every environment where it is used.

### Production on Vercel

The live site is `https://evbl.select/` and should use the Clerk **Production** instance. The production instance observed for this site uses the `clerk.evbl.select` Clerk domain.

1. In the Clerk Dashboard, select the EVBL application and then its **Production** instance. If there is no Production instance, create one from the instance selector and complete Clerk's domain setup. Production starts with a separate user list; Development users are not copied automatically.
2. In the Production instance, open **API keys** and copy its matching live keys: publishable (`pk_live_...`) and secret (`sk_live_...`).
3. In the [Vercel Dashboard](https://vercel.com/dashboard), open the project serving `evbl.select` and go to **Settings → Environment Variables**.
4. Set these variables for the **Production** environment:

	```text
	NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = Production pk_live_... key
	CLERK_SECRET_KEY = matching Production sk_live_... key
	```

5. Save the variables and redeploy from Vercel's **Deployments** page. Vercel applies changed variables only to new deployments.
6. Visit `https://evbl.select/`, sign up, and check **Production → Users** in Clerk. A Production sign-up will not appear under Development → Users.

Keep Development keys in local `.env.local` and Production keys in Vercel. Do not replace local keys with Production keys just to make the deployed site use Production.

### Clerk Domain DNS

If Clerk asks you to verify the `evbl.select` domain, add the records shown in this table at the domain's authoritative DNS provider. When entering a host, use the relative value shown below if the DNS form appends `evbl.select`; use the full hostname only if the form asks for one.

| Type | Host | Value |
| --- | --- | --- |
| TXT | `_dmarc` | `v=DMARC1; p=none;` |
| CNAME | `accounts` | `accounts.clerk.services` |
| CNAME | `clerk` | `frontend-api.clerk.services` |
| CNAME | `clk._domainkey` | `dkim1.lt7d9p1u5k5x.clerk.services` |
| CNAME | `clk2._domainkey` | `dkim2.lt7d9p1u5k5x.clerk.services` |
| CNAME | `clkmail` | `mail.lt7d9p1u5k5x.clerk.services` |

The `evbl.select` nameservers were last observed pointing to Porkbun, so add records in the DNS account that currently controls those nameservers. In Porkbun, use **Account → Domain Management → Details → DNS Records → Add Record**. If the authoritative DNS provider is Cloudflare, set Clerk's CNAME records to **DNS only** (not proxied). Do not replace an existing DMARC policy; Clerk accepts existing DMARC policies. The `p=none` value above is for domains without one.

After saving, return to Clerk's domain setup and run verification again. DNS changes may take time to appear publicly.

### Google Sign-In (Optional)

Google sign-in is optional. It uses Google OAuth credentials; it does not require enabling paid Google APIs. Clerk Development can use shared Google credentials, but Production requires custom credentials from a Google OAuth client.

1. In Clerk, select the **Production** instance and open **SSO connections**. Choose **Add connection → For all users → Google** (or open the existing Google connection).
2. Enable **Enable for sign-up and sign-in** and **Use custom credentials**. Copy the **Authorized Redirect URI** Clerk displays. Do not guess this URI.
3. Open the [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
4. Configure the Google Auth Platform consent screen with an app name and support/contact email. Choose **External** if users outside your organization will sign in.
5. Go to **Clients** (or **APIs & Services → Credentials** in the older console), create an OAuth client, and choose **Web application**.
6. Add `https://evbl.select` as an authorized JavaScript origin. Add the exact Authorized Redirect URI copied from Clerk as an authorized redirect URI.
7. Create the client. Copy its Client ID and Client Secret into the matching fields in Clerk's Google connection, then save.
8. Test sign-in on `https://evbl.select/`. While Google's app is in Testing, add test accounts under Google Auth Platform **Audience → Test users**. For general public sign-in, publish the consent configuration and complete any Google verification it requires.

The Client Secret belongs in Clerk's dashboard only. Never put it in frontend code, commit it, or send it in chat. See [Clerk's Google connection guide](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google) for current screenshots and details. If Google displays **Missing required parameter: client_id**, the Google OAuth connection is not configured with a Client ID for the Clerk instance being used.

## Local Database API

The policy search and map routes call the FastAPI service in `../Database` at `http://127.0.0.1:8000` by default. Start that service from the `Database` directory before using database-backed policy search or the map. Set `DATABASE_API_URL` in `.env.local` when the API uses a different address; `.env.example` shows the local default.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
