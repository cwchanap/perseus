# HPA-1245 — NativeScript Svelte 5 validation and conditional upgrade plan

**Status:** Proposed; no tests or upgrade performed by this planning PR.
**Design:** [Compatibility design](../specs/2026-12-07-hpa-1245-mobile-svelte5-compatibility-design.md)
**Linear:** [HPA-1245](https://linear.app/cwchanap/issue/HPA-1245)

## Single-PR scope and execution order

Use this draft PR for the investigation, evidence and any approved-by-evidence implementation. Do not create a second upgrade PR for this task. Keep candidate experiments in a disposable checkout until all GO gates pass. No unrelated dependency refreshes, broad modernization, backend changes or asset work.

### Task 1 — Establish a supported candidate or stop

- [ ] Record the main SHA, Bun version (root declares 1.3.14), Node, NativeScript CLI, Xcode/SDK, Android SDK/emulator and the current mobile lockfile's resolved versions. Read `apps/mobile/package.json`, `bun.lock` at both roots, mobile `svelte.config.js`, `webpack.config.js`, `nativescript.config.ts` and `app/app.ts`. Inspect [#170](https://github.com/cwchanap/perseus/pull/170)'s manifest/lock diff and available failed CI details; distinguish the old override conflict from any actual renderer failure.
- [ ] Query current npm registry versions, dist-tags, peer dependencies, release notes and migration instructions for `@nativescript-community/svelte-native`, `svelte`, `@nativescript-community/svelte-native-preprocessor`, `svelte-loader`, `svelte-preprocess`, `@nativescript/webpack`, `@nativescript/core`, iOS/Android runtimes and `@nativescript/canvas` (including its Svelte registration entry point). For example, use `npm view <package> dist-tags --json` and `npm view <package>@<version> peerDependencies dependencies engines --json`; inspect the published package implementation where peers are absent or insufficient. Record exact versions, dates and source links. Verify renderer support for native widgets, bindings/events, mount API, lifecycle and canvas registration, not only webpack accepting Svelte 5.
- [ ] Compare current renderer peer requirements (locked 1.0.32 requires 4.2.20) with any supported stable candidate. Svelte 5 removes the Svelte 4 foreign namespace path; confirm actual released replacement for this renderer, compiler settings and resolution. Recheck the alpha/stable tags and upstream webpack/Vite work cited in the spec. The alpha is research only, not a production candidate. A new bundler or custom adapter fork is out of scope.
- [ ] Decision checkpoint: if no supported stable complete stack exists, record a dated NO-GO with exact incompatible peer/API or missing release, and trigger (supported renderer, matching webpack/loader and canvas integration releases); skip Tasks 2–4, keep both current Svelte 4 pins, lockfile and Dependabot hold untouched. If a supported stable combination exists, pin exact candidate versions in the evidence table and proceed. An inconclusive check or unavailable registry/SDK is UNVERIFIED, not a proven NO-GO.

### Task 2 — Reproducible Svelte 4 control on current main

Only needed for a viable candidate. Use fresh worktrees with no generated native platform directories, no hand-added node_modules symlinks, and identical tools/devices. Root and mobile are separate Bun installations.

- [ ] From root: `bun install --frozen-lockfile`; from `apps/mobile`: `bun install --frozen-lockfile`. Confirm both lockfiles remain clean. From root run `bun run --cwd apps/mobile test:unit` (fixed glob in script) and `bun run test:unit`; capture exact baseline failures, if any. Check actual resolution from the mobile app, renderer, loader and canvas integration; compare package paths/realpaths as well as versions (compiler resolution vs runtime module identity). A nested module path is not necessarily a second effective bundled runtime; confirm via webpack module stats or generated bundle when necessary.
- [ ] Run `ns doctor` as appropriate and, from `apps/mobile`, `ns build ios` and `ns build android` with the configured SDKs. Launch native builds on iOS simulator/device and Android emulator/device using NativeScript CLI; record device, OS, build SHA, build logs, API base and any required simulator networking configuration. No changes to API contracts or production uploads. Use local API fixture or an existing downloaded puzzle, same family/difficulty/piece assets across control and candidate. For fixture seeding use existing download manifest/store, not a new production hook. Ensure the baseline has a valid playable session and no artificial gameplay bypass.
- [ ] Via available native MCP automation (discover connected simulator/device or terminal MCP; reuse existing idb/simctl and adb tooling where appropriate), execute the Task 4 smoke on both platforms and save screenshots/logs outside git. Explicitly probe HPA-26: canvas actually paints and accepts a piece, TIMED/RELAXED and rotation styles update, START is reachable, tray filter and MORE change visibly, and portrait reflow works. Check clean install/build without the old loader/canvas symlinks.
- [ ] If baseline blocks a required native gate, isolate and record platform/runtime/build evidence against HPA-26; do not absorb its fix, compare two broken builds as a pass or bypass the gate with web CI. If no supported working baseline device/tool is available, keep HPA-1245 UNVERIFIED and pins intact until prerequisite evidence exists. No new HPA-26 implementation PR from this ticket.

### Task 3 — Minimal candidate change (only after Tasks 1–2 pass)

- [ ] Update `apps/mobile/package.json` as one coherent change: renderer plus matching Svelte devDependency/override (remove obsolete override only when resolution proves it unnecessary), and only supporting packages required by published migration instructions. Regenerate `apps/mobile/bun.lock` with Bun, inspect diff for unrelated upgrades and prove frozen reinstall. Root lockfile, web manifest and web config should stay unchanged; if any root change is proposed, stop and justify it before proceeding.
- [ ] Adapt `apps/mobile/svelte.config.js` to the released renderer compiler API; preserve TypeScript settings, platform replacements and intentional preprocessor state. Keep `webpack.config.js` API-base guard, DefinePlugin, and tslib alias; change canvas registration alias/conditions only as required by the supported renderer. If using the Svelte custom renderer API, follow its version-specific resolution requirements (including `svelte-custom-renderer` condition for non-browser targets if required). Preserve native runtime startup in `app/app.ts` through the supported mount mechanism and avoid double registration or split Svelte instances. Do not add hand-written symlinks or blanket peer overrides.
- [ ] Compile actual native .svelte components. Limit adaptations to proven incompatible constructs in `App.svelte`, `gameplay/Gameplay.svelte`, `PuzzleCanvas.svelte`, `PuzzleTray.svelte`, `MissionSetupSheet.svelte` and any other specifically failing mobile component; preserve state, callbacks, events, lifecycle subscriptions, layout and offline contracts. Check native canvas `bind:this`/view identity and `getContext` from the real adapter; do not replace it with a browser canvas or fake context.
- [ ] Run mobile tests and root `bun run test:unit`; add focused regression tests for any changed pure helper or adapter seam (reuse Vitest and existing tests such as `boardViewport.test.ts`/`gameplayLayout.test.ts`); do not add mock-only tests that claim native rendering. Repeat frozen installs and both native builds from a clean checkout, inspect real runtime resolution/module stats for one effective renderer/runtime instance and correct compiler version. Run root `bun run check`, `bun run lint`, `bun run build` and existing required CI. Root Turbo does not compile the mobile app and its green output is not a substitute for native builds.
- [ ] If support requires a fork, widespread refactor, changes to web/shared engine, or fails native gates, revert candidate files to main in the draft before finalizing. Record the failing command/error, candidate versions and revisit trigger. No production dependency changes on NO-GO/UNVERIFIED.

### Task 4 — MCP native end-to-end acceptance for GO

Run the following flow on both iOS and Android, because compiler/runtime changes affect both native platforms; no additional native devices, browser viewport matrix or manual acceptance needed. Use the same fixture and environment for control and candidate. Use accessibility-tree inspection plus screenshots and native gestures via MCP-connected tools. If the connected tools cannot drive a required action, mark the gate UNVERIFIED; do not replace real native input by calling internal state methods or count a web run as native success.

| Gate | Action and objective evidence |
| --- | --- |
| Launch/library | Fresh launch, existing fixture downloads/opens in library; visible title and downloaded state; no bootstrap errors. Use signed-out local/offline flow, not a production account. |
| Setup/reactivity | Open a new puzzle, switch TIMED/RELAXED and rotation options, assert native displayed selection changes immediately; START and BACK TO LIBRARY reachable. Start with a known difficulty and rotation off for deterministic placement. |
| Canvas/input | Verify nonblank board/grid and tray images in screenshot (not just canvas view exists), select known piece and place it using the supported native tap/drag path. Assert board pixels visibly change, selected state clears and visible progress increases by one. No `getContext` error. |
| Live view updates | Toggle tray filter and toolbar MORE/pause, verify actual native UI changes and return to same run. Rotate where supported; board/tray and toolbar remain reachable, no dropped layout. Resume gameplay after returning to original orientation. |
| Persistence | Pause/suspend, relaunch/return via existing Downloaded/Continue path with the same puzzle; confirm the placed piece and progress are visually restored, persisted run ID unchanged, and further placement still works. Verify no network requirement for downloaded puzzle. |
| Finish | Solve existing small fixture with native gestures; completion sheet and artwork appear, return to library successfully. No auth or sync requirement for signed-out run. |
| Visual parity | At matched device size and game state, MCP captures baseline and candidate Library, setup, selected/placed canvas+tray, pause and resumed/completion screenshots. No Linear mockup exists. Compare actual selection highlight, content visibility, placement and layout, orientation/toolbar reachability. No new clipping, blank canvas or stale view; ignore dynamic timer/OS chrome only. Record screenshot references and observations in evidence section; no generated screenshots committed to source. |

Record commands/tools, actual results, device/OS/fixture, main and candidate SHAs, log excerpts and durable PR evidence links or attached screenshots. A pass requires all required native gates on both; unit tests do not prove native rendering. Existing HPA-26 failures cannot be waived for GO.

### Task 5 — Finalize evidence and ticket

- [ ] Fill verdict table below; distinguish GO, NO-GO and UNVERIFIED. For GO, update `AGENTS.md` and any now-inaccurate Svelte pin comment in `.github/dependabot.yml` to describe the validated stack; keep the semver-major ignore policy for future coordinated changes. Leave web unchanged. Ensure diff is limited to the two planning docs, mobile changes and necessary explanatory comments/tests.
- [ ] For NO-GO, verify `git diff` shows only documentation/evidence (no dependency/lock/config changes); keep Svelte 4 and major hold. A dated upstream hard incompatibility is sufficient even if native tests were not run; explicitly record them as not applicable to an unavailable candidate. For UNVERIFIED, retain pins and report missing evidence; leave issue open/blocked.
- [ ] Update HPA-1245 with actual verdict, evidence and revisit trigger; no HPA-26 closure based on this work. One PR only, no manual acceptance. Keep the PR draft until its applicable evidence is recorded and reviewed.

## Evidence table (fill during implementation)

| Item | Control | Candidate / result |
| --- | --- | --- |
| Main/candidate SHA; tool versions | Pending | Pending |
| Registry tags, exact compatible versions, release/peer evidence | Svelte 4.2.20 / renderer 1.0.32 (lockfile observed) | Pending; no stable supported candidate established at planning |
| Frozen installs / compiler and runtime resolution | Pending | Pending |
| Mobile and root unit tests; root CI | Pending | Pending |
| iOS build and MCP native E2E / screenshots | Pending | Pending |
| Android build and MCP native E2E / screenshots | Pending | Pending |
| HPA-26 attribution / blockers | Historical issue, not retested | Pending |
| Final verdict and revisit trigger | — | Pending |

## Self-review (planning)

- Single PR and conditional scope: no forced upgrade, no renderer rewrite, no art/SFX, no second PR.
- Current code reuse: separate Bun lockfile, existing NativeScript config/adapter, pure game-core, existing fixtures and tests; no web dependency upgrade.
- Avoid false positives: peer range alone, version text, green root CI, fired event or persisted JSON cannot prove native compatibility. Require visible native behavior and working Svelte 4 control for GO.
- Stop conditions keep this bounded: authoritative upstream incompatibility is a valid research result; missing tooling is an unverified blocker, and HPA-26 remains separate.
