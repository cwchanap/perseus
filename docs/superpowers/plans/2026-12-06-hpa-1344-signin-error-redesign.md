# HPA-1344 — Sign-in and error page implementation plan

**Status:** Planning only; revised after [design review round 1](https://github.com/cwchanap/perseus/pull/197#pullrequestreview-6213128727). No app/test changes or acceptance run yet.  
**Design:** [HPA-1344 design](../specs/2026-12-06-hpa-1344-signin-error-redesign-design.md).  
**Linear:** [HPA-1344](https://linear.app/cwchanap/issue/HPA-1344/web-ui-redesign-sign-in-and-404-pages).  
**Delivery:** Continue implementation in this same draft PR; do not open a second PR.

## 1. Establish baseline and add focused regressions

- [ ] Retrieve the ticket's HTML/PNG references (fresh signed URLs). Inspect login, login/error, error with `shot=1`; keep references local and out of git. Run `bun install --frozen-lockfile` and install Chromium using the web workspace script if needed.
- [ ] Run existing `bun run --cwd apps/web test:unit -- src/routes/login/page.svelte.test.ts src/routes/error.svelte.test.ts`. Preserve existing assertions. Extend login unit tests for subtitle, all three perks, back href, remaining known error messages, same component query changes (error -> normal), no alert for unknown/missing codes, OAuth URL remains unchanged.
- [ ] Extend error unit tests as necessary to assert actual code, correct link target, safe non-404 text and no raw error disclosure; retain tests for malformed/unsafe referrer, actual history.back and click-time Gallery fallback. Add direct/no-history and cross-origin cases if not already covered; keep current guard. Confirm existing showGoBack tests exercise post-mount rendering.

## 2. Shared centered presentation

- [ ] Add minimal shared wrapper/card CSS to `apps/web/src/routes/layout.css`, composing with existing hero/button/alert/kicker/page-title primitives. Use the reference `min-height: calc(100vh - 140px)` at every viewport, with no extra breakpoint height arithmetic; match the reference dimensions and gradient, allow narrow/short screen scrolling and avoid opaque screen-height backgrounds within the shell.
- [ ] Move the shell's `.brand-mark` base CSS and SVG sizing into `layout.css` as `.arcade-brand-mark` and `.arcade-brand-mark svg`, with values unchanged. Add the shared class to both marks in `ArcadeShell.svelte`, retain the existing `brand-mark` class and its scoped responsive overrides, and replace duplicated grid paths (including the identical Gallery nav path) with existing `ICONS.grid`. No new component or icon definition. Existing desktop/compact/mobile shell logo size and appearance must remain unchanged.
- [ ] Keep global styles narrowly named; don't change common hero/button geometry for other redesigned pages. No new generic Svelte wrapper. Use actual typography variables and verify computed Orbitron/Rajdhani/Share Tech Mono families.

## 3. Login

- [ ] Update only presentation in `apps/web/src/routes/login/+page.svelte`: shared brand mark with `ICONS.grid` (local 64px tile, 20px radius, 34px glyph), kicker, title/subtitle, wrapping `.arcade-chip` benefit pills (local utility overrides, no new pill class), accessible full-width inline error, cyan Google CTA and back link. Keep existing URL mapping and errorMessages intact.
- [ ] Verify focus indication and no overflow with longest error message and narrow viewport. Use semantic anchors, one h1 and role=alert; no external assets or dependencies.

## 4. Error

- [ ] Update presentation in `apps/web/src/routes/+error.svelte`: same centered card, `--hot-dim` border and real status with `--hot`/`--hot-glow` text shadow, existing heading/messages, primary link and conditional ghost button. Keep `getSafeErrorMessage`, `canSafelyGoBack`, and click-time guard/fallback. Declare `let showGoBack = $state(false)` unconditionally to preserve post-mount rendering in Svelte 5 runes mode; no navigation policy changes.
- [ ] Validate both chrome and bypass presentation, desktop and narrow action wrapping. No new route, backend error, or auth changes.

## 5. Browser E2E and final verification

- [ ] Add `apps/web/e2e/signin-error.spec.ts` with ordinary Playwright tests (follow `profile.spec.ts` rather than gameplay fixture). Only two new cases; intercept session as anonymous, stub relevant Gallery calls if required using the existing response shapes, and assert the real built app renders. Scope any expected missing-route diagnostic narrowly; fail on unexpected page errors.
  - Direct fresh-context `/nonexistent-hpa-1344` route: render actual 404 and heading, no unsafe Go back; click Return to arcade and assert Gallery. Do not require HTTP 404 from static preview's `200.html` fallback.
  - From a valid same-origin page, use native document navigation `location.assign('/nonexistent-hpa-1344')`. Assert real previous history and same-origin/different-page document referrer, that Go back appears, then click and verify the previous URL/content. Do not stub referrer, history or the production guard. Unit tests retain click-time fallback and non-404 status behavior.
- [ ] Extend the existing anonymous redirect test in `apps/web/e2e/profile.spec.ts` (no duplicate test or new smoke tag): after /profile redirects to /login, assert Player sign in, the three benefit pills and the Google CTA href. Parse the href using the browser origin; assert the configured E2E API origin (127.0.0.1:3999), pathname `/api/auth/google/start` and decoded `returnTo` equals `new URL('/', page.url()).href` (the helper turns relative routes into absolute web URLs). Check the Back to arcade href as well. No live or mocked OAuth document navigation; API unit tests already cover URL construction, route unit tests cover wiring and all error transitions. The MCP visual pass covers the real login error state.
- [ ] Run both new 404 tests before smoke promotion: `bun run --cwd apps/web test:e2e -- signin-error.spec.ts --repeat-each=10 --retries=0 --workers=1` (same desktop stability settings as the existing @smoke-filtered stability script, but runnable before tagging). Fix instability rather than waive it. Once both are stable, tag them `@smoke` and verify selection with `bun run --cwd apps/web test:e2e:smoke -- signin-error.spec.ts --list` (2 tests x 2 projects). Run the targeted smoke lane on desktop/mobile with `--retries=0`; confirm the existing profile redirect test with `bun run --cwd apps/web test:e2e -- profile.spec.ts`.
- [ ] Run `bun run --cwd apps/web test:unit -- src/routes/login/page.svelte.test.ts src/routes/error.svelte.test.ts src/lib/services/__tests__/api.test.ts src/lib/components/__tests__/ArcadeShell.svelte.test.ts`, `bun run --cwd apps/web check`, `bun run --cwd apps/web lint`, `bun run --cwd apps/web test:unit`, `bun run --cwd apps/web test:e2e:assert-production-bundle`. Run existing CI checks; use `bunx prettier --check` for both planning docs. E2E config owns ports 3999/4173; stop servers between runners, don't reuse an unrelated service.

## End-to-end acceptance (MCP agent executes after implementation)

- [ ] MCP browser/terminal automation executes the actual built application and both new 404 Playwright scenarios on one desktop host, Chromium desktop (1440x900) and mobile viewport (390x844), plus the existing extended-in-place anonymous profile redirect test on Chromium desktop. Verify direct missing-route recovery and same-origin history recovery, correct sign-in content and hrefs; existing unit tests cover OAuth URL construction, error/clear and non-404 states. No OAuth navigation/interception. MCP verifies both new cases pass the ten-repeat stability qualification before adding smoke tags. Record commands, actual pass/fail counts, browser, viewport and commit; do not claim evidence for unrun cases.
- [ ] MCP visual parity check: retrieve both Linear attachments, render HTML with `?page=login&shot=1`, `?page=login&state=error&shot=1`, `?page=error&shot=1` at matching compact desktop (e.g. 1280x900) and mobile (390x900 or exact reference viewport). Capture actual /login, /login?error=not_allowed and real 404 with safe back at equivalent sizes. Compare the actual centered card hierarchy, 27rem max width, cyan/pink borders and glow, shell background, font family/weight, logo, pill wrapping, alert, CTA width and action alignment against the mockup. Check direct 404 without Go back and a non-404 rendering in unit browser; capture 1440x900 shell-sidebar and a narrow/short viewport, confirm existing shell logo sizes (36/20px sidebar, 40/22px compact, 34/19px narrow), and verify no clipping, horizontal scroll, inaccessible CTA or focus regression. Actual auth chrome and safe-back visibility are documented intentional differences. Attach final evidence to PR/CI artifacts or MCP output, not git. No human acceptance gate.
- [ ] All existing and new relevant unit/E2E checks pass; no production auth/API/DB changes, new native changes or generated assets. No native acceptance required for this web-only ticket. If a backend change unexpectedly becomes necessary, stop expanding this UI scope and track separately with its own API-to-browser E2E acceptance.
- [ ] One PR linked to Linear, both docs updated with findings and actual verification, no screenshots or mockups committed. Mark ready only after criteria pass.

## Deferred

HPA-1029 has already merged its scoped artwork-state implementation in #181 but production latency evidence remains unresolved; HPA-825 covers residual production QA; HPA-1245 requires native toolchains and existing renderer/reactivity compatibility investigation (HPA-26). None is duplicated or closed here.
