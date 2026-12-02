# Protected workspace

Authenticated users reach a workspace that confirms a separately authorized backend identity.

## Sub-features

- `workspace-protected`: signed-out redirection.
- `workspace-ready`: authenticated backend success.
- `workspace-session`: refresh and sign-out.

## How to get to it (user POV)

- Open `/app` directly.
- Choose `Open your workspace` on the signed-in home page.
- Complete sign-in or sign-up.

## Driving it with T3 preview

Preconditions: configured providers; signed-out and signed-in sessions created through the real account journey as appropriate.

- **Reject signed out:** `preview_navigate` to `/app` in the owned signed-out tab. Require final path `/sign-in` and account form; save before/after evidence.
- **Open signed in:** use each entry above; require `Your workspace` and a rendered welcome sentence ending `Your workspace is ready.` Loading copy alone is not success.
- **Refresh:** navigate to `/app` again using `preview_navigate`; require the success state after backend authentication completes.
- **Sign out:** snapshot the account menu, activate the user button and its live `Sign out` action with current ARIA refs. Navigate to `/app` and require sign-in again. Record actions/results without storing tokens or identifying account data.

## Gotchas

- No family-management controls exist in this scaffold. Backend welcome proves authentication, not family persistence or collaboration.
- `We couldn’t open your workspace. Please sign out and sign in again.` is a failure state. Report it; do not replace the expected success assertion with that message.
- Concurrent reviewers must coordinate shared-profile sign-out, even on separate ports.
