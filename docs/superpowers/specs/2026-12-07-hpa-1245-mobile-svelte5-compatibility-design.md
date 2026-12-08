# HPA-1245 — NativeScript Svelte 5 compatibility design

**Status:** Proposed; compatibility investigation, not approval to upgrade.
**Date:** 2026-12-07
**Linear:** [HPA-1245](https://linear.app/cwchanap/issue/HPA-1245/maintenance-perseus-mobile-validate-svelte-4-to-5-compatibility)
**Implementation:** [Plan](../plans/2026-12-07-hpa-1245-mobile-svelte5-compatibility.md)

## Goal and current evidence

Determine whether the existing NativeScript app can move to Svelte 5 with a supported, reproducible toolchain and without losing native gameplay behavior. If not, retain the current Svelte 4 stack and document the precise blocker and revisit trigger. This is a validation task with a conditional upgrade, not a mandate to ship a new major.

- Mobile is a separate Bun install: root `package.json` deliberately excludes `apps/mobile` from workspaces. The mobile manifest and `apps/mobile/bun.lock` pin Svelte 4.2.20 both as a dev dependency and override. Web independently uses Svelte ^5.59.2.
- The mobile lock resolves `@nativescript-community/svelte-native@1.0.32`, whose declared peers are **Svelte 4.2.20 and NativeScript core 8.9.9**. The existing mobile core override is ^9.0.0; do not introduce additional peer overrides to make a candidate appear compatible. The lock also contains canvas 3.0.10, webpack 5.0.41, svelte-loader 3.2.4 and svelte-preprocess 6.0.5.
- `apps/mobile/svelte.config.js` uses `namespace: 'foreign'`, TypeScript preprocessing and platform substitutions; the native-specific preprocessor is imported but intentionally disabled. `webpack.config.js` aliases the canvas adapter's old `svelte-native` import to the community package and sets resolution conditions. `app/app.ts` registers `@nativescript/canvas/svelte` before launching with `svelteNativeNoFrame`. A compiler that accepts ordinary web Svelte components is not proof that those seams work.
- [PR #170](https://github.com/cwchanap/perseus/pull/170) changed the mobile Svelte dev dependency to 5.57.3 without changing its Svelte 4 override; it was closed unmerged. Linear records failing unit tests; do not infer the specific root cause from that alone. HPA-915 established the repository-wide Dependabot hold for Svelte majors.
- [HPA-26](https://linear.app/cwchanap/issue/HPA-26) records native canvas `getContext` failure, stale reactive native widgets, clipped setup and untracked build symlinks on iOS 26.5, including a Svelte 4 control build. Re-establish the baseline on current main before attributing these to a candidate; an upgrade is not a substitute for solving HPA-26.
- Upstream desk check (2026-12-07): [Svelte FAQ](https://svelte.dev/docs/svelte/faq) describes Svelte Native as not currently supported by Svelte 5; [custom renderers](https://svelte.dev/docs/svelte/custom-renderers) are experimental. [NativeScript community renderer npm versions](https://www.npmjs.com/package/@nativescript-community/svelte-native?activeTab=versions) show stable 1.0.32 and 5.0.0-alpha.0 under the alpha tag. [Upstream NativeScript PR list](https://github.com/NativeScript/NativeScript/pulls) lists webpack Svelte 5 support (#11670) and Vite support (#11674) work; neither a PR title nor an alpha tag establishes released, end-to-end support. Recheck registry metadata and release status at implementation time; no supported stable stack was established in this planning pass.

## Design decision

Use a single-PR, fail-fast compatibility check with two possible outcomes:

| Outcome | Required result |
| --- | --- |
| GO | A released, supported renderer/compiler/loader/core/canvas combination, successful fresh install and native builds, and passing real native smoke and screenshot checks. Change only necessary mobile packages/config and mechanical component adaptations. |
| NO-GO | Concrete upstream peer/API/release blocker or reproducible build/runtime failure; record evidence and exact reconsideration trigger. Remove all experimental dependency/config changes, retain Svelte 4 pins and Dependabot hold. Do not call this a successful upgrade. |
| UNVERIFIED | Missing device/SDK/MCP access or a pre-existing baseline failure prevents a meaningful verdict. Retain pins, record missing evidence and keep validation open/blocked. Missing infrastructure is not evidence of incompatibility. |

A stable supported candidate is required for GO; experimental renderer packages may be inspected or tried in a disposable local checkout if they answer a specific question, never merged or adopted as a production dependency in this task. Stop at an authoritative no-go (e.g. no stable compatible renderer); do not require device runs merely to reconfirm an explicit upstream blocker. If an eligible candidate exists, establish a working current-main baseline on the same devices first. A pre-existing HPA-26 defect that prevents smoke completion blocks upgrade acceptance until independently resolved; no broad native repair is hidden here.

### Change boundaries

- Keep the existing mobile entry point, native widgets, canvas adapter, `App.svelte` composition, `Gameplay.svelte`, `PuzzleCanvas.svelte`, `PuzzleTray.svelte`, and `MissionSetupSheet.svelte` behavior. Retain Svelte legacy syntax where supported; only adapt API incompatibilities shown by the selected renderer.
- Keep mobile compiler and runtime resolution coherent (one effective mobile runtime identity, including canvas registration and renderer; compiler uses matching release). Prove this with actual resolution/bundle evidence, not merely matching version text. Keep the web compiler isolated; avoid global aliases, root-wide Svelte overrides or handwritten node_modules links.
- Preserve platform constants, TypeScript preprocessing, API base validation, and shared file dependencies. Use the upstream-supported bootstrap and webpack conditions only when required and documented. Do not switch bundlers or write a custom renderer/adapter fork.
- No API, shared game-core, session codec, UI redesign, art/SFX, backend, deployment or workspace restructuring. No migration to runes for its own sake. Do not fix HPA-26 opportunistically, nor remove the general Svelte major Dependabot hold just because this one major is validated.
- If a candidate requires a new renderer architecture, unsupported patches or broad app rewrite, record a no-go and scope a separate decision only if later warranted.

## Acceptance contract

The [implementation plan](../plans/2026-12-07-hpa-1245-mobile-svelte5-compatibility.md) defines the executable gates. GO requires both iOS and Android because this is a native compiler/runtime dependency change and the ticket explicitly requires both. Run native E2E via MCP-connected device/simulator tooling against an existing deterministic downloaded puzzle; verify displayed state and native canvas pixels, not merely events or save-file mutation. No Linear mockup is attached; capture and compare actual baseline and candidate screenshots at matched sizes and states. No human acceptance gate, production account, or new assets required.

NO-GO can complete the compatibility investigation with dated upstream evidence or a reproducible technical failure, unchanged production pins and documented revisit condition; UNVERIFIED cannot be reported as either a proven incompatibility or a completed upgrade. Update Linear with the verdict/evidence. Keep HPA-26 independent, and do not mark it Done based on a package change.
