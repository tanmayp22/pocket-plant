# Accounts and sync: Supabase setup

Signing in is optional. Without the two `VITE_SUPABASE_*` settings the app builds guest-only and hides the
account UI, so nothing breaks before this is done.

## 1. Create the project (done)
The project is **pocket-plant** (ref `ixycfttslfateglpvxjp`) in the **Mumbai (ap-south-1)** region,
in the "tanm" organization: https://supabase.com/dashboard/project/ixycfttslfateglpvxjp
- Project URL: `https://ixycfttslfateglpvxjp.supabase.co`
- Browser key: the **publishable** key (`sb_publishable_…`) from **Project Settings → API Keys**. It is meant
  for the browser; row-level security is what protects the data.

## 2. Create the table (done)
**SQL Editor → New query**, paste [`supabase/migrations/20261221000000_gardens.sql`](../supabase/migrations/20261221000000_gardens.sql),
**Run**. It creates `public.gardens` (one row per user), turns on row-level security so each user can only
read and write their own row, and adds `push_garden()`, which only saves a copy newer than the stored one.
It is safe to run again.

## 3. Sign-in redirects
**Authentication → URL Configuration**
(https://supabase.com/dashboard/project/ixycfttslfateglpvxjp/auth/url-configuration)
- Site URL: `https://pocket-plant.vercel.app`
- Redirect URLs:
  - `https://pocket-plant.vercel.app/**`
  - `https://pocket-plant-*-tanmayp22s-projects.vercel.app/**` (PR previews)
  - `http://localhost:5173/**` (local dev)

## 4. Email: link and 6-digit code
On an installed iPhone app, links in emails open in Safari, not in the app. So the email should carry a code
as well as the link. **Authentication → Emails → Templates → Magic Link**
(https://supabase.com/dashboard/project/ixycfttslfateglpvxjp/auth/templates), set the body to:

```html
<h2>Sign in to Pocket Garden</h2>
<p><a href="{{ .ConfirmationURL }}">Tap here to sign in</a></p>
<p>Or type this code in the app: <strong>{{ .Token }}</strong></p>
```

**Important:** Supabase's built-in email sender only delivers to your own team's addresses and is heavily
rate-limited. Before real players sign in, set up your own sender under **Authentication → Emails → SMTP
Settings** (for example Resend, Postmark or Amazon SES).

## 5. Google sign-in
1. Google Cloud Console → **APIs & Services → Credentials → Create credentials → OAuth client ID** →
   *Web application*. (Set up the OAuth consent screen first if asked: app name "Pocket Garden".)
2. **Authorized JavaScript origins:** `https://pocket-plant.vercel.app`
3. **Authorized redirect URIs:** `https://ixycfttslfateglpvxjp.supabase.co/auth/v1/callback`
4. Copy the client ID and secret into Supabase → **Authentication → Sign In / Providers → Google**, enable it.

## 6. Tell the app where Supabase is
- **Vercel (done):** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the publishable key) are set for
  Production, Preview and Development.
- **Local dev:** copy `.env.example` to `.env.local` and fill in the same two values.

## How sync behaves
- The garden is always saved on the device first, so play works offline and guests are unaffected.
- When signed in, changes are uploaded about a second after they happen; the app downloads the account copy
  when it opens, when it comes back into view and when the connection returns.
- The newer copy (by `GameState.saved`) wins. Simply opening the app never counts as a change, so an idle
  device can't overwrite newer progress from another one.
- First sign-in on a device merges the guest garden into the account (`mergeGardens` in `src/game/rules.ts`):
  plants are combined up to 6, shelves are combined, saved water is the larger of the two (not the sum).
- Signing out keeps the garden in the account and gives the device an empty guest garden.
- Until step 4 (server-checked streaks), the client still decides the game state, so a determined player
  could edit their own garden. Row-level security still stops anyone touching another player's garden.
