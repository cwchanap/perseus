# HPA-1342 — Single-PR implementation plan and MCP E2E acceptance

**Linear:** [HPA-1342](https://linear.app/cwchanap/issue/HPA-1342/web-ui-redesign-bookmarks-page)  
**Design:** [bookmarks redesign](../specs/2026-12-01-hpa-1342-bookmarks-redesign-design.md)  
**Baseline:** `main` at `c2b3a678b5ac14d00bcb7936b683f52821bda858`, after merged profile/shared
primitives (#190) and leaderboard (#191). Revised after [design review](https://github.com/cwchanap/perseus/pull/195#pullrequestreview-6137535120).

This is the implementation checklist written before implementation; results are
recorded in the same PR. Checkboxes are kept as the historical plan. Do not split
the ticket into a design PR followed by an implementation PR.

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
      not variants), header text, 3 SAVED count hook, card membership, and
      existing removal button semantics. In the same test publish one loaded
      empty snapshot (families and IDs empty) using the existing mocked store's
      set method; assert chip/grid disappear and the empty CTA links to /.
      Pending and failed mutation membership behavior belongs to the existing
      real store tests; do not repeat those phases with mocked state.
- [ ] Extend current auth-loading, bookmark-loading and load-error
      assertions to prove count/empty/signed-out CTAs do not appear
      prematurely. Keep the retry and independent mutation alert checks.
      Preserve existing clear-badge and prerender coverage. Do not duplicate
      the store's network/identity tests or introduce new test infrastructure.
- [ ] Run the focused browser-mode tests and confirm expected failures
      are attributable to the new UI contract.

## 2. Implement the route presentation

- [ ] Edit only `apps/web/src/routes/bookmarks/+page.svelte` for production
      behavior. Import PageHeader, EmptyState and ICONS. Copy the leaderboard
      wrapper string: `mx-auto grid w-full max-w-[72rem] gap-4 px-4 pt-1 pb-12 md:gap-[22px] md:px-7 md:pt-2 md:pb-16`.
      Replace the plain heading with PageHeader (kicker/title/subtitle per
      design). Define `const populated = $derived(authenticated && $bookmarks.status === 'loaded' && $bookmarks.families.length > 0)`.
      Gate the badge snippet's `.arcade-chip` / `bookmarks-count` on populated;
      show `$bookmarks.families.length` SAVED. Use the same populated predicate
      for the grid branch after the existing auth/loading/error branches,
      with loaded-empty as the final else. No second predicate or count state.
- [ ] Replace the plain empty/signed-out messages with EmptyState using
      ICONS.bookmark and its children snippet for the CTA link, styled
      `.arcade-btn`. Use resolve('/') and resolve('/login'); no click-handler
      navigation, new auth flow or custom panel.
- [ ] Restyle existing pending states using arcade-panel, and errors using
      arcade-alert / arcade-alert-error plus arcade-btn-ghost for the existing
      retry. Preserve branch order, role, message/fallback, hooks and mutation
      alert condition. Do not move network logic out of the stores.
- [ ] Copy Profile's existing grid class string verbatim:
      `grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-[18px] xl:grid-cols-4`.
      Preserve bookmarks-grid and the keyed family loop, bookmarked/pending/
      highestClearedDifficulty props and bookmarks.toggle. No custom
      breakpoints or shared grid abstraction; no changes to Profile,
      PuzzleCard, global styles, shell or native.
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
      player stats endpoint used by clearedDifficulties.load (GET
      /api/player/stats with optional query string, respond with
      `{ stats: [] }` and no nextCursor); avoid incidental
      real-backend thumbnail/stat failures. Preserve unrelated diagnostics
      and the existing accessible-name checks. Do not weaken axe or skip
      test failures to make the redesign pass.
- [ ] Execute from repo root:
      `bun run --cwd apps/web test:unit -- src/routes/bookmarks/page.svelte.test.ts`;
      `bun run --cwd apps/web test:unit -- src/lib/stores/bookmarks.test.ts`;
      `bun run --cwd apps/web test:e2e -- gallery.spec.ts --grep 'gallery bookmark round-trip'`.
      Use the existing Playwright harness and AGENTS.md setup. Execute the
      targeted Playwright round-trip via an MCP-accessible execution
      environment; that is the functional E2E acceptance evidence, not
      another manual browser mutation sequence. The bookmark E2E is untagged
      (not automatically covered by the smoke lane), so the explicit run
      is required. Run the normal repository Chromium smoke lane, applicable
      build/check/lint and unit tests/CI as usual. Do not create a second
      smoke suite or add redundant reloads.

## 4. MCP-driven acceptance on the implemented web app

One Chromium platform is sufficient. Use the actual local web preview
and existing E2E harness / fixture interception (not a standalone mockup
or component render). No separate native or human acceptance. The same
PR contains fixes for any acceptance failure.

The functional round-trip in §3 must pass via MCP execution. The separate
browser pass is only for navigation and visual parity; do not repeat
add/remove/reload behavior already covered by that test.

- [ ] Open Bookmarks through the actual ArcadeShell navigation: sidebar
      at 1440px, compact menu at 390px. For each visual state use controlled
      session and GET fixtures (authenticated populated, authenticated empty,
      anonymous signed-out), valid UUID family/variant IDs, progression/stats
      and decodable thumbnail fixtures as needed. Verify the route and
      expected state are visible with no unexpected page/console/network
      errors. No real account or external Google login; no repeated mutation
      sequence. Unit tests cover the CTA hrefs, count reactivity and error/
      loading states; the targeted E2E covers the actual Browse navigation.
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
- [ ] With the same three-family fixture, inspect
      getComputedStyle(grid).gridTemplateColumns at 1440/1024/390px to assert
      four/three/two tracks respectively. No fourth fixture is needed.
      At desktop/mobile verify no document
      horizontal overflow, unclipped title/count and all card difficulty/
      bookmark controls remain visible and actionable. A single intermediate
      breakpoint geometry assertion is sufficient; no extra screenshot
      matrix at tablet widths. Fix material page-level mismatches without
      redesigning the shared card.
- [ ] Record the six final page-state screenshots and concise comparison/
      disposition in PR comments or transient test artifacts (not git).
      Record the targeted MCP-executed Playwright result alongside the
      screenshots. Confirm the CTA hrefs/navigation, reactive count, existing
      tests, axe and normal CI pass through the checks above, not a second
      browser sequence. No implementation/test result is claimed until run.
      If backend scope changes, require full-stack MCP API-to-browser
      acceptance and reassess scope. Keep one PR and no new art/SFX.
