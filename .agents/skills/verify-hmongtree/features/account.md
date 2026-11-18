# Sign-in and account creation

Users create or resume an account through Clerk's real email-code interface.

## Sub-features

- `account-signin`: existing identity sign-in.
- `account-signup`: development test identity creation and verification.
- `account-home`: return to the landing page.

## How to get to it (user POV)

- Home links `Sign in` and `Create an account`.
- Direct `/sign-in` and `/sign-up`, including provider-managed nested verification routes.
- Provider links between sign-in and sign-up forms.
- Signed-out `/app` redirects to sign-in.

## Driving it with T3 preview

Preconditions: configured development providers, allowed synthetic test identity, known existing/new account state. Follow `docs/agents/auth.md` for Clerk test-email behavior. Resolve widget labels from its live snapshot; provider-owned copy can change.

- **Open:** use each mapped entry, snapshot and require the corresponding account form and local `Hmongtree` home link.
- **Enter email:** use `preview_act` to click the email field's current ARIA ref and type the synthetic email, then click the form's live continue action.
- **Verify:** inspect the code step, enter the approved development test code through the widget and continue. Require redirect to `/app` and `Welcome, … Your workspace is ready.` Test code handling is development-only; use the secret-input tool for actual user-only codes.
- **Return:** choose `Hmongtree` from each account page and require `/`. Capture action/result evidence and the attempted entry path.

## Gotchas

- No seeded identity is guaranteed by the repo. A missing identity/test-code precondition blocks that journey; showing a form alone does not prove successful sign-in.
- Test email suppresses delivery but creates/uses real development provider state. Record remaining synthetic accounts; never delete shared users implicitly.
- CAPTCHA, provider throttling or missing JWT setup is a blocker, not permission to inject session tokens. Preserve provider cooldowns; avoid repeated sign-ups/resends.
