---
name: verify-hmongtree
description: Drive Hmongtree's real web UI, capture journey evidence, and verify UI changes or prepare independent UI acceptance reviews.
---

# Verify Hmongtree

Read [the feature map](features/README.md), then the relevant feature recipe. For scored UI acceptance also read [the three-judge contract](../../../docs/agents/ui-review.md). The current app is an authentication scaffold; family-tree journeys are not implemented. Verify actual behavior, not a proposed design.

## Launch

Run from the repository root. Use the installed dependencies (`bun install --frozen-lockfile` if missing). Run `bun run build` before trusting a new checkout. Read `docs/agents/auth.md` and `docs/agents/operations.md` before configured authentication journeys. Inspect required environment variable names/presence only; preserve ignored `.env.local`.

Start a foreground tool-owned session with:

```sh
bun run dev --host 127.0.0.1 --port 4173 --strictPort
```

Keep the returned process/session ID. Ready requires Vite's local URL and a rendered Hmongtree page with the expected configured or setup branch. A listening port alone is insufficient. If port 4173 is occupied, stop before driving; choose a free port and record the substitution in every browser call and evidence manifest. Never attach to an unknown instance.

There is no local family database, migration or seed command yet. From an empty checkout without credentials, the real usable state is setup guidance, not working authentication. Configured authentication needs the existing development Clerk/Convex projects, a valid ignored environment, issuer and JWT template. Do not provision or deploy those as a verification side effect. If that precondition is missing, report configured journeys blocked and verify the mapped setup state only.

Concurrent local ports share the backend in `.env.local`. The current workspace query is read-only, but signing in/up/out changes provider state. Use synthetic development test identities from the auth guide; real OTPs/secrets use the secret-input tool, never chat. Do not use real family records. Separate tabs sharing a browser profile do not isolate authentication. Serialize session mutations unless independently isolated profiles/accounts are available.

## Doctor

Perform this single read-only inspection before driving and whenever the instance looks wrong:

1. Confirm the owned session is still running with its Vite URL and no startup failure; compare checkout revision/diff to the candidate recorded for this run.
2. Call `preview_status`, then inspect only your owned tab. If absent, `preview_open` with `target: {kind: 'environment-port', port: 4173}`, `profileId: 'incognito'`, and `reuseExistingTab: false`; retain the returned tab ID.
3. Read page identity and state with `preview_evaluate`: return only `{path: location.pathname, title: document.title, text: document.querySelector('main')?.innerText}`. Require Hmongtree and either its landing copy, mapped setup notice, sign-in form, or expected signed-in workspace. Compare the session branch to the intended journey; a signed-in home page does not prove the signed-out path. For a configured workspace journey require the rendered backend success message as well.

Raw browser diagnostics and server output can contain token-bearing network URLs. Filter them before displaying or writing evidence: retain only `title`, URL origin/path without query/fragment, `visibleText`, `accessibilityTree`, `screenshotPath`, and action names/statuses. Exclude network entries, request headers, cookies and storage. For session polling/teardown, report exit status and sanitized diagnostics rather than raw server output. Never print provider tokens or full page HTML/serialized server state.

## Drive

Use T3 `preview_*` browser tools when present. Start with `preview_status`; open an owned tab as above. `preview_snapshot` yields the current accessibility tree; use `preview_act` with `action: 'click'` and `locator: 'aria-ref=<current reference>'`. References expire after navigation/snapshot. Snapshot refs are runtime handles, not literal stable IDs. Prefer the actual accessible labels listed in feature recipes. Use `preview_act` with `action: 'press', key: 'Tab'` or `key: 'Enter'` for keyboard checks. Never replace a user action with internal setters or injected auth state.

At minimum exercise one complete mapped feature during skill proof. For an actual UI review, cover every in-scope feature/entry point. Desktop checks use `preview_resize` with `mode: 'freeform', width: 1440, height: 900`; mobile checks use 390×844 and narrow reflow checks use 320×800. These resize CSS viewports; record that they do not emulate a real device or screen reader.

