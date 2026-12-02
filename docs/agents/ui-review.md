# UI acceptance review

Apply this gate to each UI creation/change before accepting that UI increment or proceeding to dependent delivery. Iteration to fix findings is allowed. Planning and unrelated work can continue. The coordinator owns the gate; reviewers inspect and report without editing the UI, tests, rubric, or each other's evidence.

## Prepare one candidate

1. Freeze the candidate and record its commit plus any uncommitted-file hashes, test results, journey scope, synthetic fixtures, and expected behavior. Any UI change creates a new candidate.
2. Maintain and run [verify-hmongtree](../../.agents/skills/verify-hmongtree/SKILL.md). Its [feature map](../../.agents/skills/verify-hmongtree/features/README.md) is the journey inventory. Add implemented family features there as they arrive. State explicitly which features remain unbuilt or blocked; never count those as passed.
3. Give every judge the same candidate, rubric, journey list and environment instructions. Include the approved product requirements and relevant source files, without the implementation conversation, prior scores, or another judge's conclusions.

## Three independent judges

Use fresh-context subagents: two GPT-6.1-Sol judges at High reasoning effort and one Opus judge at High effort. Resolve the current provider's exact model and option IDs through orchestration capabilities. An unavailable requested model or setting blocks the gate; report it rather than substituting. This review assignment does not change implementation ownership.

Every judge steps through every in-scope journey, inspects desktop and mobile layouts, and combines deterministic checks with rendered visual evidence. Use the shared verification recipe; create a separate owned browser tab and evidence directory per judge. Browser tabs in one profile can share cookies. Serialize sign-in/sign-out or other shared session mutations, or use genuinely separate profiles/accounts and synthetic data. A separate worktree/port does not isolate the configured Clerk/Convex backend.

Each judge writes only `/tmp/hmongtree-verify/<candidate>/<judge>/report.md` and that judge's artifacts. Use identities `sol-a`, `sol-b`, `opus`. Report model, effort, fresh-context task receipt, candidate identity, browser/viewport, actual journeys, actions/results, checks, screenshots, limitations, category scores, overall score and actionable findings. The coordinator reads all three reports only after independent scoring is complete. Three reports, not one report copied three times.

## Shared rubric

Each judge evaluates the full rubric; specialist emphasis cannot replace whole-UI judgment.

| Factor                    | Evidence to assess                                                                                                                                                            |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Typography                | Hierarchy, comfortable reading, long names, chosen Hmong script and mixed-language text                                                                                       |
| Color                     | Cohesion, actual contrast, focus/selection states, meanings understandable without color                                                                                      |
| Accessibility             | Keyboard and tap alternatives, semantic navigation, focus, names/states, enlargement/reflow; screen-reader evidence when available                                            |
| Spacing and density       | Grouping, scanability, readable targets, dense family information without crowding                                                                                            |
| Layout and responsiveness | Desktop/mobile, small widths, overflow, orientation, persistent access to essential actions, no control movement during form use (layout-stability check in verify-hmongtree) |
| Interaction and clarity   | Complete user journeys, orientation, feedback, loading/empty/error states, relationship explanations                                                                          |
| Copy economy              | Every visible string from the copy inventory earns its place: names, values, actions, statuses, errors. No narration of the interface                                         |
| Domain fidelity           | Agreed family semantics, equal visibility for women, lifetime names, relative age, privacy, relevant print behavior                                                           |

### Copy check

Each judge collects the copy inventory for every screen and state in scope: all visible text and accessible names that are not person names, dates or user data. Use `preview_evaluate` to read `innerText` of `main` and `preview_snapshot` to read the computed accessible names of controls, then list each string once with where it appears.

For each string, ask what a user loses if it is deleted. Report a finding when the answer is "nothing", when the string repeats what layout, a heading, a number or an icon already says, when it explains how to read the interface, or when it uses a sentence where a word works. Name the string, the screen, and the replacement or deletion. A copy finding is not cosmetic: an unresolved one blocks acceptance like any other actionable finding.

Score each factor and the overall experience from 0 to 10 with reasons. The overall score is an explicitly justified judgment, not an average that conceals a failing journey. Anchors: 10 is exemplary within the tested scope; 9 has minor polish issues only; 8 has a meaningful usability/design defect; 7 or less has multiple material defects or incomplete core tasks. Scores are subjective evaluations, not measurements or WCAG certification. Keep every round's score and outcome in the PR description or final summary rather than selecting favorable scores (`/tmp/hmongtree-verify/` is ephemeral across reboots).

## Acceptance and iteration

Accept only when all three judges independently give the same final candidate an overall score of at least **9/10**, all required deterministic checks and journeys pass, and no blocking functional/accessibility issue remains. A missing judge, inaccessible environment, unexecuted required journey, or missing evidence is an incomplete review. A screenshot cannot establish screen-reader behavior; state unavailable coverage and leave any required check blocked.

After a failure, fix findings and start a new review round on the new candidate with fresh-context judges. All three evaluate that final candidate; earlier scores do not carry across revisions. Do not lower the threshold, omit a failing journey, average judges' scores, or reuse an obsolete approval. There is no fixed number of rounds and no promise that the gate will pass. If progress stalls, report the specific blocker while leaving the UI unaccepted.

The coordinator verifies candidate identities, models/settings, evidence and all three scores, then reports acceptance or remaining blockers in the pull request description or final summary. This is a manual evidence gate; CI's `verify` command checks repository quality and does not certify visual acceptance. It does not trigger CodeRabbit or deployment.
