# Landing and account entry links

The landing page introduces Hmongtree and takes users to their appropriate account entry point.

## Sub-features

- `landing-out`: signed-out introduction, sign-in and account-creation links.
- `landing-in`: signed-in workspace link.

## How to get to it (user POV)

- Open `/` directly.
- Choose the `Hmongtree` home link from sign-in, sign-up or workspace.

## Driving it with T3 preview

Preconditions: configured development environment and an owned tab; a signed-out session for `landing-out`, authenticated session for `landing-in`.

- **Open:** `preview_navigate` to the owned environment port and path `/`. Snapshot; require heading `Every connection has a story.` and description `A place to keep your family connections close.`
- **Sign in:** resolve link `Sign in`, save before evidence, then `preview_act` click its ARIA ref. Require URL path beginning `/sign-in` and the rendered email form; save after evidence. Choose link `Hmongtree` to return home.
- **Create account:** resolve `Create an account` and click. Require `/sign-up` and the account form. Return via `Hmongtree`.
- **Signed in:** after the account journey, open `/`, choose `Open your workspace` and require `/app` plus the workspace success state.
- **Responsive:** repeat in desktop and mobile viewports from the skill. Verify visible text, usable links and no horizontal document overflow; inspect the actual screenshots. Check keyboard reachability/activation as a separate pass.

## Gotchas

- Setup mode intentionally has no sign-in links; use the setup recipe instead of declaring account navigation passed.
- A signed-in cookie replaces account links with `Open your workspace`. Tabs in one profile may share that cookie.
- Directly opening `/sign-in` does not prove the home link works. Record each entry actually exercised.
