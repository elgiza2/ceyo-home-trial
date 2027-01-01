# Ceyo homepage trial (separate repo — not production)

A disposable trial forked from production `main` (merge of PR #134,
`9c61d29`) so the new homepage can be tried live **before** any real publish.
Nothing here is merged or deployed to production (`web.ceyo.si` / `ceyo.si`
are untouched by this change).

## What changed (homepage only)

- The bots list is now the **homepage page itself**: the app opens on it, a
  chat opens only when a bot row is tapped, and back returns to the homepage.
  The old side drawer/sidebar (and its scrim + swipe-to-open) is gone.
- **No edges around the bots**: rows are flat — no border, fill, radius or
  shadow, separated only by a hairline. The pinned primary row is not filled.
- **No integrations on the homepage**: the Integrations capsule and the
  desktop Plugins footer button were removed from the homepage. Integrations
  stay where they belong, in Settings → apps.
- The Earn capsule was also removed from the homepage bottom (referrals stay
  in Settings). The account row + subscription star were removed with the
  drawer footer in the mobile fix below.
- **Unchanged by design**: current prices (no pricing file touched), the `+`
  button menu (New Bot / New Group, exactly as production), the app theme
  colours, and every other screen (chat, profile, settings, plans).

## Trial-only scaffolding (remove before any real port)

- `src/styles/home-trial.css` — the scoped homepage overrides above.
- `?demo=1` on the trial URL opens the homepage signed-out with the built-in
  demo bots (Ceyo, Helper, Analyst, Trading Lead group), so the design can be
  judged without an account. Real data still needs sign-in on the real domain.
- `BrowserRouter` basename is set only when the host ends in `github.io`
  (GitHub Pages project path). It is `undefined` everywhere else.

## Checks run for this trial commit

- `tsc --noEmit` (raised heap): 0 errors.
- `publish-guard`: OK.
- Targeted vitest (p10/p13 + hub files): the two drawer-design assertions were
  updated to the homepage design; remaining failures in those files
  (lazyPages count, static-seo, country pages) also fail on unmodified
  production code — pre-existing, unrelated.

## Publishing (trial only)

Built with `npm run build -- --base=/ceyo-home-trial/` and published to the
`gh-pages` branch of this repo (GitHub Pages). Production publishing is a
separate, explicit decision after trying this.

## Fixes after the first trial build

- Bot rows are flat on mobile too: the raised dark/light selectors in
  `src/styles/home-trial.css` now outrank the app theme's 18px mobile row
  radius (specificity), so no rounded boxes remain around the bots.
- Bot avatars load under the trial subpath: `botLooks.ts` prefixes every
  character image with Vite's `BASE_URL`, so `/ceyo-home-trial/brand/...`
  resolves instead of 404ing at the domain root.

## Live trial published (1 Jan 2027)

- Separate repo: https://github.com/elgiza2/ceyo-home-trial (main = source at 77e509f1 + this doc commit; gh-pages = built output).
- Live preview: https://elgiza2.github.io/ceyo-home-trial/?demo=1&app=1 (GitHub Pages, built; entry assets/index-5aCWRHF_.js).
- Live Playwright check passed: 5 flat rows (border-radius 0, transparent, hairline only) in dark and light, bot avatars loaded under the subpath, no integrations capsule, no drawer/scrim, + menu exactly New Bot / New Group, zero mobile console errors.
- Static shell note: the build emits no root index.html; index.html/404.html on gh-pages are the production SSR document for "/" captured from the built worker (25,248 bytes) and regenerated after every rebuild. A hand-written shell without the router payload does not boot.
- Production (cosmic-momentum-compass / ceyo.si) untouched.


## Mobile fix (later 1 Jan 2027) — homepage is a full page on phones

- Owner re-check: on mobile the homepage still showed the drawer surface (the
  list capped at a left column, account pill at the bottom), because
  `preview-exact.css` (max-width:860px) pins `.hub-home` fixed *under* the chat
  and caps header/scroll/bottom at `min(78vw,330px)`, outranking the plain
  trial selectors. The trial CSS now uses raised dark/light selectors
  (`html:not(.light) .agent-hub.hub-homepage-root …`) inside the mobile media
  query, so on phones the root is block, `.hub-home` is a relative 100%-width
  page (100dvh, no transform), header/scroll are full width, and an opened
  chat is full-width with no drawer shift/scale/radius.
- The drawer is gone from the code, not just hidden: the aside became a
  `<section>`, the drawer-bottom account/star block was removed from the
  homepage, and the dead drawer state/drag/snap logic (`drawerOpen`,
  `snapDrawer`, `drawerDragProps`, scrim) was deleted from `AgentHubPage.tsx`.
- Scoped to the trial repo and to mobile CSS: production
  (`cosmic-momentum-compass` / ceyo.si) and the perf branch are untouched.
  Prices, the `+` menu (New Bot / New Group) and flat borderless bot rows are
  unchanged.

## Mobile fix live (1 Jan 2027, later)

- Source: main `96058594` (`trial(home): mobile homepage is a full page — no drawer surface, no drawer footer`).
- Published trial build: gh-pages `38ddf135`, entry `assets/index-BMrHN4WT.js`; shell doc regenerated from the v1 boot-shell doc with the two changed chunk hashes (`index-*`, `routes-*`) updated to this build.
- Live mobile check (Playwright, 390×844, touch) on https://elgiza2.github.io/ceyo-home-trial/?demo=1&app=1: homepage is a `<section>` 390/390 with `position:relative`, `transform:none`; header and scroll full width; 0 drawer-bottom elements, 0 scrims, 0 `aside.hub-home`; 5 flat rows (border-radius 0); `+` menu exactly New Bot / New Group and New Bot opens the create form full-width; tapping a bot opens its chat full-width; the chat header button returns to the homepage page (390 wide again); zero console/page errors. No desktop check was run for this fix (out of scope by owner instruction).
- Production (`cosmic-momentum-compass` / ceyo.si) and `fix/perf-lazy-brand-icons` (e4dd7ba) untouched.
