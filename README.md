# SEVAK Web

Civic issue-tracking web app for Nashik Municipal Corporation: citizens report problems with a
photo + GPS location, track them on a public map and feed, and escalated issues (50+ upvotes)
are surfaced for corporator follow-up.

## Code Relay 5.0 submission · Team Sevak

| | |
|---|---|
| Live demo | https://sevak-ai-six.vercel.app |
| Demo video (2:39) | https://www.loom.com/share/fa0cd641904b450da0234208fcff8887 |
| Pitch deck (PDF) | https://sevak-ai-six.vercel.app/pitch-deck.pdf |
| Agent Card (PDF) | https://sevak-ai-six.vercel.app/agent-card.pdf |
| Source code | https://github.com/Vivek0444/sevak-ai |

On the live demo, choose **Log in as user** to report and track issues, or
**Log in as corporator / officer** → **Preview the dashboard (read-only)** to see the officer dashboard.
Deck and Agent Card sources are in [`docs/`](docs/).

## Setup

```bash
npm install
cp .env.local.example .env.local   # fill in your Supabase project URL + anon key
npm run dev
```

Open http://localhost:3000

## Pages

- `/` — first screen: log in as a user or as a corporator / officer
- `/feed` — filterable issue feed (For You / Nearby / My Ward / Most Voted / Recent)
- `/report` — citizen issue submission (photo, GPS location, category)
- `/map` — ward map with issue markers and ward-wise details
- `/issue?id=…` — issue detail, timeline, comments
- `/escalated` — issues past the 50-vote threshold + ward-wise analytics
- `/sevaks`, `/sevaks/profile?id=…` — corporator directory and profiles
- `/login`, `/admin`, `/admin/issue?id=…` — officer sign-in, ward dashboard (`/admin?preview=1` is a read-only preview) and issue management

The site is a static export (`output: 'export'` in `next.config.js`): `npm run build:web` writes
plain HTML/JS to `out/`, and every page loads its data from Supabase in the browser. That is
what lets the same code run inside the Android app.

## Android app (APK)

The `android/` folder is a [Capacitor](https://capacitorjs.com) project that bundles `out/`.

One-time setup on a Mac: `brew install openjdk@21` and `brew install --cask android-commandlinetools`,
then install `platform-tools`, `platforms;android-36` and `build-tools;35.0.0` with `sdkmanager`
into `~/Library/Android/sdk` (path is in `android/local.properties`).

```bash
npm run build:apk     # builds the site, syncs it into android/, writes ~/Desktop/SEVAK.apk
```

The Supabase URL/key are baked in at build time from `.env.local`; rebuild after changing them.
Set `NEXT_PUBLIC_SITE_URL` to the public website so "Share" links from the app work.
The APK is debug-signed (fine for sideloading); a Play Store release needs a signing key.

## Database setup (new Supabase project)

Run `supabase/setup_all.sql` in the Supabase SQL editor. It contains migrations 001–009 plus
`supabase/seed.sql` (demo issues). Do not run it on a project that already has the tables —
for an existing project run only the migrations it is missing (e.g. `009_secure_admin.sql`).

## Admin login (/login → /admin)

Moderators sign in with a real Supabase account; admin rights are checked by the database.

1. Run `supabase/migrations/009_secure_admin.sql` in the SQL editor (once).
2. Supabase → Authentication → Users → **Add user** → email + password, tick *Auto confirm*.
3. SQL editor: `insert into admins (user_id) select id from auth.users where email = 'you@example.com';`
4. Sign in at `/login` with that email and password.

Remove an admin with `delete from admins where user_id = (select id from auth.users where email = '…');`.

## Deployment

Deploys as a standard Next.js 14 app (e.g. Vercel). Set these environment variables on the
hosting platform:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
NEXT_PUBLIC_SITE_URL=...   # optional, used for share links
```

Any static host works (Vercel, Netlify, GitHub Pages): publish the `out/` folder.

Apply any new SQL files under `supabase/migrations/` in the Supabase SQL editor before deploying
a release that depends on them.

See `PROMPT.md` for the original design spec / data model.
