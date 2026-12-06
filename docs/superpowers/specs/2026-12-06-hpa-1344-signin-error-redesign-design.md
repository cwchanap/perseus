# HPA-1344 — Sign-in and error page redesign

**Status:** Proposed; planning only.  
**Linear:** [HPA-1344](https://linear.app/cwchanap/issue/HPA-1344/web-ui-redesign-sign-in-and-404-pages).  
**Baseline:** main at `aef0d18e53e68bb23ec577ee680a424ed0d8cc4a`; HPA-1340 through HPA-1343 are complete.  
**References:** Linear attachments `pages-mockup.html` (login, login/error, error; add `shot=1`) and `pages-signin-and-error.png` were inspected for this plan. Retrieve fresh attachments for verification.

## Objective and scope

Finish the web arcade redesign with the two remaining account/error surfaces. Match the mockup's centered neon hero cards, typography, and responsive spacing while keeping the existing shell, real authentication state, and navigation behavior. One draft PR contains these docs, implementation, and tests. No API/auth flow, native app, persistence, routing configuration, dependencies, new artwork/SFX, or unrelated error-handling work.

## Current seams and reuse

- `apps/web/src/routes/login/+page.svelte` owns OAuth URL construction, query-derived error copy and the existing Gallery link. Keep these in place.
- `apps/web/src/routes/+error.svelte` owns the actual status, safe-message mapping and same-origin/different-page/history guard. Keep these in place.
- `apps/web/src/routes/layout.css` already defines `.arcade-panel-hero` (explicitly intended for login/error), `.arcade-kicker`, `.arcade-page-title`, `.arcade-btn`, `.arcade-btn-ghost`, `.arcade-alert` / `.arcade-alert-error`, theme and font variables. Reuse rather than recreate. The shell's brand tile CSS is scoped to `ArcadeShell.svelte`, so a route-local decorative tile can reuse its four-square SVG path and token-based gradient without modifying the shell.
- Existing browser-mode unit coverage: `routes/login/page.svelte.test.ts`, `routes/error.svelte.test.ts`; existing profile E2E exercises anonymous redirect. Preserve accessible names, link/button semantics and tests.

## Presentation

Add two narrowly scoped shared classes in layout.css (e.g. `.arcade-centered-page` and `.arcade-centered-card`) for the actual two-route overlap. No new generic component, variant engine or theme. Use the shell's existing background instead of opaque route-level full-viewport grid backgrounds. The HTML reference uses a grid wrapper with min-height calc(100vh - 140px), padding 12px 16px 48px, and a centered flex card width min(100%, 27rem), gap 12px, padding 36px 30px 28px, text-align center. Use those as the starting values, accounting for available shell content height; let content grow and scroll rather than forcing a fixed height. At very narrow widths, reduce padding/clamp status text as needed to prevent overflow. The shell uses desktop sidebar at >=1440px, compact header below 1440px (80px, 66px on narrow screens), and bypasses chrome for puzzle/admin routes. Preserve those decisions; ensure errors reached under bypassed chrome remain usable and centered. Do not introduce a second shell or fake the screenshot's authenticated score/avatar.

### Sign-in

- Cyan-bordered `.arcade-panel-hero` with decorative 64px rounded-square grid logo (34px icon), kicker "Perseus arcade", 1.45rem display title "Player sign in", subtitle "Sign in to keep your progress and compete."
- Wrapping, non-interactive benefit pills: gold star Best times, cyan triangle Leaderboard, pink lightning Uploads. Use existing theme colors, mono font and small bordered pills; icons are decorative.
- Known error query values render the existing message inside a full-width, left-aligned `.arcade-alert.arcade-alert-error` with `role="alert"`. No alert for missing/unknown error. Keep the reactive query mapping and all five messages unchanged.
- Full-width cyan `.arcade-btn` link "Sign in with Google" keeps `getGoogleLoginUrl('/')`; back link "← Back to arcade" keeps `resolve('/')` and visible keyboard focus. No fake sign-in, new redirect state or account claims.

### Error / 404

- Same centered hero, pink border (rgba(255,46,166,.5)), large hot-colored actual HTTP code (reference 5.5rem, 0.08em tracking, line-height 1, pink glow); title "Sector not found" for 404, "System error" otherwise. Existing safe messages remain authoritative; never show raw exceptions.
- Cyan primary Return to arcade link and ghost Go back button in centered wrapping row; mobile wraps/stack without overflow. Preserve current guard: Go back appears only when safe previous same-origin different-page referrer/history exists; recheck at click and fall back to Gallery if it becomes unsafe. Mockup shows both buttons unconditionally; this is a deliberate behavior-preserving difference. If actual browser verification reveals the existing onMount assignment to plain `showGoBack` does not update markup reliably, make it Svelte 5 reactive with `$state(false)` only to preserve the intended guard, not broaden it.
- Keep existing document titles and one main/h1 per route. Use actual `font-family` or Tailwind v4 `font-(family-name:--font-display)` (and explicit mono equivalent), not ambiguous `font-(--font-display)`.

## Validation decisions

Use existing web test runner and deterministic route fixtures; no new production test route, OAuth credentials, external Google call, screenshot library or gameplay harness extension. Test the real missing route and recovery in a browser, not a synthetic HTML page masquerading as the app. Static SPA fallback may serve HTTP 200 for a direct missing URL; assert actual SvelteKit error surface and code, not an invented server status contract. Verify other status variants through the existing component harness; no fabricated server error route. For the two-action mockup, navigate by a genuine same-origin document navigation with prior history/referrer; also check direct-entry 404 without Go back. Visual parity compares the actual rendered card against both Linear references at compact desktop and mobile widths; additionally verify the existing 1440px desktop sidebar layout. Actual auth and safe navigation state take precedence over decorative mock data. See the implementation plan for executable gates.
