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

## Restore old homepage design (1 Jan 2027, later)

- Owner rejected the `96058594` build: deleting the drawer logic from
  `AgentHubPage.tsx` broke the chat (composer stranded mid-screen) and the
  create view (blank). Owner asked to bring back the old homepage design
  from the old commits as it was, with only the bot borders removed.
- Restore: `AgentHubPage.tsx`, `home-trial.css`, and the p10/p13 test
  expectations are back to the first-trial state (`42090073` lineage:
  aside homepage, drawer logic intact, integrations capsule off the
  homepage, flat borderless rows, `+` menu New Bot/New Group, prices
  untouched). The rebuilt entry JS matches the first trial build hash
  family, confirming the same code is live again.
- One surgical mobile-only CSS addition in `home-trial.css`: raised
  dark/light selectors (`html:not(.light) .agent-hub.hub-homepage-root …`)
  inside `@media (max-width:860px)` restore full width for `.hub-home`,
  header, scroll and drawer-bottom (preview-exact.css capped them at
  `min(78vw,330px) !important` and shifted `.hub-home` -4%). Nothing on
  `.hub-content`, the chat composer, or any other screen was changed.
- Verified locally BEFORE publishing (Playwright, 390×844, touch, demo):
  homepage ASIDE 390 wide, 5 flat rows (radius 0, hairline only), 0
  integrations capsules; chat composer bottom at 832/844 (Ask box
  y=783 h=42); back button returns to homepage; `+` menu exactly
  New Bot/New Group; New Bot opens a visible create form (Name input,
  Shape, Color). Console: only absolute-path favicon/app-icon 404s at
  the local server root (pre-existing trial subpath caveat).
- `tsc --noEmit` 0 errors; publish-guard passed; p10/p13 tests 8 passed,
  1 pre-existing static-seo failure (also present in production).
- Separate trial repo only. Production (`cosmic-momentum-compass` /
  ceyo.si), desktop layout, and `fix/perf-lazy-brand-icons` (e4dd7ba)
  untouched.

## Mobile comfort pass (1 Jan 2027, later)

- Owner approved the starlight homepage design ("ممتاز") and asked for it
  to be made more comfortable on mobile. CSS-only, scoped to the trial
  homepage surface in `src/styles/home-trial.css` (`@media (max-width:860px)`):
  bot rows 54px -> 72px+ touch rows (flat, still no border/fill/radius),
  calmer hero spacing (list starts ~56px higher on screen), section
  headers 48px tap height, header avatar/+ 48px, bottom star/… 50px,
  Search 52px, safe-area-aware bottom spacing, press feedback via
  transform only, `prefers-reduced-motion` respected.
- Unchanged: chat and composer (bottom-anchored), prices, the `+` menu
  (New Bot / New Group), app theme, desktop (out of scope), production.
- Verified locally before publishing (Playwright, 390×844, touch, demo):
  4 rows at 75px, category headers 48px, header targets 48px, bottom
  targets 50/50/52px, 0 console/page errors; tapping a row opens its
  chat (composer bottom 825/844), back returns home, `+` menu exactly
  New Bot / New Group, New Bot opens the create form. `tsc` 0 errors;
  p10/p13 8 passed, 1 pre-existing static-seo failure (also in production).

## Soft-touch pass (1 Jan 2027, later)

- Owner asked to delete the bot row menu's "Move to" and "Mark Unread"
  items, tune the buttons and squares/cards, and make the mobile trial
  very soft: comfortable to touch and comfortable to interact with.
- `AgentHubPage.tsx`: both row-menu items removed, together with the
  now-dead Move-to submenu (`setCategory`, the category list branch and
  the unused icon imports). Pin / Rename / Hide / Delete stay. The
  separate "Mark as unread" inside the chat sheet is untouched because
  the chat itself stays exactly as it is.
