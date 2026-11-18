# Setup state

An unconfigured instance explains that sign-in is not ready without exposing private configuration.

## Sub-features

- `setup-public`: landing and account-page guidance.
- `setup-workspace`: protected entry in unconfigured mode.

## How to get to it (user POV)

- Open `/`, `/sign-in`, `/sign-up` or `/app` in an unconfigured instance.

## Driving it with T3 preview

Preconditions: a genuinely unconfigured owned process; preserve existing ignored environment files. Start a separate process with required keys explicitly empty in its environment if this mode is needed, after stopping any process using that port.

```sh
PUBLIC_CLERK_PUBLISHABLE_KEY='' CLERK_SECRET_KEY='' PUBLIC_CONVEX_URL='' bun run dev --host 127.0.0.1 --port 4173 --strictPort
```

- **Open each route:** `preview_navigate` to each listed path. Require `Hmongtree is getting ready`, `Sign-in will be available once setup is complete.` and `Please check back soon.`
- **Inspect:** snapshot the main content and screenshot. Require the setup notice instead of a live account form or workspace welcome. Check only safe rendered content; no private configuration or tokens should be visible.
- **Return:** account routes expose `Hmongtree`; activate it and require `/` with guidance preserved.

## Gotchas

- This is an intentional user-visible state, not proof of configured authentication. Explicit empty process variables override Vite's local env files without editing them.
- A previously authenticated browser profile does not repair missing process configuration. Use an owned isolated session and record this mode.
