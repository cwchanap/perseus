# HPA-1342 — Single-PR implementation plan and MCP E2E acceptance

**Linear:** [HPA-1342](https://linear.app/cwchanap/issue/HPA-1342/web-ui-redesign-bookmarks-page)  
**Design:** [bookmarks redesign](../specs/2026-12-01-hpa-1342-bookmarks-redesign-design.md)  
**Baseline:** `main` at `c2b3a678b5ac14d00bcb7936b683f52821bda858`, after merged profile/shared
primitives (#190) and leaderboard (#191).

This is the implementation checklist for the same draft PR. All checkboxes
are pending; only the design and plan are committed. Do not split the
ticket into a design PR followed by an implementation PR.

## 1. Prepare and extend the existing route tests

- [ ] Read AGENTS.md, the design, both Linear mockups, the current route,
  PageHeader, EmptyState, PuzzleCard, layout.css, and the existing
  bookmarks route/store tests and Gallery E2E. Fetch the Linear attachment
  again if its signed link expired. Reconcile with main if it moved.
- [ ] In `apps/web/src/routes/bookmarks/page.svelte.test.ts`, retain all
  existing coverage; extend the existing signed-out and loaded-empty cases
  to assert the exact reference title/message, real link hrefs (/login
  and / respectively), and absent count. Preserve the signed-out assertion
  that bookmarks.load is not called.
- [ ] Extend the populated case with three families (count is families,
  not variants), header text, count hook, card membership, and existing
  removal button semantics. In one reactive case publish a pending
  removal, a failed mutation (membership remains), a successful removal
  (count decrements), and removal of the last family (chip/grid gone,
  empty CTA present). Use the existing mocked store's set method and
  assert rendered state, not another implementation of store logic.
- [ ] Extend current auth-loading, bookmark-loading and load-error
  assertions to prove count/empty/signed-out CTAs do not appear
  prematurely. Keep the retry and independent mutation alert checks.
  Preserve existing clear-badge and prerender coverage. Do not duplicate
  the store's network/identity tests or introduce new test infrastructure.
- [ ] Run the focused browser-mode tests and confirm expected failures
  are attributable to the new UI contract.

## 2. Implement the route presentation

- [ ] Edit only `apps/web/src/routes/bookmarks/+page.svelte` for production
  behavior. Import PageHeader, EmptyState and ICONS. Apply the centered
  72rem wrapper and shared responsive spacing used by leaderboard/profile.
  Replace the route's plain heading with PageHeader (kicker/title/subtitle
  per design) and conditional badge snippet with `.arcade-chip` and
  `bookmarks-count`. Use the reactive loaded/authenticated family count;
  keep it hidden in all non-populated states.
- [ ] Replace the plain empty/signed-out messages with EmptyState using
  ICONS.bookmark and its children snippet for the CTA link, styled
  `.arcade-btn`. Use resolve('/') and resolve('/login'); no click-handler
  navigation, new auth flow or custom panel.
- [ ] Restyle existing pending states using arcade-panel, and errors using
  arcade-alert / arcade-alert-error plus arcade-btn-ghost for the existing
  retry. Preserve branch order, role, message/fallback, hooks and mutation
  alert condition. Do not move network logic out of the stores.
- [ ] Change only the grid wrapper to the reference's 4/3/2 columns,
  18/12px gaps and equal minmax tracks. Keep the keyed family loop,
  bookmarked/pending/highestClearedDifficulty props and bookmarks.toggle
  intact. No PuzzleCard, global styles, shell or native changes.
- [ ] Run focused unit tests, type check and lint. No extra shared
  components unless the existing ones demonstrably cannot meet the
  ticket; prefer route-local markup.

## 3. Reuse existing browser E2E

- [ ] Extend the existing **Bookmarks** test in
  `apps/web/e2e/gallery.spec.ts`
  (gallery bookmark round-trip: bookmark, /bookmarks, reload rehydrate,
  a11y, unbookmark). Keep existing auth and in-memory GET/PUT/DELETE
  fixtures, UUID-shaped IDs, navigation, reload, and axe checks.
  Assert 1 SAVED after navigation and after reload; after unbookmark
  assert the count is absent, empty panel visible, and click Browse the
  arcade to verify the real Gallery destination. Do not add another
  round-trip spec.
- [ ] Make fixture requests deterministic in that existing case:
  use its existing mockFamilyThumbnail helper and mock the authenticated
  player stats endpoint used by clearedDifficulties.load with a valid
  empty stats page (check the current API contract); avoid incidental
  real-backend thumbnail/stat failures. Preserve unrelated diagnostics
  and the existing accessible-name checks. Do not weaken axe or skip
  test failures to make the redesign pass.
- [ ] Execute from repo root:
  `bun run --cwd apps/web test:unit -- src/routes/bookmarks/page.svelte.test.ts`;
  `bun run --cwd apps/web test:unit -- src/lib/stores/bookmarks.test.ts`;
  `bun run --cwd apps/web test:e2e -- gallery.spec.ts --grep 'gallery bookmark round-trip'`.
  Use the existing Playwright harness and AGENTS.md setup. The existing
  bookmark E2E is untagged (not automatically covered by the smoke lane),
  so the explicit targeted run is required. Run the normal repository
  Chromium smoke lane, applicable build/check/lint and unit tests/CI as
  usual. Do not create a second smoke suite or add redundant reloads.

## 4. MCP-driven acceptance on the implemented web app

One Chromium platform is sufficient. Use the actual local web preview
and existing E2E harness / fixture interception (not a standalone mockup
or component render). No separate native or human acceptance. The same
PR contains fixes for any acceptance failure.

- [ ] **Functional E2E:** via MCP browser, use an authenticated deterministic
  persona and valid UUID family/variant fixtures with real decodable
  thumbnails; navigate via the real ArcadeShell Bookmarks control.
  Verify three fixture families are displayed and count is 3 SAVED.
  Remove a bookmark, verify count 2 and the correct card disappears,
  reload and verify the updated membership/count from the same fixture
  backing collection. Remove the remaining two and confirm no grid/count
  and working Browse the arcade link. In a fresh anonymous context,
  open Bookmarks from the real navigation and verify Sign in links to
  /login (do not perform external Google login). The existing
  Gallery E2E owns the add-from-gallery integration; no real account
  mutation is required. Verify no unexpected page/console/network
  errors; mock the actual session, player progression/stats, gallery,
  bookmark and image responses as needed. Existing unit tests own the
  pending/error matrix and local/account clear badge behavior.
- [ ] **Visual parity:** compare the actual populated, empty and signed-out
  route screenshots at 1440×900 and 390×844 with the approved reference.
  Render the attached HTML with `?page=bookmarks&shot=1`,
  `?page=bookmarks&state=empty&shot=1`,
  and `?page=bookmarks&state=signedout&shot=1`; compare against the
  four-panel PNG (HTML supplies the complementary empty-mobile and
  signed-out-desktop views). Match reference content widths and fixture
  titles/order (Neon Koi Pond, Kyoto Alley, Prism Hall), use deterministic
  decodable thumbnail placeholders/test gradients, and wait for fonts
  and thumbnails to settle. Compare header/kicker/subtitle alignment,
  count placement, row size/gaps, panel radius, bookmark icon, state
  copy and CTA styling. Actual 1440px shell includes the 232px sidebar;
  match the reference available content width, compare page content not
  the illustrative shell, and preserve existing PuzzleCard internals
  including the bottom-right bookmark location. Do not treat fixture
  artwork or mockup-only variant counts as production art requirements.
- [ ] At 1440px assert four computed columns (add a fourth valid fixture
  temporarily to prove it occupies the same row); at 1024px assert
  three and at 390px assert two. At desktop/mobile verify no document
  horizontal overflow, unclipped title/count and all card difficulty/
  bookmark controls remain visible and actionable. A single intermediate
  breakpoint geometry assertion is sufficient; no extra screenshot
  matrix at tablet widths. Fix material page-level mismatches without
  redesigning the shared card.
- [ ] Record the six final page-state screenshots and concise comparison/
  disposition in PR comments or transient test artifacts (not git).
  Confirm both CTA routes, reactive count, existing tests, axe and
  normal CI pass. No implementation/test result is claimed until run.
  If backend scope changes, require full-stack MCP API-to-browser
  acceptance and reassess scope. Keep one PR and no new art/SFX.
