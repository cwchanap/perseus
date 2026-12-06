# HPA-1344 — Sign-in and error page implementation plan

**Status:** Planning only; no app/test changes or acceptance run yet.  
**Design:** [HPA-1344 design](../specs/2026-12-06-hpa-1344-signin-error-redesign-design.md).  
**Linear:** [HPA-1344](https://linear.app/cwchanap/issue/HPA-1344/web-ui-redesign-sign-in-and-404-pages).  
**Delivery:** Continue implementation in this same draft PR; do not open a second PR.

## 1. Establish baseline and add focused regressions

- [ ] Retrieve the ticket's HTML/PNG references (fresh signed URLs). Inspect login, login/error, error with `shot=1`; keep references local and out of git. Run `bun install --frozen-lockfile` and install Chromium using the web workspace script if needed.
- [ ] Run existing `bun run --cwd apps/web test:unit -- src/routes/login/page.svelte.test.ts src/routes/error.svelte.test.ts`. Preserve existing assertions. Extend login unit tests for subtitle, all three perks, back href, remaining known error messages, same component query changes (error -> normal), no alert for unknown/missing codes, OAuth URL remains unchanged.
- [ ] Extend error unit tests as necessary to assert actual code, correct link target, safe non-404 text and no raw error disclosure; retain tests for malformed/unsafe referrer, actual history.back and click-time Gallery fallback. Add direct/no-history and cross-origin cases if not already covered; keep current guard. Confirm existing showGoBack tests exercise post-mount rendering.

## 2. Shared centered presentation

- [ ] Add minimal shared wrapper/card CSS to `apps/web/src/routes/layout.css`, composing with existing hero/button/alert/kicker/page-title primitives. Match the reference dimensions and gradient; allow narrow/short screen scrolling; avoid opaque screen-height backgrounds within the shell.
- [ ] Keep global styles narrowly named; don't change common hero/button geometry for other redesigned pages. No new generic Svelte wrapper. Use actual typography variables and verify computed Orbitron/Rajdhani/Share Tech Mono families.

## 3. Login

- [ ] Update only presentation in `apps/web/src/routes/login/+page.svelte`: 64px brand mark with existing grid glyph, kicker, title/subtitle, wrapping benefit chips, accessible full-width inline error, cyan Google CTA and back link. Keep existing URL mapping and errorMessages intact.
- [ ] Verify focus indication and no overflow with longest error message and narrow viewport. Use semantic anchors, one h1 and role=alert; no external assets or dependencies.

## 4. Error

- [ ] Update presentation in `apps/web/src/routes/+error.svelte`: same centered card, pink border/glowing real status, existing heading/messages, primary link and conditional ghost button. Keep `getSafeErrorMessage`, `canSafelyGoBack`, and click-time guard/fallback. If necessary make showGoBack a local Svelte 5 state to satisfy the current onMount contract; no navigation policy changes.
- [ ] Validate both chrome and bypass presentation, desktop and narrow action wrapping. No new route, backend error, or auth changes.

## 5. Browser E2E and final verification

- [ ] Add `apps/web/e2e/signin-error.spec.ts` with ordinary Playwright tests (follow `profile.spec.ts` rather than gameplay fixture). Tag focused coverage @smoke for existing automatic desktop/mobile lane. Intercept session as anonymous, stub only relevant Gallery calls if required using the existing response shapes, and assert the real app renders. Scope any expected missing-route diagnostic narrowly; fail on unexpected page errors. Use real navigation and observable URL/heading assertions.
  - Start from /profile as anonymous (preserve existing redirect regression); arrive at /login, see title, benefits, CTA and back link. Verify Google href path/query and intercept the single OAuth-start request when clicking (including configured API origin); fulfill locally and assert observed request and returnTo=/, never contact Google. Verify Back to arcade in an independent flow.
  - Visit /login?error=not_allowed and a second known error; verify alert text, Google CTA remains usable, then navigate to /login or unknown error and verify alert clears. Unit tests cover remaining codes.
  - Direct fresh-context /nonexistent-hpa-1344 route: render actual 404 and heading, no unsafe Go back; click Return to arcade and assert Gallery. Don't require HTTP 404 from static preview fallback; verify the client status and route.
  - Same-origin document navigation from a valid app page with actual prior history and referrer to an unknown path: assert Go back appears, click and verify return to previous URL. Do not overwrite referrer/history via page JS or test-only production flags. If preview navigation differs, use real browser document navigation (e.g. location.assign) from the valid page and assert referrer/history preconditions. Unit tests preserve click-time fallback and non-404 status behavior.
- [ ] Run `bun run --cwd apps/web test:unit -- src/routes/login/page.svelte.test.ts src/routes/error.svelte.test.ts`, `bun run --cwd apps/web check`, `bun run --cwd apps/web lint`, `bun run --cwd apps/web test:unit`, `bun run --cwd apps/web test:e2e:assert-production-bundle`, `bun run --cwd apps/web test:e2e -- signin-error.spec.ts profile.spec.ts`, and `bun run --cwd apps/web test:e2e:smoke -- signin-error.spec.ts`. Run existing CI checks; use `bunx prettier --check` for both planning docs. E2E config owns ports 3999/4173; stop servers between runners, don't reuse an unrelated service.

## End-to-end acceptance (MCP agent executes after implementation)

- [ ] MCP browser/terminal automation executes the actual built application and the new Playwright scenarios on one desktop host, Chromium desktop (1440x900) and mobile viewport (390x844). Validate working sign-in link/target (intercept, no live OAuth), error/clear state, anonymous profile redirect, direct missing-route recovery and same-origin history recovery. Record commands, actual pass/fail counts, browser, viewport and commit; do not claim evidence for unrun cases.
- [ ] MCP visual parity check: retrieve both Linear attachments, render HTML with `?page=login&shot=1`, `?page=login&state=error&shot=1`, `?page=error&shot=1` at matching compact desktop (e.g. 1280x900) and mobile (390x900 or exact reference viewport). Capture actual /login, /login?error=not_allowed and real 404 with safe back at equivalent sizes. Compare the actual centered card hierarchy, 27rem max width, cyan/pink borders and glow, shell background, font family/weight, logo, pill wrapping, alert, CTA width and action alignment against the mockup. Check direct 404 without Go back and a non-404 rendering in unit browser; capture 1440x900 shell-sidebar and a narrow/short viewport to confirm no clipping, horizontal scroll, inaccessible CTA or focus regression. Actual auth chrome and safe-back visibility are documented intentional differences. Attach final evidence to PR/CI artifacts or MCP output, not git. No human acceptance gate.
- [ ] All existing and new relevant unit/E2E checks pass; no production auth/API/DB changes, new native changes or generated assets. No native acceptance required for this web-only ticket. If a backend change unexpectedly becomes necessary, stop expanding this UI scope and track separately with its own API-to-browser E2E acceptance.
- [ ] One PR linked to Linear, both docs updated with findings and actual verification, no screenshots or mockups committed. Mark ready only after criteria pass.

## Deferred

HPA-1029 has already merged its scoped artwork-state implementation in #181 but production latency evidence remains unresolved; HPA-825 covers residual production QA; HPA-1245 requires native toolchains and existing renderer/reactivity compatibility investigation (HPA-26). None is duplicated or closed here.
