# HPA-1245 — Record the Svelte 5 NO-GO and protect mobile

**Status:** Upstream eligibility desk check complete; dependency guardrail committed, diff and Linear linkage verified; live npm dist-tags verified and applicable local/GitHub checks green as of 2026-12-09, merge pending.
**Design:** [Compatibility decision and evidence](../specs/2026-12-07-hpa-1245-mobile-svelte5-compatibility-design.md)
**Linear:** [HPA-1245](https://linear.app/cwchanap/issue/HPA-1245)
**Review:** [#6234824634](https://github.com/cwchanap/perseus/pull/200#pullrequestreview-6234824634), [#6235274526](https://github.com/cwchanap/perseus/pull/200#pullrequestreview-6235274526)

## Task 1 — Record the decision (complete)

- [x] Check current mobile manifest/lockfile, compiler and webpack configuration, type shims and CI; examine #170's manifest diff.
- [x] Correct stale alpha-only evidence with upstream RC.0/RC.1 tagged changelog and peer requirements, migration notes, and npm dist-tags verified live on 2026-12-09. The spec records the full tag set, including alpha.
- [x] NO-GO under the stable-release policy: npm `latest` still points to the 1.x renderer (1.0.32) and the Svelte 5 renderer is still prerelease-only. Record future config/type inventory without promising that a native build works.
- [x] Remove hypothetical GO implementation tasks, evidence matrix and #170 forensic task. No native experiment or new CI infrastructure is required to reach this policy decision.

## Task 2 — Close the automated-upgrade gap

- [x] In `.github/dependabot.yml`, add the renderer and mobile webpack/compiler-chain packages to the existing Svelte major ignore block, using only `version-update:semver-major`. Correct the stale cross-web/mobile lockstep comment; because all bun directories share one Dependabot entry, the Svelte hold covers web version-update PRs too, while `update-types` does not filter security updates.
- [x] Diff acceptance: inspected the PR changed-file list and exact YAML patch; the existing Svelte ignore and new native-chain ignores all specify major updates only, the npm latest stable-5.x trigger is documented, and unrelated groups/ignores remain unchanged. Confirmed no mobile/root manifest, lockfile, source, or native configuration changes. Parsed the YAML locally and ran Prettier on the changed files. This is a configuration-only preventive change, so native E2E and screenshot comparison are not applicable to this PR.
- [x] Confirm standard applicable repository checks before merge. Root or mobile pure-helper CI does not exercise NativeScript compilation, so do not report green CI as native Svelte 5 compatibility. Do not add expensive native CI just for this guardrail. Confirmed 2026-12-09: local `bun run lint`, `bun run check`, `bun run build` and `bun run test:unit` passed at 9f2a4893; after the PR left draft, GitHub CI passed at ced5ffc3 (`Build & Lint`, `Unit Tests` including mobile unit tests, `Chromium smoke`, and `codecov/patch`; manual pre-release suites remained skipped). For the follow-up review fixes, `.github/dependabot.yml` parsed cleanly, `prettier --check` passed on all four changed files, and `bun install --cwd apps/mobile --frozen-lockfile` plus `bun run --cwd apps/mobile test:unit` passed locally (19 files, 212 tests). These are pure-helper/root/mobile-unit checks only — not native Svelte 5 compatibility evidence.

## Task 3 — Finalize the validation task

- [x] Updated HPA-1245 with the dated NO-GO, PR and exact revisit trigger: stable `@nativescript-community/svelte-native` 5.x on npm `latest`. Until the current PR merges, keep the ticket open; close the completed validation task upon merge, not the future upgrade.
- [x] Preserved the existing Svelte 4 pins, renderer 1.x and both Dependabot major holds. HPA-26 unchanged.
- [ ] A stable release triggers a fresh compatibility assessment and a separately scoped upgrade ticket/one PR only if actionable. The concise future migration inventory and MCP acceptance contract live in the spec, not an executable plan against an unreleased RC. Verify live registry tags then, establish a working baseline and actual native tool access, clean iOS and Android builds, four-checkpoint MCP native smoke and screenshot comparison. No existing native deterministic fixture or MCP tooling is assumed to exist. Missing environment or broken baseline is UNVERIFIED; do not waive native gates.

No application change, new assets or backend work. This PR ends at the NO-GO decision and guardrail, not at a hypothetical future dependency migration.
