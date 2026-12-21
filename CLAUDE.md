# Pocket Garden

A calm, phone-first virtual garden. Potted plants sit on a rooftop terrace under a sky that follows the
viewer's real clock. The user keeps a daily care streak (water or check the soil) and each plant grows
from seed to its final stage. This repo is the React + TypeScript port of the original single-file app
in `reference/original.html`, matched screen for screen.

## Golden rules

1. **Don't regress the look or feel.** `reference/original.html` is the visual spec. Open it beside the
   dev server and compare at 390×844 (phone) and 1440×900 (desktop), at night (21:30) and day (13:30).
   Use **More → Sky time** to preview hours.
2. **Phone first.** Every screen must work at 360px wide with one thumb. Test small screens before large ones.
3. **Game rules live in `src/game/rules.ts` and nowhere else.** UI calls store actions; actions call rules.
   Every rule change gets a test in `src/game/rules.test.ts`.
4. **Keep saves compatible.** The storage key `pocketGarden.v1` and `migrate()` must keep loading every older
   save shape (v1 single plant, v2 multi-plant). Add migrations rather than breaking old data.
5. Run `npm run typecheck && npm test && npm run build` before calling anything done.

## Commands

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # vitest: care rules
npm run typecheck
npm run build      # outputs dist/
```

## Architecture

```
src/
  data/plants.ts        6 species: watering rhythm, dose, days to grow, guide text
  data/pots.ts          5 pot styles (taper / glaze / cylinder / bowl shapes)
  game/types.ts         GameState, PlantRecord, Mode
  game/rules.ts         ALL care rules (pure functions) + migrate()
  game/rules.test.ts
  store/store.ts        app state (useSyncExternalStore), actions, sheet routing
  store/storage.ts      StorageAdapter + localStorageAdapter (always used, works offline)
  store/supabaseAdapter.ts  the signed-in player's row in Supabase (loaded lazily)
  store/sync.ts         SyncEngine + decide(): newer copy by `saved` wins, first sign-in merges
  store/account.ts      optional sign-in (email link/code, Google), account state, starts/stops sync
  scene/buildScene.ts   builds the terrace SVG string (sky, city, wall, floor, pot, plant, can)
  scene/runtime.ts      per-frame animation of that SVG (wind, clouds, sun/moon, windows, beacons,
                        planes, birds, shooting stars, plant sway, pour animation)
  scene/sky.ts          sky keyframes, nightness, stars, skyline + window schedule, moon phase
  scene/plantArt.ts     procedural SVG for each species at any growth fraction / health
  scene/potArt.ts       pot SVGs, pot thumbnails, plant-in-pot thumbnails
  audio/sound.ts        Web Audio chime + water trickle (no files)
  components/           Scene, Hud + Footer + Toast (Chrome.tsx), SheetFrame, icons
  sheets/Sheets.tsx     every bottom sheet: Progress, Garden, More, Guide, Rename, Remove, Reset,
                        Picker, Plant step (pot + name), Repot, Revive, Harvest, Account
  styles.css            ported 1:1 from the original
