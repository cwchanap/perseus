# HPA-1245 — Record the Svelte 5 NO-GO and protect mobile

**Status:** Upstream eligibility desk check complete; dependency guardrail committed in this draft, diff and Linear linkage verified; applicable checks confirmed 2026-12-09 (lint/check/build/test:unit green), merge pending.
**Design:** [Compatibility decision and evidence](../specs/2026-12-07-hpa-1245-mobile-svelte5-compatibility-design.md)
**Linear:** [HPA-1245](https://linear.app/cwchanap/issue/HPA-1245)
**Review:** [#6234824634](https://github.com/cwchanap/perseus/pull/200#pullrequestreview-6234824634), [#6235274526](https://github.com/cwchanap/perseus/pull/200#pullrequestreview-6235274526)

## Task 1 — Record the decision (complete)

- [x] Check current mobile manifest/lockfile, compiler and webpack configuration, type shims and CI; examine #170's manifest diff.
- [x] Correct stale alpha-only evidence with upstream RC.0/RC.1 tagged changelog and peer requirements, migration notes, and reviewer-provided npm dist-tags. The source tags are independently verified; live registry could not be queried in this review environment. The spec records this distinction.
- [x] NO-GO under the stable-release policy: npm `latest` still points to the 1.x renderer (1.0.32) and the Svelte 5 renderer is still prerelease-only. Record future config/type inventory without promising that a native build works.
- [x] Remove hypothetical GO implementation tasks, evidence matrix and #170 forensic task. No native experiment or new CI infrastructure is required to reach this policy decision.

## Task 2 — Close the automated-upgrade gap

- [x] In `.github/dependabot.yml`, add the renderer to the existing Svelte major ignore block, using only `version-update:semver-major`. Correct the stale cross-web/mobile lockstep comment; web is independent and the native pair must be upgraded together.
- [x] Diff acceptance: inspected the PR changed-file list and exact YAML patch; the existing Svelte ignore and new renderer ignore both specify major updates only, the npm latest stable-5.x trigger is documented, and unrelated groups/ignores remain unchanged. Confirm no mobile/root manifest, lockfile, source, or native configuration changes. No YAML parser or formatting command was run in this review environment. This is a configuration-only preventive change, so native E2E and screenshot comparison are not applicable to this PR.
- [x] Confirm standard applicable repository checks before merge. Root or mobile pure-helper CI does not exercise NativeScript compilation, so do not report green CI as native Svelte 5 compatibility. Do not add expensive native CI just for this guardrail. Confirmed 2026-12-09 at HEAD 9f2a4893: `bun run lint`, `bun run check`, `bun run build` and `bun run test:unit` all pass locally (CI skipped the draft PR), and this is pure-helper/root CI only — not native Svelte 5 compatibility evidence.

## Task 3 — Finalize the validation task

- [x] Updated HPA-1245 with the dated NO-GO, PR and exact revisit trigger: stable `@nativescript-community/svelte-native` 5.x on npm `latest`. Until the current PR merges, keep the ticket open; close the completed validation task upon merge, not the future upgrade.
- [x] Preserved the existing Svelte 4 pins, renderer 1.x and both Dependabot major holds. HPA-26 unchanged.
- [ ] A stable release triggers a fresh compatibility assessment and a separately scoped upgrade ticket/one PR only if actionable. The concise future migration inventory and MCP acceptance contract live in the spec, not an executable plan against an unreleased RC. Verify live registry tags then, establish a working baseline and actual native tool access, clean iOS and Android builds, four-checkpoint MCP native smoke and screenshot comparison. No existing native deterministic fixture or MCP tooling is assumed to exist. Missing environment or broken baseline is UNVERIFIED; do not waive native gates.

No application change, new assets or backend work. This PR ends at the NO-GO decision and guardrail, not at a hypothetical future dependency migration.
