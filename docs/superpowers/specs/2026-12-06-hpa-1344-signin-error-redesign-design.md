# HPA-1344 — Sign-in and error page redesign

**Status:** Proposed; planning only. Revised after [design review round 1](https://github.com/cwchanap/perseus/pull/197#pullrequestreview-6213128727).  
**Linear:** [HPA-1344](https://linear.app/cwchanap/issue/HPA-1344/web-ui-redesign-sign-in-and-404-pages).  
**Baseline:** main at `aef0d18e53e68bb23ec577ee680a424ed0d8cc4a`; HPA-1340 through HPA-1343 are complete.  
**References:** Linear attachments `pages-mockup.html` (login, login/error, error; add `shot=1`) and `pages-signin-and-error.png` were inspected for this plan. Retrieve fresh attachments for verification.

## Objective and scope

Finish the web arcade redesign with the two remaining account/error surfaces. Match the mockup's centered neon hero cards, typography, and responsive spacing while keeping the existing shell, real authentication state, and navigation behavior. One draft PR contains these docs, implementation, and tests. No API/auth flow, native app, persistence, routing configuration, dependencies, new artwork/SFX, or unrelated error-handling work.

## Current seams and reuse

- `apps/web/src/routes/login/+page.svelte` owns OAuth URL construction, query-derived error copy and the existing Gallery link. Keep these in place.
- `apps/web/src/routes/+error.svelte` owns the actual status, safe-message mapping and same-origin/different-page/history guard. Keep these in place.
- `apps/web/src/routes/layout.css` already defines `.arcade-panel-hero` (explicitly intended for login/error), `.arcade-kicker`, `.arcade-page-title`, `.arcade-btn`, `.arcade-btn-ghost`, `.arcade-alert` / `.arcade-alert-error`, `.arcade-chip`, theme and font variables. Reuse rather than recreate. Move the shell's existing `.brand-mark` and `.brand-mark svg` base rules into `layout.css` as `.arcade-brand-mark` and `.arcade-brand-mark svg`, preserving the existing gradient, shadow, color and default 36px/20px sizes (the current gradient uses literal colors, not solely tokens). Add the shared class to both shell marks, retaining `brand-mark` for the existing scoped compact size overrides. Reuse `ICONS.grid` from `$lib/constants/icons` for both shell marks, the matching Gallery nav glyph and the login mark, rather than copying path literals. No new brand component or icon module; verify existing shell visual sizes.
- Existing browser-mode unit coverage: `routes/login/page.svelte.test.ts`, `routes/error.svelte.test.ts`; existing profile E2E exercises anonymous redirect. Preserve accessible names, link/button semantics and tests.

## Presentation

Add two narrowly scoped shared classes in layout.css (e.g. `.arcade-centered-page` and `.arcade-centered-card`) for the actual two-route overlap. No new generic component, variant engine or theme. Use the shell's existing background instead of opaque route-level full-viewport grid backgrounds. The HTML reference uses a grid wrapper with min-height calc(100vh - 140px), padding 12px 16px 48px, and a centered flex card width min(100%, 27rem), gap 12px, padding 36px 30px 28px, text-align center. Use that exact `min-height: calc(100vh - 140px)` for both routes in all shell states, not breakpoint-specific height subtraction; content may grow and scroll rather than forcing a fixed height. At very narrow widths, reduce padding/clamp status text as needed to prevent overflow. The shell uses desktop sidebar at >=1440px, compact header below 1440px (80px, 66px on narrow screens), and bypasses chrome for puzzle/admin routes. Preserve those decisions; ensure errors reached under bypassed chrome remain usable and centered. Do not introduce a second shell or fake the screenshot's authenticated score/avatar.

### Sign-in

- Cyan-bordered `.arcade-panel-hero` with the decorative shared `.arcade-brand-mark` grid logo, locally sized to 64px with 20px radius (34px icon), kicker "Perseus arcade", 1.45rem display title "Player sign in", subtitle "Sign in to keep your progress and compete."
- Wrapping, non-interactive benefit pills: gold star Best times, cyan triangle Leaderboard, pink lightning Uploads. Reuse `.arcade-chip` with local border, color, background and spacing utilities where the reference differs; wrap the row, not the individual short labels. No new pill class. Icons are decorative and use existing gold/accent/hot tokens.
- Known error query values render the existing message inside a full-width, left-aligned `.arcade-alert.arcade-alert-error` with `role="alert"`. No alert for missing/unknown error. Keep the reactive query mapping and all five messages unchanged.
- Full-width cyan `.arcade-btn` link "Sign in with Google" keeps `getGoogleLoginUrl('/')`; back link "← Back to arcade" keeps `resolve('/')` and visible keyboard focus. No fake sign-in, new redirect state or account claims.

### Error / 404

- Same centered hero, pink border `var(--hot-dim)`, large `var(--hot)` actual HTTP code (reference 5.5rem, 0.08em tracking, line-height 1, text shadow using `--hot` and `--hot-glow`); title "Sector not found" for 404, "System error" otherwise. Existing safe messages remain authoritative; never show raw exceptions.
- Cyan primary Return to arcade link and ghost Go back button in centered wrapping row; mobile wraps/stack without overflow. Preserve current guard: Go back appears only when safe previous same-origin different-page referrer/history exists; recheck at click and fall back to Gallery if it becomes unsafe. Mockup shows both buttons unconditionally; this is a deliberate behavior-preserving difference. Set `let showGoBack = $state(false)` explicitly during implementation. The current rune-free error component uses legacy reactivity; this one-line change makes the existing onMount update safe in runes mode without changing the guard.
- Keep existing document titles and one main/h1 per route. Use actual `font-family` or Tailwind v4 `font-(family-name:--font-display)` (and explicit mono equivalent), not ambiguous `font-(--font-display)`.

## Validation decisions

Use existing web test runner and deterministic route fixtures; no new production test route, OAuth credentials, external Google call, screenshot library or gameplay harness extension. Add only two new E2E cases: direct missing-route recovery and actual same-origin history recovery. Extend the existing anonymous profile redirect test to verify login content and the OAuth href (parse the URL; the helper encodes an absolute Gallery return URL). Existing API/route unit tests own OAuth URL construction, link wiring and query-state transitions; no extra browser OAuth interception or login-error scenario. MCP visual parity still renders the real login error state and checks the back link. Test the real missing route and recovery in a browser, not a synthetic HTML page masquerading as the app. Static SPA fallback may serve HTTP 200 for a direct missing URL; assert actual SvelteKit error surface and code, not an invented server status contract. Verify other status variants through the existing component harness; no fabricated server error route. For the two-action mockup, use native `location.assign('/nonexistent-hpa-1344')` from a loaded same-origin app page, with real prior history/referrer (no stubbing either); also check direct-entry 404 without Go back. Visual parity compares the actual rendered card against both Linear references at compact desktop and mobile widths; additionally verify the existing 1440px desktop sidebar layout. Actual auth and safe navigation state take precedence over decorative mock data. See the implementation plan for executable gates.
