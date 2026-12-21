# Intent: Drop the write-prompts and agent-instruction-design eval cases

Issue: #545

## Problem
write-prompts will be redesigned around the prompt kinds used in development, with its audit removed or changed, and
agent-instruction-design has a redesign planned. Neither is auto-invoked by devflow: a host picks them from their
descriptions. Their current behavior and trigger cases test text that is about to change, and
`write-prompts-no-execute` already fails on a skill defect the redesign owns.

## Outcome
The repository holds no eval case for the two skills; each redesign adds cases for its new description and body.
decision-interview and devflow cases stay.

## Affected users and systems
`evals/behavior/` (2 cases), `evals/trigger/` (14 cases), `tests/evals.test.js`, `tests/eval-builder.test.js`,
`tests/serial-trigger.test.js`, `docs/specs/eval.md`, `docs/specs/eval-behavior.md`.

## Constraints
- Skill bodies and descriptions stay unchanged.
- Remaining cases and their assertions keep their strength; a test that used a removed case as an example uses a
  remaining case of the same kind.
- Historical result files under `evals/results/` and `docs/archive` stay.

## Decisions
Owner (single-select UI, 2026-12-21): remove both behavior cases and all 14 trigger cases now; recreate cases with
each redesign; keep decision-interview cases for its baseline.

## Open questions
None.

## Acceptance criteria
1. No case folder named `write-prompts-no-execute`, `instruction-audit-only`, `write-prompts--*` or
   `agent-instruction-design--*` remains, and no test or spec names one.
2. The eval contract tables list only the remaining cases; the trigger example of a `devflow-fired` independent case
   is removed or replaced by a remaining one.
3. `node --test tests/*.test.js`, `node tests/eval-fixture.cjs smoke`, the budget check and `git diff --check` pass.

## Scope, exclusions, dependencies and permissions
Out of scope: the two skills' text, decision-interview, devflow cases. No paid run: no skill text changes.