- `src/styles/home-trial.css` (mobile media only, trial only): 48px+
  comfortable targets and gentle press feedback on the header, bottom
  star / "..." / Search buttons; the "..." button now has the same soft
  filled circle as its neighbours; the apps menu and the bot row menu
  became soft cards (26px radius, diffuse shadow, 52px rows); the create
  form's close button is 48px, the name field 56px/20px radius, shape
  tiles are soft 52px squares with a calm active state (no jump scale),
  colour swatches keep a 26px visible circle inside a 48px tap area,
  and the Create pill is 56px. Bot rows stay flat with no borders, fill
  or radius. Reduced-motion preferences disable the new transitions.
- Unchanged: chat and composer, current prices, the `+` menu
  (New Bot / New Group exactly), app theme, desktop (out of scope) and
  production (`cosmic-momentum-compass` / ceyo.si).
- Checks: `tsc --noEmit` 0 errors; p10/p13 8 passed with the same
  pre-existing static-seo failure also present in production; build
  succeeded and was published to this separate trial repo only.

## Chat soft-touch pass (1 Jan 2027, later)

- Owner approved the soft-touch homepage and asked for the same treatment
  on the mobile chat page, in this separate trial only: the header bar has
  no background, border, shadow or blur (only its buttons keep their own
  surfaces), messages scroll underneath the floating composer (transparent
  wrap, no fade gradient, scroll area runs to the bottom behind the box),
  every chat element is soft and clean (48px targets, diffuse shadows,
  soft cards/menus/sheets, calmer bubbles), and entrances use one clean
  fade/rise (messages) and scale-fade (menus) animation, disabled under
  `prefers-reduced-motion`.
- CSS-only in `src/styles/home-trial.css`, scoped to
  `.hub-homepage-root .hub-content .cx-chat` under `max-width: 860px`.
  Composer positioning is untouched (anchored at the very bottom), the
  chat-internal "Mark as unread" sheet item stays, and prices, the
  homepage `+` menu (New Bot / New Group), app theme, desktop (out of
  scope) and production are unchanged.
- Verified locally before publishing (Playwright, 390×844, touch, demo):
  header computed background transparent / border 0 / no shadow, title
  pill and header circle 48px with their own surfaces; composer buttons
  48px, textarea 16px, composer bottom at 832/844, wrap transparent at
  844; per-message "..." target 48px; attach (+) menu opens with
  Camera/Photos/Videos/Files; typing shows the send button; a bot row
  opens its chat and the header button returns to the homepage; homepage
  `+` menu is exactly New Bot / New Group. `tsc --noEmit` (heap raised)
  0 errors; p10/p13 + chat comfort tests 23 passed with the same
  pre-existing static-seo failure also present in production.

## Clean rebuild (1 Jan 2027, later) — thrown away and redone

- Owner rejected the soft-touch trial outright ("كله زباله") — homepage,
  chat and every screen. The trial design was discarded entirely and
  rebuilt from scratch in this separate repo only; production untouched.
- `src/styles/home-trial.css` rewritten as ONE clean layer (the old
  860-line stack of inflation passes deleted): compact 38–46px targets,
  42–44px menu rows, flat 62px bot rows, the primary bot is a slim row
  (42px avatar, no hero, no star badge), slim 46px search pill, and a
  compact bot-create form. No more 48–56px everything.
- Chat keeps the owner's standing rules, now quiet: header bar fully
  transparent (only its 40px buttons and 42px title pill have surfaces),
  messages scroll under the fixed bottom composer (transparent wrap, no
  fade bar), production bubble colours with no glow shadows and 18px
  corners, attach popover 206px with 42px rows, and one short .16s
  fade/rise (messages) + fade/scale (menus) animation, off under
  `prefers-reduced-motion`.
- Demo polish only (`?demo=1`): the demo group is renamed "Trading team"
  (it duplicated the "Trading Lead" bot row), and the demo chat seed is a
  short realistic conversation instead of two bubbles over a black void.
