# HPA-1245 — NativeScript Svelte 5 compatibility decision

**Status:** NO-GO for a production upgrade as of 2026-12-07 (stable-release policy). This is not evidence that the RC cannot run.
**Linear:** [HPA-1245](https://linear.app/cwchanap/issue/HPA-1245)
**Plan:** [Decision and guardrail implementation](../plans/2026-12-07-hpa-1245-mobile-svelte5-compatibility.md)

## Current stack and upstream evidence

Mobile is a standalone Bun project with its own manifest and lockfile. Its Svelte dev dependency and override both pin 4.2.20; the lock resolves Svelte Native 1.0.32 (peers Svelte 4.2.20 and NativeScript core 8.9.9), canvas 3.0.10, webpack 5.0.41, svelte-loader 3.2.4 and svelte-preprocess 6.0.5. The existing mobile core range is ^9.1.4 with a ^9.0.0 override. Web uses ^5.59.2 independently.

[PR #170](https://github.com/cwchanap/perseus/pull/170) bumped only the mobile Svelte dev dependency and lockfile, leaving the Svelte 4 override intact; it closed unmerged. The review reports that its unit job failed in API tests before reaching mobile. Neither that failure nor green web CI proves native compatibility; no further forensic work is required.

The [upstream tagged changelog](https://github.com/nativescript-community/svelte-native/blob/v5.0.0-rc.1/CHANGELOG.md) confirms RC.0 on November 24 and RC.1 on November 26, 2026; upstream main still identifies itself as RC.1 when inspected. The [RC.1 manifest](https://github.com/nativescript-community/svelte-native/blob/v5.0.0-rc.1/package.json) declares Svelte ^5.59.0 and NativeScript core ^8.0.0 || ^9.0.0, fitting our intended compiler and current core ranges. [4.0.0](https://github.com/nativescript-community/svelte-native/blob/v4.0.0/package.json) is the renamed Svelte 4 line; our ~1.0.30 range will not take that major.

Registry dist-tags reported in [review #6234824634](https://github.com/cwchanap/perseus/pull/200#pullrequestreview-6234824634) from `npm view @nativescript-community/svelte-native dist-tags`:

| Tag | Version |
| --- | --- |
| latest | 1.0.32 |
| next | 5.0.0-rc.0 |
| rc | 5.0.0-rc.1 |
| svelte4 | 4.0.0 |

Evidence distinction: the RC and 4.0.0 source tags, RC peers, dates, migration instructions and upstream main version were independently checked. The live npm registry endpoint was not accessible in this review pass; the dist-tag table is reviewer-provided registry evidence, not an independently repeated npm command. The older cached npm page showing only an alpha is superseded by the tagged source and review evidence. No stable 5.x release was established.

## Decision and revisit trigger

Retain Svelte 4 and renderer 1.x in mobile. No native dependency, lockfile or application changes. The production policy requires a stable renderer; an RC offers no user-visible benefit worth adopting now. **Revisit when `@nativescript-community/svelte-native` publishes a stable 5.x version on npm `latest`.** At that point recheck actual release metadata, peers and native compatibility; do not wait for unrelated new webpack, loader or canvas releases merely because they were named in the old plan.

- **NO-GO:** the stable-release policy is not met, or a supported candidate fails an actual technical gate. Record the reason and retain pins.
- **UNVERIFIED:** an otherwise eligible candidate cannot be validated due to missing SDK, device, tooling or broken baseline; do not mislabel as incompatible.
- **GO:** a stable candidate passes clean native builds and MCP native smoke on both platforms. No such claim is made here.

Close the validation task once this decision and guardrail merge. A later stable-release upgrade is a distinct task with its own single PR, not an indefinitely open second implementation phase of HPA-1245. Do not automatically lift the Dependabot hold when the trigger fires.

## Immediate change: prevent unsafe automated major updates

The existing Svelte-major ignore does not cover the renderer. A renderer-only 4.x/5.x major can enter CI against the Svelte 4 override. The mobile unit job installs with Bun and runs pure-helper Vitest tests, not the NativeScript webpack compiler or native launch; a successful CI run would not establish compatibility. Add a semver-major ignore for `@nativescript-community/svelte-native` alongside `svelte` in `.github/dependabot.yml` and document the stable-release trigger and web independence. Preserve minor/patch behavior and the other ignore rules. No extra native CI infrastructure is needed for this guardrail.

## Future migration inventory (RC.1 reference, not a committed upgrade plan)

The [RC.1 migration README](https://github.com/nativescript-community/svelte-native/blob/v5.0.0-rc.1/Readme.md) and [demo webpack configuration](https://github.com/nativescript-community/svelte-native/blob/v5.0.0-rc.1/demo/webpack.config.js) suggest a small, configuration-led migration. Revalidate against the eventual stable release, not against a frozen RC design.

| Surface | Likely change when eligible |
| --- | --- |
| `apps/mobile/package.json` and mobile `bun.lock` | Coordinate renderer 5.x and Svelte ^5.59.0 or the stable release's required range. Replace/remove the old Svelte 4 override only after confirming actual resolution. Remove the legacy preprocessor dependency (its Svelte peer excludes 5); keep web and root lock untouched. Existing svelte-loader and svelte-preprocess advertise Svelte 5 peers; that is not a build guarantee. |
| `apps/mobile/svelte.config.js` | Remove the eagerly required legacy preprocessor (even though its invocation is disabled); use `css: 'external'` and `experimental.customRenderer: '@nativescript-community/svelte-native/dom/renderer'` instead of `namespace: 'foreign'`, and append `svelteNativePreprocess()` from the new renderer after TypeScript preprocessing. Preserve platform substitutions and verbatimModuleSyntax. |
| `apps/mobile/webpack.config.js` | If webpack is not already Svelte-5-aware, remove its inherited `svelte$` alias, add the `svelte-custom-renderer` resolution condition and the upstream esm-env browser condition rule. Preserve the API-base guard, DefinePlugin, tslib and old-name canvas alias; validate actual bundle/runtime identity. |
| `apps/mobile/types/` | Inspect `shims.svelte.d.ts` (SvelteComponent class shim) and `references.d.ts` (hard-coded Svelte and stale root NativeScript type paths); update/remove only as required by the stable renderer/compiler and verify type resolution. |
| `apps/mobile/app/app.ts` and components | Existing entry point registers the canvas adapter through the old-name alias and calls `svelteNativeNoFrame`; RC.1 still exports [registerNativeViewElement](https://github.com/nativescript-community/svelte-native/blob/v5.0.0-rc.1/src/dom/index.ts) and [svelteNativeNoFrame](https://github.com/nativescript-community/svelte-native/blob/v5.0.0-rc.1/src/index.ts). No entry-point change is expected, but native execution must verify actual registration/alias resolution with our installed canvas version. The reviews' static component audit reports no unsupported directives requiring a broad rewrite. RC.1 supports legacy syntax and preprocesses native events/bindings; do not migrate to runes or budget broad component changes without a demonstrated incompatibility. |

[HPA-26](https://linear.app/cwchanap/issue/HPA-26) remains independent: historical iOS canvas getContext, reactivity, setup layout and fresh-install symlink failures are not resolved by matching peer ranges. Do not compare two broken native builds as success. No renderer fork, bundler switch, backend, shared game-core, codec, art/SFX or UI redesign.

## Future acceptance contract (only when an upgrade task is actionable)

Clean frozen installs, actual `ns build ios` and `ns build android`, one coherent mobile compiler/runtime identity (including canvas registration), and a four-checkpoint native smoke on one device per platform: library and setup (visible option reactivity), actual canvas piece placement with visible progress, suspend/relaunch with restored progress and pause/filter reactivity, completion. Run through MCP-connected native automation (e.g. terminal MCP driving installed simulator tools); use an existing downloadable puzzle with a known small difficulty, not a nonexistent native deterministic fixture. Capture matching control/candidate screenshots at these checkpoints since there is no mockup. Verify tooling and the working Svelte 4 baseline first; HPA-26 gates iOS if it still prevents acceptance. No human gate. Pure-helper tests and root CI remain ordinary regression checks, not native compatibility evidence. A missing native environment is UNVERIFIED, not success. Write the executable upgrade plan when stable release and environment are known.