supabase/migrations/    SQL for the `gardens` table, row-level security and push_garden()
docs/supabase-setup.md  dashboard steps for Supabase, Google sign-in and env vars
```

**Saving and sync:** store actions call `emit()` (a real change: stamps `saved`, stores locally, pushes when
signed in). Daily catch-up (`boot`, `minuteTick`) uses `emit('local')`, which never touches `saved`, so opening
the app can't look newer than another device. Accounts are off unless `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` are set.

**Why the scene is SVG strings, not JSX:** the terrace is ~2,000 elements rebuilt when game state changes and
animated every frame by `runtime.ts` through element ids (`sk0`, `sk1`, `stars`, `sun`, `moon`, `clouds`,
`wins`, `beacons`, `skyfx`, `birds`, `plant`, `soil`, `can`, `stream`, `splash`). This kept the port
pixel-identical and avoids React re-rendering at 60fps. If you move pieces to JSX, keep these ids and
keep per-frame updates out of React state.

### Scene coordinates
viewBox is 1600 wide by 1120 tall, starting at y=120 (`setVB` widens it sideways on wide screens so the
full sky always shows). Sky is y 120 to 600, the skyline sits on the parapet at y≈610, and the floor runs
from 782 down. The pot is centred at x=800 with the soil surface at y=804. Plants are drawn at their own
origin and placed with `translate(800 804) scale(1.85)`.

## Game rules (current behaviour, see rules.ts)

| Plant | Water every | Dose (drops) | Days to grow | Final stage |
|---|---|---|---|---|
| Tulsi | 1 day | 20 | 12 | Flowering |
| Money plant | 3 days | 30 | 15 | Lush vines |
| Marigold | 2 days | 25 | 10 | In bloom |
| Cactus | 7 days | 15 | 14 | Flowering |
| Sunflower | 1 day | 40 | 10 | Full bloom |
| Cherry tomato | 1 day | 35 | 16 | Fruiting |

- **Days** are local calendar days (`dayIndex`) plus a demo `offset`.
- **Free water:** each plant gets `dose` free drops per day; unused drops dry up at midnight. Extra comes
  from shared **saved water** (`reserve`, starts at 30).
- **Main button modes:** `pour` (soil dry or overdue), `check` (soil still moist; checking keeps the
  streak, "Pour anyway" overwaters), `done`, `broken`, `grown`, `none`.
- **Pour:** correct timing gives +8 health; watering moist soil gives −15. Either way it's today's visit.
- **Visit:** one per day. Streak +1 if yesterday was visited, else resets to 1. Growth +1 (or +0.5 if
  health ≤ 40). Every 7-day streak pays +20 saved water.
- **Overdue water:** −12 health per day past the rhythm (minimum 8).
- **Broken streak:** 2+ days without a visit. Revive costs 15 saved drops per missed day, or let it reset.
- **Stages:** Seed, Sprout, Seedling, Young plant, Mature, then the final stage (growth ≥ days). A fully
  grown plant moves to the shelf ("Move to shelf") for +30 saved water.
- **Garden:** up to 6 plants growing at once; switch by tapping in Garden, swiping the terrace, or the
  arrow keys.

## Living sky (keep this behaviour)

- Sky gradient follows the hour (keyframes in `sky.ts`). `nightness(h)` is 0 by day and 1 at night, with
  ramps at dawn (5 to 7) and dusk (17.8 to 19.8). It drives every night tint.
- The sun arcs from 6:00 to 18:30. The moon uses the **real moon phase** for the date (path clipped to the
  lit fraction) and rises about 50 minutes later each day.
- Stars turn slowly around a pole above the screen, twinkle, and an occasional shooting star crosses on
  dark nights.
- Windows turn on at dusk (17:24 to 20:12). Most go off between 20:48 and 00:12, about 10% stay on past
  midnight, about 4.5% all night, and about a quarter come on early (from 4:54) until 6:30 to 7:42. Around 6% flicker
  like TVs.
- Red beacons blink on the 7 tallest towers. Planes cross with nav lights at night and a contrail by day;
  birds flock by day. Clouds drift with gusty wind.
- Everything respects `prefers-reduced-motion`.

## Roadmap for Claude Code (do in order, one PR each)

1. **Installable PWA:** add `vite-plugin-pwa` with a manifest (name, icons 192/512, `display: standalone`,
   `theme_color #0b1433`) and offline caching of the app shell. Self-host the two Google Fonts
   (Fredoka 500/600, Nunito 500/700/800) so it works offline. Test "Add to Home Screen" on iOS and Android.
2. **Deploy to Vercel:** connect the GitHub repo; framework preset Vite, output `dist`. Add a preview
   deploy per PR.
3. **Accounts and sync with Supabase:**
   - Email magic link plus Google sign-in. Signing in is optional; guests keep using localStorage.
   - Write a `supabaseAdapter` implementing `StorageAdapter` and keep the newer copy by `saved`.
   - Merge the local garden into the account on first sign-in.
   - Enable row-level security so each user reads and writes only their own row.
4. **Server-checked streaks:** move `applyWatering`, `visit`, `revive` and `tick` into a Supabase Edge
   Function or RPC, so the clock and saved water can't be edited in the browser. Drop the demo controls
   from production builds (`import.meta.env.DEV` only).
5. **Reminders:** a daily push notification at the user's chosen time when any plant needs water (Web
   Push via the PWA service worker).
6. **Bring back the water shop** (only after step 4): Razorpay with UPI for India. Credit drops only from
   the payment webhook, never from the client. Restore the daily quiz as a free way to earn water.
7. **Polish:** haptics on pour (`navigator.vibrate`), more plants and pots, a share card of the garden
   shelf, and accessibility (screen-reader text for the scene and plant state).

## Conventions

- TypeScript strict; no `any` outside `migrate()`.
- New UI: reuse `SheetFrame` (header, scrolling body, fixed footer) and the CSS tokens in `styles.css`
  (`--ink`, `--mute`, `--sheet`, `--soft`, `--line`, `--leaf`, `--water`, `--bad`). The night palette
  switches via `body.night`.
- Touch targets ≥ 44px, inputs 16px (no iOS zoom), and safe-area insets on fixed bars.
- Names users type are rendered as React text (escaped). Never inject them into SVG strings.