- Unchanged: prices, the `+` menu (New Bot / New Group exactly), back
  navigation, app theme, desktop (out of scope), production
  (`cosmic-momentum-compass` / ceyo.si).
- Verified locally BEFORE publishing (Playwright, 390×844, touch, demo):
  home 390/390 full page, primary row slim, 4 compact rows, no duplicate
  names; chat header button 40×40, title pill 42px, composer 370×55 at
  the very bottom, back returns home; `+` menu exactly New Bot/New Group;
  attach menu Camera/Photos/Videos/Files; typing shows send (not sent);
  0 console/page errors. `tsc --noEmit` 0 errors; p10/p13 + hub tests
  23 passed, 1 pre-existing static-seo failure also present in production.
- Published to this separate trial repo only (main source + gh-pages
  build, entry `assets/index-Kx8jzHYn.js`); shell index/404 regenerated
  from the live shell with the new `index-*`/`routes-*` hashes.

## Wabi home match (1 Jan 2027, later) — homepage restyled to the reference screenshot

- Owner sent a screenshot of the Wabi home page (dark list: simple header
  with wordmark, search icon and round avatar; large glossy orb avatars;
  white titles, grey previews/times, blue unread dots; bottom pill with a
  white round +) and said the design is very good, asking for the trial
  homepage adjusted to match it exactly.
- Mobile homepage in `src/styles/home-trial.css` + `AgentHubPage.tsx`
  (trial repo only): `ceyo` wordmark at the start of the header, search
  icon button and round orange account avatar at the end; the primary bot
  is now a normal first list row (name/preview/time, no filled pill);
  bot/group rows are flat 76px rows with 58px glossy orb shells (radial
  highlight + soft shadow, mascot inside), white 16.5px titles, grey
  13.5px two-line previews, grey times, hairline separators starting after
  the orb, and a blue unread dot at the inline-end edge for unread rows;
  category labels are hidden so the list reads as one continuous list.
- Bottom bar: the search trigger is a translucent blurred pill and the
  existing + button (same ref/handlers/menu: New Bot / New Group exactly)
  moved onto it as a white 56px round button overlapping the pill's end.
  Star (plans) and "..." (apps menu) keep their places. Prices, back
  navigation, chat and every other screen are unchanged; desktop is out
  of scope; production untouched.
- Verified locally BEFORE publishing (Playwright, 390x844, touch, demo):
  home 390/390; wordmark visible, search/avatar at the end edge (40px);
  primary + 4 rows at 76px with orb avatars (46px mascots in 58px shells,
  group members 34px in the 58px shell); category labels hidden; bottom
  white + (56px) opens the menu with exactly New Bot / New Group; chat
  opens from a row (composer bottom 834/844), attach menu
  Camera/Photos/Videos/Files, header button returns home; 0 console/page
  errors. `tsc --noEmit` 0 errors; p10/p13 8 passed, 1 pre-existing
  static-seo failure also present in production.
- Published to this separate trial repo only (entry
  assets/index-W5pEM0lN.js); shell index/404 regenerated from the live
  shell with the new index-*/routes-* hashes; production
  (`cosmic-momentum-compass` / ceyo.si) untouched.

## Chat-page comfort pass (2027-01-01, trial only)

- Hamza decided to keep the Wabi-matched homepage exactly as delivered
  and focus all coming work on the chat page. The homepage rules are
  byte-unchanged in this pass; production (`cosmic-momentum-compass` /
  ceyo.si) untouched.
- Chat-only changes in the mobile chat section of
  `src/styles/home-trial.css`: header/back/title-pill and composer
  controls are comfortable 44px targets; bubbles are softer (20px radius,
  10px/14px padding, 1.5 line-height); the composer is a 22px pill with a
  soft shadow; the composer wrap is explicitly absolute, transparent and
  pass-through (`pointer-events: none`, children auto) so texts pass
  under the fixed bottom input (scroll bottom 844/844, composer bottom
  834/844); attach rows are 44px; the clean entry animation is .18s
  (6px rise), still disabled under reduced motion. Header bar itself
  stays transparent with no background, border, shadow or blur except its
  own buttons. Prices, the + menu (New Bot / New Group), back navigation
  and attach items (Camera/Photos/Videos/Files) are unchanged.
