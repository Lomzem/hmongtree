# Hmongtree verification map

This is the maintained user-journey inventory for the real web app. Begin with [verify-hmongtree](../SKILL.md) for launch, doctor, evidence and cleanup.

## Baseline preconditions

- Use an owned local server, tab and synthetic identity; record port, revision and configuration mode.
- Current features are the landing page, account entry, protected workspace and unconfigured setup state. No family records or seed command exist yet.
- Configured journeys need working development Clerk/Convex settings; setup journeys need a separate unconfigured process. Do not change `.env.local` merely to switch branches.
- Runtime snapshots supply ARIA refs; resolve the labels in each recipe afresh.

## Proof and skip reporting

Record feature ID and every entry point exercised, action/result evidence, browser/viewport and limitations. Missing preconditions produce a blocked result with a reason, never a weakened journey. One mapped feature suffices to prove the generated skill; accepting a UI change requires every in-scope journey plus the [review gate](../../../../docs/agents/ui-review.md).

## Features

- [Landing and account entry links](landing.md): signed-out and signed-in navigation.
- [Sign-in and account creation](account.md): provider forms and email-code transitions.
- [Protected workspace](workspace.md): access control, backend confirmation, refresh and sign-out.
- [Setup state](setup.md): usable guidance when provider configuration is missing.

## Prototype branch only

- [Family exploration prototypes](prototype.md): ten synthetic, nonpersistent UI alternatives with a separate user-requested Sol XHigh screenshot-vision gate. This does not mark production family features implemented.

## Not implemented

Family entry/editing, invitations, family exploration, two-person relationship comparison, lifetime names, optional photos, localization, account-free local persistence/structured downloads, owner-enabled guest links and export remain planned. Add their real user entry points here when implemented. They have no passing proof or review score today. Guest viewing/editing policy is resolved in the decision map; no guest path is implemented.
