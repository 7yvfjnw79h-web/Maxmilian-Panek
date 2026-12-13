# PetPocket

**Everything your pet needs, organized in one place.** An all-in-one pet care organizer: pet profiles, reminders with a calendar, private documents, family sharing, pet-sitter pages and a freemium subscription.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | React 19 + Vite, Tailwind CSS v4, React Router, lucide icons, self-hosted fonts (Fraunces + Figtree) |
| Backend | Node.js + Express (REST API under `/api`) |
| Database | PostgreSQL (plain SQL migrations in `server/src/db/migrations`) |
| Auth | Email + password (bcrypt), server-side sessions in HTTP-only, SameSite cookies |
| Files | Private disk storage outside the web root, served only through permission-checked routes |
| Billing | Stripe (when configured) or a clearly labelled demo mode |

> **Why not Supabase?** The brief suggested Supabase, but no Supabase project or keys were available to build and test against. This stack runs anywhere Node and Postgres run, keeps every secret on the server and was tested end to end. All access rules live in one place (`server/src/lib/access.js` and the routes). Moving to Supabase later would mean porting those rules to Row Level Security policies.

## Quick start

Requirements: Node 20+, PostgreSQL 14+.

```bash
# 1. Database
createuser -P petpocket            # password: petpocket (or change DATABASE_URL)
createdb -O petpocket petpocket

# 2. Install + configure
npm run install:all
cp server/.env.example server/.env  # edit as needed

# 3. Run (API on :4000, app on :5173, migrations run automatically)
npm run dev
```

Open http://localhost:5173.

Optional demo data (only runs with `DEMO_MODE=true`, which also shows a "Demo environment" banner):
```bash
DEMO_MODE=true npm run seed   # demo@petpocket.app / family@petpocket.app, password "petpocket-demo"
```

### Deploy to Render (one step)

The repo includes a `render.yaml` Blueprint that creates the web service, a PostgreSQL database and a 1 GB disk for uploads.

1. In Render: **New → Blueprint**, pick this repository.
2. Fill in the values it asks for: `APP_URL` (your public address, no trailing slash), the SMTP settings, and the Stripe keys if you have them (leave those empty to keep upgrades "coming soon").
3. Apply. Tables are created on first start. If you change your address or add a custom domain later, update `APP_URL` to match.

The web service uses a paid instance, because disks can't attach to free instances. Check the database plan in `render.yaml` against Render's current plans before applying.

### Production (any host)

```bash
npm run build                     # builds client/dist
NODE_ENV=production APP_URL=https://your.domain DATABASE_URL=... npm start
```
The server serves the built app and the API from one origin. Put it behind HTTPS (cookies are `Secure` in production). Keep `STORAGE_DIR` on a persistent volume and back it up together with the database.

## Configuration (`server/.env`)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `APP_URL` | Public URL, used in emails and sitter links. Also the only allowed origin for state-changing requests |
| `STORAGE_DIR` | Where uploads are stored (default `server/storage`) |
| `SMTP_*`, `MAIL_FROM` | Email delivery. Without SMTP, emails go to an in-memory **dev outbox** at `/dev/outbox` (dev only) |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | Real billing. All three are required, otherwise **demo mode** is used |
| `DEMO_MODE` | Shows the demo banner and allows the seed script |
| `ALLOW_DEMO_BILLING` | Allows free "demo" upgrades. Defaults to on in development and **off in production**, where upgrades show "coming soon" until Stripe is configured |

### Enabling Stripe
1. Create a product with a €2.99/month recurring price, then copy the price id into `STRIPE_PRICE_ID`.
2. Add a webhook endpoint `https://your.domain/api/billing/webhook` for `customer.subscription.created|updated|deleted`, `invoice.paid` and `invoice.payment_failed`. Its signing secret goes in `STRIPE_WEBHOOK_SECRET`.
3. Enable the Customer Portal in Stripe (used for payment methods and invoices).

Plan changes are applied **only** from verified webhooks, never from the browser. In demo mode (development only, unless `ALLOW_DEMO_BILLING=true`), upgrades are free, labelled "Demo" everywhere and recorded as €0.00 in billing history. In production without Stripe, upgrades are disabled and the app shows "Plus coming soon".

## Features