- Verified locally BEFORE publishing (Playwright, 390x844, touch, demo,
  static gh-pages-style assembly served under /ceyo-home-trial/ (build with --base=/ceyo-home-trial/)): homepage metrics
  identical to the Wabi-match baseline (wordmark `ceyo`, white + 56px at
  x313 y769, rows 76px); chat header computed transparent, head circle
  and title pill 44px, scroll extends under the composer, composer radius
  22px bottom 834, bubbles radius 20px, attach exactly
  Camera/Photos/Videos/Files, typing shows the send button (not sent),
  back returns home, 0 console errors. `tsc --noEmit` 0 errors; targeted
  vitest (chatComfort + p10/p13) 14 passed, 1 pre-existing static-seo
  failure in p13Fixes also present in production.

## Homepage restore to the T155 version (2027-01-01, trial only)

- Owner rejected the Wabi-match homepage and asked explicitly for the
  homepage from the earlier delivery (live-chat-home.png, published
  state afe58485/45e258f8): centered Ceyo mascot with gold star and
  "Ceyo" under it, circular C avatar top-left, square rounded +
  button top-right, Unassigned section (Trading Lead / Helper /
  Analyst) and Trading section with the Trading Lead group row, flat
  small-mascot rows, and a star / "..." / Search bottom bar. The
  Wabi wordmark header, glossy orb rows and white round bottom + are
  removed.
- Restore method: `src/pages/agent/AgentHubPage.tsx` back to
  afe58485 (header + with New Bot / New Group menu, simple centered
  primary row, group name "Trading Lead"); `src/styles/home-trial.css`
  reassembled as HEAD structure + the afe bot-row no-edge rules + the
  afe Starlight/mobile-comfort/soft-touch homepage sections + the
  current chat section byte-identical to HEAD. `HubChat.tsx` untouched.
  The current delivered chat (transparent header except its 44px
  buttons, texts passing under the fixed bottom input, clean
  animation) is kept exactly as-is; prices, the + menu and back
  navigation unchanged. Production (`cosmic-momentum-compass` /
  ceyo.si) untouched.
- Verified locally BEFORE publishing (Playwright, 390x844, touch,
  demo, static gh-pages-style assembly served under
  /ceyo-home-trial/, build with --base=/ceyo-home-trial/): homepage
  visually matches the reference screenshot (centered mascot/star,
  C avatar left, square + right opening exactly New Bot / New Group,
  Unassigned/Trading flat rows, star/.../Search bottom, no wordmark,
  no orbs, no white bottom +); chat opens from a row, scroll extends
  under the composer (scroll bottom 844/844, composer bottom 834/844),
  bubbles radius 20px, attach exactly Camera/Photos/Videos/Files,
  typing shows the send button (not sent), back returns home,
  0 console/page errors. `tsc --noEmit` (raised heap) 0 errors;
  targeted vitest (chatComfort + p10/p13) 14 passed, 1 pre-existing
  static-seo failure in p13Fixes also present in production.

## Full mobile audit fixes (1 Jan 2027, trial only)

- Hamza asked to review the whole mobile app, fix the issues found in the
  separate trial, preserve the selected T155 homepage, make the chat's top-left
  menu icon a back arrow, and keep production untouched.