Use `preview_evaluate` for read-only observable assertions, such as the current URL path, visible heading, link destinations, active element, and document overflow. Return small whitelisted results. For example, the signed-out home page must show `Every connection has a story.`, a `Sign in` link to `/sign-in`, and a `Create an account` link to `/sign-up`; the setup branch has different expected outcomes. See each feature's exact preconditions.

## Layout stability

Controls do not move or resize when a person uses a form. Measure each action on its own: every checkbox state change, every radio, every select, typing into each field, and a submit that fails validation. A batch of actions can hide movement that a later action reverses.

1. Once per page load, call `preview_evaluate` with the contents of [layout-probe.js](layout-probe.js). It returns `layout probe ready`.
2. Before each action, call `preview_evaluate` with `__layout.settle().then(() => __layout.arm('<form selector>'))`. The result must start with `armed`; anything else means the selector found nothing to measure. `arm()` starts per-frame geometry sampling immediately so transient resizes during the action are captured.
3. Do the one action with `preview_act`.
4. Call `preview_evaluate` with `__layout.watch(600).then(() => __layout.settle()).then(() => __layout.report())`. `report()` stops sampling and identifies elements by tag, id, `role`, `data-slot` and `name` without serializing HTML or field values.

The result must be `[]`. Record each line as a blocking finding: moved or resized elements, removed or added controls, a replaced form, and layout-shift entries inside the form. A `scroll changed` line means the measurement is contaminated; scroll the control into view, re-arm and repeat the action. Close the form only in actions that are not measured.

Limits: the probe compares geometry from the moment it is armed until 600ms after the action, plus running finite animations. Movement that starts later, or after a network response, needs a longer `watch`. It does not judge whether a change was intended.

## Evidence

Create a unique directory under `/tmp/hmongtree-verify/`; judges use the candidate/judge layout in the review contract. Record revision and uncommitted file identity, environment mode, viewport/browser, journey/entry point, each action and resulting state, deterministic assertions and pass/fail, limitations, and artifact paths in `report.md`. Because `/tmp` is ephemeral across reboots, copy the round summary and verdicts into the PR description or final report.

Capture before/after screenshots with `preview_snapshot` using `save: true`; filter its returned metadata as described above and copy the PNG from `screenshotPath` into the evidence directory. Saved-screenshot calls may return only the file path; request a separate unsaved snapshot for the accessibility tree. Obtain a fresh ARIA ref after every screenshot/snapshot before acting. Inspect each action's error state and verify the resulting URL/rendered state after navigation settles; a successful click receipt alone does not prove navigation. Save the filtered accessibility tree alongside the screenshots. Capture both action and outcome. Inspect screenshots for clipping, spacing, visual order and actual rendered text, rather than inferring them from source. A screenshot or automated scan alone does not prove WCAG conformance. Record unavailable screen-reader or actual device coverage honestly.

For mutations added later, confirm persistence through another real user-facing read, and check the relevant side effect. Use mocks only at an existing production boundary. There is no dry-run or test-only endpoint in this scaffold. Clerk test addresses skip email delivery; they still contact Clerk and may create development accounts/sessions. Do not label those runs offline or delivery proofs.

## Cleanup

Close only the owned verification tab with `t3_preview_close`. Stop only the session you launched (send Ctrl-C to that session, not a process-name kill). Verify the process exits and a request to its owned local port no longer connects. Do this after failures too. Restore synthetic state created by the run only through authorized user paths; report provider test accounts that remain rather than silently deleting shared records. Never remove evidence as cleanup. After teardown, list the evidence directory and confirm the report, accessibility snapshots and screenshots remain readable.

## Helpers

No helper executable is shipped; [layout-probe.js](layout-probe.js) is a snippet for `preview_evaluate`. Commands use package scripts and browser tools available in this environment. No Playwright/Cypress harness is installed. If these browser tools are unavailable, report the drive step blocked; a curl response alone cannot substitute for UI proof. Keep this feature map current as features change (using the `maintain-verification-skill` workflow when installed).