- **Landing page:** hero, product preview, benefits, how it works, pricing, FAQ, and About/Contact/Privacy/Terms pages. The Privacy and Terms pages are templates; have them reviewed before launch.
- **Auth:** sign up, log in and out, password reset by emailed one-hour single-use token (resetting signs out every session), persistent sessions, protected routes, rate-limited auth endpoints.
- **Onboarding:** welcome → species → name → optional photo → optional birthday or approximate age → add another pet? → dashboard. Steps can be skipped.
- **Dashboard:** time-based greeting and date, pet cards (photo, type, age, due-soon dot), upcoming and overdue reminders, quick actions, activity feed, pending-invitation banner, empty states.
- **Pet profiles:** basic info, care info (diet, allergies, instructions) and contacts (emergency and vet), plus edit, delete and photo upload.
- **Reminders:** create, edit, delete, complete or undo; six categories; repeat daily, weekly, monthly or yearly (completing one schedules the next); in-app or email notification; upcoming, past and completed views; filter by pet and category; search; month calendar.
- **Documents (Plus):** upload PDF, JPG, PNG or WebP (max 10 MB, type checked from file content); assign to a pet; category; expiry date with warnings; preview, download, edit, delete; search and filters.
- **Family sharing (Plus to invite):** invite by email for selected pets as **viewer** or **editor**; accept, decline or cancel invitations; change permission; revoke access; recipients can leave. Documents are never shared.
- **Pet-sitter pages (Plus):** read-only care summary on a random 256-bit link (only its hash is stored); expiry up to 90 days; revocable; view count; no documents or account data; `noindex`.
- **Plans:** Free (1 pet, 5 active reminders) and Plus (€2.99/month). Limits are enforced on the server. Includes a billing page with status, cancel and resume, and billing history.
- **Settings:** time zone for reminder emails (auto-detected), name and email (email change needs your password), password change (signs out other devices), notification preferences, activity-privacy toggle, JSON data export, account deletion (password-confirmed; removes files and cancels any subscription).

## Security model

- Every API route except auth, config and public sitter pages requires a session. Each pet-scoped query checks ownership or `shared_access`. Pets you can't see return **404**, so their existence isn't leaked. Pets you can see but not edit return **403**.
- Files are stored under random names outside the web root and streamed only after a permission check, with `nosniff` and, for images, a sandboxed CSP.
- CSRF: `SameSite=Lax` cookies plus an `Origin` check on all non-GET requests.
- Helmet security headers, bcrypt (cost 12), hashed session, reset and sitter tokens, zod validation on every input, rate limiting on auth and public endpoints.
- No secrets in the frontend. Stripe and SMTP keys live only in `server/.env`.

## Tests

```bash
createdb -O petpocket petpocket_test
npm test
```
The API suite (`server/test/api.test.js`, 16 tests) uses separate accounts to verify isolation: other users can't read, change or delete pets, reminders, documents, photos, invitations or sitter links. It also covers viewer vs editor rights, revocation, plan limits, file-type spoofing and size limits, CSRF, reset-token reuse, one-time email reminders, export and account deletion.

## Project structure

```
server/
  src/
    app.js              Express app (security middleware, routes, errors)
    config.js           Env config + limits
    db/                 pool, migration runner, SQL migrations
    lib/                auth, access control, storage, mailer, scheduler, validation
    routes/             auth, pets, reminders, documents, sharing, sitter, billing, dashboard
  scripts/seed-demo.js  Demo data (DEMO_MODE only)
  test/                 API integration tests
client/
  src/
    components/ui/      Design system: Button, form fields, Modal/ConfirmDialog, feedback, PetAvatar
    components/         Layouts, nav, reminder form/row, pricing, upgrade notice
    context/            Auth, Plan, Toast providers
    lib/                API client, data hook, formatting
    pages/public/       Landing, auth, legal, pricing, sitter page
    pages/app/          Onboarding, dashboard, pets, reminders, documents, sharing, billing, settings
```

## Known limitations / next steps
- Email reminders are sent by an in-process scheduler about an hour before the due time. With several server instances it's still safe (reminders are claimed atomically), but a dedicated job runner is better at scale.
- No email verification on sign-up yet. Invitations are matched to the recipient's account email.
- Times in the app use the browser's time zone. Reminder emails use the time zone saved on the account (detected at sign-up or login, changeable in Settings); accounts without one fall back to UTC.
