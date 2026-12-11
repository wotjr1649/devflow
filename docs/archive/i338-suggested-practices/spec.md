# Spec: plan questions, plan self-check, criteria limits, reuse, impact, observation, finding detail and cited diagnosis (#338, suggested items)

## Goal
The Plan, Design, Test, Deploy and Maintain stage skills and the Design templates gain the eight practices the #338
analysis suggested. The Issue body (#338) owns the intent and acceptance criteria; the [plan](plan.md) owns files, order
and proof. The recommended items shipped in [i338-review-findings](../i338-review-findings/spec.md).

## Rules

### S1. Plan start (Plan, Clarify)
Appended to the Clarify section of `skills/devflow-plan/SKILL.md`:

> Read the repository and its records for technical facts before asking, and ask only about decisions that change
> what is built. Take business rules and product constraints from the user or an approved intent or spec, not from
> code.

"Reason first" is already covered by Clarify's "Explain what each changes", so it adds no sentence.

### S2. Plan self-check (Design)
After "Before approval, reconcile intent, spec and plan with owning contracts; ..." in `skills/devflow-design/SKILL.md`:

> Then check the plan against the spec: each rule and criterion has a task and an assertion, names agree across
> tasks, and the plan gives interfaces and assertions, not code bodies.

### S3. Criteria limits (spec template)
`skills/devflow-design/assets/spec.md`: the criteria table gains a `Must not` column, and a guidance line follows it:

> | Criterion | Test | Input | Expected | Must not |
> <Each criterion names an observable result; a word such as "correctly" or "securely" names the check that shows it.>

Change folders written before this change keep their four columns; the template applies to new specs.

### S4. Reuse first (Design)
After "Material design choices: compare viable alternatives with trade-offs and a recommendation.":

> Before designing new code, search the repository and its installed dependencies for an existing helper, pattern
> or tool, and record what is reused or why not.

The search is local: the repository and what it already installs. No external research step is added.

### S5. Planned versus actual impact, and undoing (Test and plan template)
Appended to the Review section of `skills/devflow-test/SKILL.md`:

> Compare the diff with the plan's files and contracts; a change outside them is a finding.

`skills/devflow-design/assets/plan.md` Risks guidance becomes "<What could go wrong, how the plan limits it, and how to
undo the change; name effects that cannot be undone.>"

### S6. Observation window (Deploy)
After "A deployment needs its artifact, environment, health check and rollback." in `skills/devflow-deploy/SKILL.md`:

> A deployment also names an observation window, the signals it watches and their normal values; a regression in
> that window goes to Maintain.

Monitoring stays the project's; devflow names the window and routes a regression.

### S7. Finding detail (Test)
Appended to the Review section of `skills/devflow-test/SKILL.md`, after the same-context sentence:

> Give each finding its file and line and a failure scenario (input, state, outcome), checked against callers and
> tests; merge repeats, and label a finding that lacks them uncertain instead of dropping it.

It extends "each with location, impact, proof and limits" with the line, the scenario and the context check; an
uncertain finding stays visible, so a real blocker is not filtered out.

### S8. Cited diagnosis (Maintain)
After "Bind signals to affected revisions/artifacts; separate observation from diagnosis; propose or reuse a linked
intent." in `skills/devflow-maintain/SKILL.md`:

> Cite each claim to its record (path:line, or a command and its output); a claim without one is a hypothesis.
> Redact secrets and private data in quoted records.

Every rule above is added text, except the two template placeholders, which carry no rule; existing stage sentences
stay byte for byte (T15).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Suggested practices sit in their stage skills and templates, each pinned by a test (Issue criterion 1, suggested part) | `tests/skills.test.js` "stage skills and templates carry the #338 suggested practices" | the Plan, Design, Test, Deploy and Maintain stage skills; the spec and plan templates | each S1-S8 sentence once, in its section; the `Must not` column and its row placeholder, both guidance lines | change an existing stage sentence |
| Adopted ideas, rejected alternatives and sources are recorded (Issue criterion 2, suggested part) | `tests/skills.test.js` (same test) | `docs/design/current-decisions.md`, `SOURCES.md` | the #338 suggested paragraph, all five alternatives and every cited source path | copy source text |
| Budgets hold | `node tests/devflow-token-budget.cjs` | the stage skills | every unit within its cap | touch the entry skill |

## Contracts changed
- `skills/devflow-plan/SKILL.md`, `skills/devflow-design/SKILL.md`, `skills/devflow-test/SKILL.md`,
  `skills/devflow-deploy/SKILL.md`, `skills/devflow-maintain/SKILL.md`: S1, S2, S4-S8.
- `skills/devflow-design/assets/spec.md` and `plan.md`: S3 and S5's template part.
- `docs/design/current-decisions.md` "Stage practices": the #338 suggested choice, alternatives and revisit conditions.
- `SOURCES.md`: an ideas row for the #338 suggested items.

## Preservation
Every existing stage sentence stays byte for byte (T15 and the #319 test). The entry skill and delegation reference do
not change. No CLI, hook or test behavior changes.
