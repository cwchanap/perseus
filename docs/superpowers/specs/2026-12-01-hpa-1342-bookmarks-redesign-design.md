# HPA-1342 — Bookmarks page redesign

**Linear:** [HPA-1342](https://linear.app/cwchanap/issue/HPA-1342/web-ui-redesign-bookmarks-page)  
**Implementation plan:** [single-PR plan](../plans/2026-12-01-hpa-1342-bookmarks-redesign.md)  
**Baseline:** `main` at `c2b3a678b5ac14d00bcb7936b683f52821bda858` (HPA-1340 / #190 and HPA-1341 / #191 merged).  
**Status:** design only; no implementation or acceptance claimed.

## Goal and scope

Make the existing web `/bookmarks` route match the approved Galaxy Arcade page
mockups while preserving all current bookmark behavior. HPA-1340 already
delivered the reusable page primitives. HPA-1342 is a small, independent,
medium-priority task; HPA-1343 and HPA-1344 remain separate tickets.

Both attachments on the Linear issue were inspected: the interactive
`pages-mockup.html?page=bookmarks` (also `&state=empty` and
`&state=signedout`) and the four-panel `pages-bookmarks.png`. The HTML is
the reference for exact copy, spacing and responsive layout. The PNG is a
visual cross-check. Do not add the mockup files or expiring attachment URLs
to the repository.

## Existing behavior and ownership

- `apps/web/src/routes/bookmarks/+page.svelte` owns presentation and observes
  `playerAuth`, `bookmarks`, `clearedDifficulties` and `statsRevision`.
  Its authenticated effect calls both stores' load methods. Keep the
  effect and highest-cleared-difficulty derivation unchanged.
- `apps/web/src/lib/stores/bookmarks.ts` owns identity resets, fetch
  deduplication, server ordering, pending mutations, errors and membership.
  Successful mutations update families and IDs together; failed mutations
  leave membership unchanged. No second count state, optimistic rewrite,
  new API request, sorting, or filtering is necessary.
- `PuzzleCard.svelte` owns thumbnail loading/failure, bookmark controls,
  difficulty links, category and clear badges. Keep the keyed family loop
  and all four existing card props and callback unchanged; no changes to
  card internals. The approved mockup reproduces the card illustratively:
  its top-right bookmark is not the current card's bottom-right button.
  Preserve the production card, including its compact-card container
  queries and three difficulty actions. Do not move the button or create
  a bookmarks-specific card.
- `+page.ts` remains `prerender = false`. Route path, document title,
  authentication and shell navigation remain unchanged.

## Design

Use the existing `PageHeader`, `EmptyState`, `ICONS.bookmark` and shared
`.arcade-*` rules in `routes/layout.css`. No new shared component, icon,
dependency, route, service or CSS theme. Reuse the leaderboard/profile
content wrapper: centered, width 100%, max 72rem, desktop horizontal
padding 28px, top 8px, bottom 64px, vertical gap 22px; narrow 16px
horizontal padding, top 4px, bottom 48px and gap 16px. Prefer the existing
responsive utility pattern; align actual spacing to the mockup during
browser acceptance. The actual ArcadeShell has a 232px sidebar at 1440px
and compact navigation below it. Do not redraw the mockup shell.

### Header and grid

- Header is present in every state: kicker **Saved for later**, title
  **Bookmarks**, subtitle **Puzzles you've bookmarked from the arcade.**
- Pass the optional `badge` snippet to PageHeader and render the
  `.arcade-chip` only when auth is authenticated, bookmark status is
  loaded, and `families.length > 0`. Text: `N SAVED` (number of saved
  families actually displayed, not variant count or a request counter).
  Hide the chip for empty, signed-out, auth/loading/idle and load-error
  states rather than showing a misleading zero. It updates reactively
  after a successful remove, remains unchanged during an in-flight or
  failed remove, and disappears after removal of the last family.
- Keep `data-testid="bookmarks-grid"`. Use the reference's four equal
  columns above 1100px, three at 761–1100px, and two at 760px and below,
  with 18px gaps on wider screens and 12px at narrow widths. CSS grid
  tracks use minmax(0, 1fr); do not stretch three cards to fill a four-column
  row. Match the HTML breakpoints with route-local responsive utilities
  or a scoped grid rule (e.g. min-[761px] / min-[1101px]); do not use the
  existing global Gallery `.puzzle-grid` rules, which have different
  responsibilities. No JS resize observer or breakpoint state.
- Existing cards are the visual authority for artwork, badge location,
  title, and variant actions. Mockup gradients, category glyphs and
  illustrative piece counts are not new content requirements.

### State rendering (existing branch precedence)

| State | Presentation |
| --- | --- |
| Auth loading | Header, no count; arcade panel with existing “Checking session…” status. No unauthenticated CTA flicker or card leakage. |
| Not authenticated | Header and EmptyState with bookmark icon, “Sign in to see bookmarks”, “Your saved puzzles follow your account across devices.”, cyan `Sign in` link using `resolve('/login')`. No bookmark load. |
| Authenticated, bookmarks idle/loading | Header, no count; arcade panel with existing “Loading bookmarks…” status. No empty-state flash. |
| Authenticated, load error | Header, no count; shared error alert with existing message/fallback and ghost `Try again` button calling the existing `bookmarks.load()`. |
| Authenticated, loaded empty | Header, no count; EmptyState with bookmark icon, “No bookmarks yet”, “Tap the bookmark icon on any puzzle to save it here.”, cyan `Browse the arcade` link using `resolve('/')`. |
| Authenticated, loaded populated | Header with count and responsive grid of existing PuzzleCard instances. |
| Mutation error | Keep the current independent error banner condition and alert semantics; style it with arcade-alert / arcade-alert-error without duplicating a load error or hiding cards/count. |

Keep the existing `bookmarks-auth-loading`, `bookmarks-sign-in`,
`bookmarks-loading`, `bookmarks-error`, `bookmarks-retry`,
`bookmarks-mutation-error`, `bookmarks-empty` and `bookmarks-grid` hooks.
The sign-in and empty hooks belong on EmptyState via its testId prop so
existing descendant link assertions keep working. Add a single
`bookmarks-count` hook for the count chip. Preserve status/alert roles,
keyboard focus, native link semantics and the existing accessible card
labels. The error message remains once, not duplicated as a status and
alert. Do not introduce a new live-announcement system. Use the correct
Tailwind v4 font-family syntax `font-(family-name:--font-display)`
only if a route-local font utility is needed; shared classes already
set typography.

## Verification and limits

Existing browser-mode bookmark page tests cover auth/loading/error/retry,
mutation, local/account clears and late stats updates; store tests cover
membership/identity. Extend the route tests for the new count and CTA
contracts and reuse the existing Gallery bookmark round-trip E2E including
reload and axe. Use the real app in MCP browser acceptance for populated,
empty and signed-out views at both 1440×900 and 390×844; check three columns
at 1024px and actual four-column capacity with at least four families.
Compare the approved HTML and PNG using matched data/content widths,
not their illustrative shell or card internals. See the implementation
plan for the precise checks.

Out of scope: bookmark persistence changes, API/DB, shared engine,
NativeScript, new artwork/SFX, other redesigned pages, unrelated artwork
reliability follow-up, and broad component refactoring. No backend
changes are expected; if one turns out necessary, reassess scope and
require full-stack MCP E2E before accepting. One draft PR grows into the
implementation PR; do not create a second PR for the plan.
