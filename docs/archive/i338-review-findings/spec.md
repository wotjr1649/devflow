# Spec: review findings, same-context reviews, failing-test-first fixes and the Stop flag (#338, recommended items)

## Goal
The Test, Build and Deploy stage skills gain four practices the #338 analysis recommended, and the Stop hook's
`stop_hook_active` handling gets a test and a stated reason. The Issue body (#338) owns the intent and acceptance
criteria; the [plan](plan.md) owns files, order and proof. The suggested items follow in a separate change.

## Rules

### R1. Review findings (Test)
A new `## Findings` section at the end of `skills/devflow-test/SKILL.md`:

> Check each finding against the code before acting on it. Then fix it, refute it with evidence the reviewer can read,
> or defer it with a reason (a follow-up Issue only when the user decides the deferral), and record that outcome with the
> review evidence: the PR body, ledger note or local evidence. Take a dispute about criteria, trust or data to the user
> instead of settling it. Reopen a settled finding only on new evidence.

The review evidence is where the review is already recorded, so no new record is added; the follow-up clause repeats
the existing rule that follow-up Issues are only for deferrals the user decides. The dispute rule keeps decisions the user owns with the user; the last sentence stops review rounds
from cycling over settled points.

### R2. Same-context reviews (Test and Deploy)
Appended to the Review section of `skills/devflow-test/SKILL.md`:

> A review made in the author's context, the lead's own review in any mode or an agent forked with the author's
> conversation, is same-context: label it so; it never counts as the independent review.

The owning contract, `docs/specs/orchestration.md` Review, gains the same definition after its fresh-context sentence:

> A review in the author's context, the lead's own review in any mode or an agent forked with the author's conversation,
> is same-context: the Test stage skill labels it, and it never stands in for the final review.

The lead's own review in M0 or M1 is same-context, which is why Deploy already requires independent review, M0 included.

Appended to the Readiness section of `skills/devflow-deploy/SKILL.md`:

> A same-context review holds readiness until an independent review exists.

### R3. Failing test first for a defect (Build)
After "New regression assertions must detect the original defect." in `skills/devflow-build/SKILL.md`:

> For a defect, run the reproduction test and record its failure before the fix, then make it pass without editing the
> test, unless recorded evidence shows the test itself is wrong; the review then checks that evidence.

### R4. Stop and `stop_hook_active`
The Stop hook keeps ignoring `stop_hook_active`. A sentence under the hook table in `docs/specs/hooks.md`:

> Stop does not read `stop_hook_active`: the ledger's per-task continue count bounds the continuation whatever the
> host sends, so a host that sets or omits the flag cannot extend it; reopening a task clears the count
> ([ledger](https://github.com/wotjr1649/devflow/blob/e71528802e1fba11a68a6993a647cc536ccef0eb/docs/specs/ledger.md#ledger-keys)).

`tests/devflow-hook.test.js` runs the continuation sequence with `stop_hook_active: true`: two blocks, then a stop that
passes, and a continue count of 2.

No existing sentence changes: every rule above is added text, so the #332 sentence-preservation test (T15) still holds.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected |
|---|---|---|---|
| Recommended practices sit in their stage skills, each pinned by a test (Issue criterion 1, recommended part) | `tests/skills.test.js` "stage skills carry the #338 recommended practices" | the Test, Build and Deploy stage skills | each R1-R3 sentence present once, in its section |
| Stop bounds continuation with `stop_hook_active: true` | `tests/devflow-hook.test.js` | an owned autonomous ledger with an open task, Stop events with `stop_hook_active: true` | block, block, then `''`; `counts['1'].continue` is 2 |
| The reason for ignoring the flag is in the hooks spec | `tests/skills.test.js` (same test) | `docs/specs/hooks.md` | the R4 sentence present |
| Adopted ideas, rejected alternatives and sources are recorded (Issue criterion 3, recommended part) | `tests/skills.test.js` (same test) | `docs/design/current-decisions.md`, `SOURCES.md` | the #338 paragraph and the source row present |
| Budgets hold | `node tests/devflow-token-budget.cjs` | the stage skills | every unit within its cap |

## Contracts changed
- `skills/devflow-test/SKILL.md`, `skills/devflow-build/SKILL.md`, `skills/devflow-deploy/SKILL.md`: R1-R3.
- `docs/specs/hooks.md`: R4.
- `docs/specs/orchestration.md` Review: the same-context definition (R2).
- `docs/design/current-decisions.md` "Stage practices": the #338 choice, alternatives and revisit conditions.
- `SOURCES.md`: an ideas row for #338.

## Preservation
Every existing stage sentence stays byte for byte (T15 and the #319 test). The Stop hook code does not change; the
existing `stop_hook_active: false` tests keep passing. The entry skill does not change, so its 1,000-token cap is
untouched.
