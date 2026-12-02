# Fixing lint failures

Read the diagnostic, preserve the caller-visible behavior, and use the matching repair below. Rules that require a semantic rewrite provide guidance rather than an automatic fix. Run the lint and test scripts defined in `package.json` after the repair.

## no-try-catch

Capture a synchronous external operation with `Effect.try`, or an asynchronous SDK call with `Effect.tryPromise`. Map its unknown failure to a tagged domain failure. Compose recovery inside Effect; execute the program at the framework boundary. An object property named `try` or `catch` in these Effect APIs is valid.

Both catch and finally clauses are covered. Model resource acquisition and release with Effect's scoped resource APIs so cleanup also runs on cancellation.

## no-throw

Represent expected failures with `Effect.fail` and a tagged failure type. Callers must handle the resulting error channel or propagate it. Keep success and failure payloads serializable when crossing Convex's transport boundary.

SvelteKit `error()` and `redirect()` are framework boundary operations. Invoke them after interpreting the Effect result. Convex transaction rollback requires an exception: the designated Convex adapter translates a typed failure into `ConvexError`. A returned error value does not roll back writes. Keep that exception narrow in ESLint configuration; inline suppression comments are rejected.

## no-error-construction

Define failures with semantic tags and typed payloads, then return them through Effect. A failure such as `MissingMember` is more useful to a caller than a generic `Error` containing prose. Capture exceptions produced by dependencies at the boundary rather than manufacturing built-in exceptions in application code.

The rule checks direct built-in error constructors, calls without `new`, and `globalThis.Error`-style references. It is a syntax guard, not a proof against deliberately aliasing or reflecting on constructors. Typed failure classes remain available.

## no-comments

Use names, types, and small functions to explain behavior. Put rationale, contracts, and operational instructions in the relevant documentation. JavaScript and TypeScript line and block comments, Svelte HTML comments, and comments in Svelte CSS, PostCSS, and SCSS are rejected. Standalone stylesheets are parsed by the stylesheet lint script. Comment-like text inside strings remains valid. Use a supported style language so the parser can inspect its comments.

Keep generators and installed shadcn component source under their narrowly configured exclusions. Exclusions exist for generated or upstream-owned content; place authored feature logic outside those paths. Change an exact configuration entry when a framework contract requires an exception.

## prefer-shadcn-select

Import `* as Select` from `#lib/components/ui/select/index.js`. Compose `Select.Root`, `Select.Trigger`, `Select.Content`, and `Select.Item`, following the installed components' types. Preserve the accessible label, selected value, disabled state, form name, placeholder, and change handling. Use the shared shadcn label component where appropriate.

A native `<select>` cannot be rewritten safely by renaming tags: its value binding, options, keyboard interaction, and form submission must be migrated together. Check the current [shadcn-svelte Select documentation](https://www.shadcn-svelte.com/docs/components/select) before changing the control.

For other controls, check shadcn-svelte first, compose its components next, and build a custom component only when the available primitives cannot satisfy the behavior. Semantic headings, paragraphs, forms, and layout elements remain ordinary HTML.

## prefer-shadcn-command

Search with suggestions uses shadcn-svelte's Command. A person picker that opens from a field is a combobox: Command inside Popover. Feed results from a feature-owned fuzzy matcher and turn Command's own filtering off, so ranking, tone-insensitive Hmong matching and spelling variants come from one place. A native `<datalist>` cannot rank, highlight or explain which recorded name matched.

Add the Command and Popover components with the shadcn-svelte CLI if they are absent. Check the current [Command](https://www.shadcn-svelte.com/docs/components/command) and [Combobox](https://www.shadcn-svelte.com/docs/components/combobox) documentation first.

## no-conditional-field

Form fields and live regions stay mounted. When a field or message appears through `{#if}`, controls after it can move, and the next click or tap can land on the wrong control. Live regions also need to exist in the DOM before their text updates, so the rule applies to live regions anywhere in a component (including page-level status banners outside a form). The rule rejects these inside an `{#if}`, `{:else}` or `{#each}…{:else}` branch:

- a native `input` (excluding `type="hidden"`), `select` or `textarea`, also through `<svelte:element this="…">` with a static tag;
- a live region on an HTML element or Svelte component: `role` containing `alert`, `status` or `log` (also as a literal expression or conditional between literals), or `aria-live` other than `off`;
- an interactive shared shadcn-svelte field export imported from `components/ui/` (`input`, `input-otp`, `textarea`, `select`, `checkbox`, `radio-group` or `switch`, including `Select.Root`, `Select.Trigger`, `Input.Input`, `RadioGroup.Item` and `InputOTP.Slot`; non-interactive subparts such as `Select.Separator` are allowed).

A `<form>` or `<dialog>` between the branch and the field ends the check, so it is acceptable to open a whole form conditionally. A conditional field inside that form is still rejected.

- When a field does not apply, keep it mounted, set `disabled` and clear its value. Example: "Until" in a partnership that is still together.
- Keep the message element present and reserve its height, for example with `min-height: 1lh`. Change only its text.
- When an empty value can carry the meaning, use it instead of a toggle that reveals another field. Example: an empty "Year died" means living.
- For a step-by-step form, open each step as its own `<form>`.

The rule is a tripwire for the common mistake, not proof of a stable layout. It reads one file. It does not see fields inside other components, snippets rendered conditionally, `{#await}` or `{#key}` blocks, dynamic roles, or CSS that hides, shows or resizes content. Lists of fields in `{#each}` are allowed. The layout-stability check in [verify-hmongtree](../../.agents/skills/verify-hmongtree/SKILL.md#layout-stability) measures the rendered form for each action; its limits are listed there.

## no-meta-copy

Interface text names things, gives values and labels actions. It does not narrate the interface. The rule rejects three known shapes in Svelte markup and in string literals under `src/`:

- Text that explains what the interface shows: "Labels show how each person is related to Chue", "Colours show which marriage…". Delete it. If a mark has a real meaning that people cannot infer, give it a short legend entry ("Ended by death or divorce") or an accessible name.
- Instructions for obvious actions: "Click here to…", "Here you can…". Name the control by what it does.
- Notes that announce an order: "All children, oldest first", "Sorted by…". Show order with structure: an ordered list, numbers or position. Use a plain heading ("Children").

The pattern list is a tripwire for repeats, not a definition of good copy. Wording it does not catch still goes through the copy check in [ui-review.md](ui-review.md). Code identifiers and single words are not checked. Tests are excluded.

## Control-flow depth

Keep at most two nested control-flow blocks within a function. Return early for rejected inputs and exhausted cases. Extract a function when a nested operation has a meaningful name and contract. Svelte template hierarchy is separate from control-flow depth; use readable component boundaries instead of flattening semantic markup to satisfy a code metric.

## Type safety

Preserve sound inference. Give unknown external data an `unknown` type and parse it at the system boundary. Derive Convex types from its schema and generated API. Replace unsafe values and operations with validated types rather than an assertion that conceals uncertainty. Explicit `any` and unsafe assignment, calls, member access, arguments, and returns fail lint.

Type-aware rules require a file to belong to the appropriate TypeScript project. Fix project inclusion or parser configuration when that contract is missing; do not weaken the application rules to silence a configuration failure.