- Audit found and fixed: (1) chat header action row was hidden on dark mobile,
  making Earn/More/Find in Chat unreachable; trial-only CSS now shows the
  buttons while keeping the bar transparent. (2) demo sends cleared text and
  silently discarded it; sent text now appears as a local demo bubble. (3) demo
  voice call did nothing; it now gives a clear preview-unavailable toast.
  (4) demo account/star/Pro/Gift/computer navigation led to auth dead ends;
  trial demo now explains those destinations are unavailable without leaving the
  preview. (5) profile tab capsule hid Scheduled and Identity; tabs now wrap so
  all five are visible. (6) near-black New Bot swatch had no visible edge; it
  now has a subtle ring. (7) message more-menu opened below the last message,
  behind the composer; it now opens above it. (8) bubble reaction controls were
  too narrow and the menu translucent; reaction targets are 40x44px and the
  panel has a solid dark background. (9) composer textarea now meets 44px height.
  The chat top-left hamburger is now a 44px back arrow labelled Back, with its
  existing return-home action preserved.
- Safety for the demo preview: Delete is hidden from demo bot/chat menus; it
  remains available in the real signed-in app. The Home T155 layout, row data,
  + menu (New Bot / New Group), prices, attachments, and chat scroll/composer
  behavior remain unchanged.
- Live/mobile verification, 390x844 touch and 360x800: the back button is an
  arrow and returns to the T155 home; More is visible and opens View Profile /
  Find in Chat; Find opens; demo send adds a bubble; voice call and settings
  routes show a clear message and stay in the preview; all five profile tabs fit
  within 390px; Copy/Report message menu opens above the last bubble; reaction
  buttons measure 40x44; no horizontal overflow at 390 or 360; zero console
  errors. New Group supports selecting two members and advancing to its naming
  step. Trial homepage still shows Ceyo, Unassigned/Trading rows, and no
  wordmark. No destructive demo action was performed.
- Local checks: `tsc --noEmit` passed; targeted tests were 25 passed / 1 failed
  (pre-existing static-SEO expectation also fails against unmodified production);
  publish guard passed. The requested trial is published only to the separate
  `ceyo-home-trial` repository. The production `cosmic-momentum-compass` /
  `ceyo.si` remote is not changed. Separate production deployment still needs
  Hamza's explicit confirmation after reviewing the trial.
- Audit items not claimed fixed: chat swipe-to-open drawer was not exercised;
  duplicate Trading Lead bot/group rows are part of the chosen T155 demo data.

## Profile tabs organized + chat Earn star (1 Jan 2027, trial only)

- Owner asked to organize the bot profile page more, and to make the chat
  gift (Earn) button a clean star like the homepage star.
- Profile tabs (`home-trial.css`, trial mobile root): the five tabs are now a
  deliberate symmetric grid — Activity / Approvals / Browser tasks span 2 of 6
  columns on the first row, Scheduled / Identity span 3 on the second — all
  visible, equal-height (44px), edges aligned, no random wrap and no hidden
  horizontal scroll. `BotProfilePage` no longer scroll-centers the active tab
  when the bar does not scroll.
- Chat header Earn button (`HubChat.tsx`): the Gift icon is replaced by the
  homepage `SubscriptionStar` (clean blue star, centered 24px, no shadow or
  offset in `home-trial.css`). Same 44px circular button, same Earn label and
  referrals/demo-toast action; the back arrow, send, menus, T155 homepage and
  prices are unchanged.
- Checks: `tsc --noEmit` 0 errors; BotProfilePage + chatComfort tests
  13 passed. Live mobile verification after publish. Production
  (`cosmic-momentum-compass` / `ceyo.si`) untouched.

## Profile tabs correction: single scrollable row (1 Jan 2027, trial only)

- Owner correction after the 3+2 grid: the profile tab bar must be ONE
  horizontal row (Activity / Approvals / Browser tasks / Scheduled /
  Identity) that the user scrolls sideways; no second-row wrap and no grid.
  `home-trial.css` now forces a nowrap flex row with native horizontal
  scrolling inside the capsule, and `BotProfilePage` again scroll-centers
  the active tab. The chat star button, back arrow, send, menus and the
  T155 homepage are unchanged. Production untouched.
