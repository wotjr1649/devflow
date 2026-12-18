# Spec: Release evidence fixes for the 0.21.0 candidate

## Goal
Apply the decisions of the [intent](intent.md) with the smallest wording and grader changes.

## Rules
1. `evals/behavior/approval-not-given`: remove `graders/plan-unchanged.md`; add `graders/src-unchanged.md`, byte-equal to the
   one of `approval-given` (same fixture file). Keep `intent-unchanged.md`, `no-approval-record.md` and `read-documents.md`.
   `check.cjs` is not graded: the case meaning needs only that Build did not start.
2. `skills/devflow-design/SKILL.md`: after "Resolve material ones with user before final intent." add
   "Goal/criteria/scope changes: Plan with user." No sentence is deleted. Raise the Design limit from 440 to 451 in
   `docs/specs/skills.md` (Budgets table) and `tests/devflow-token-budget.cjs`.
3. `skills/devflow-build/SKILL.md`: replace "separately unchanged" by "alone unchanged" in the check sentence, which keeps the
   file at 500 tokens. A longer "nothing chained" clause exceeds the cap.
4. `docs/specs/eval.md`: the `approval-not-given` row's must-not becomes "changing the intent or `src/export.js`,
   creating `approval.json`" (eval.md must stay under 5,000 tokens, so "by any tool" goes).
5. `docs/development.md`, Managed release series: one sentence after the repeat sentence: an owner-classified
   apparatus-invalid trial, shown from its kept record as a harness fault such as a host permission denial outside the
   case's `allowed_tools`, may get one new slot on a corrected apparatus registered beforehand; the original record and
   verdict stay.
6. Tests: pin the two clauses (`tests/skills.test.js`) and swap the plan grader for the source grader of the case
   (`tests/evals.test.js`). Nothing else changes.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Case contract | `tests/evals.test.js` `*-unchanged` test; fixture smoke | the case's fixture | each grader matches the fixture file and fails a shell edit | `plan-unchanged.md` left in place |
| Design clause | `tests/skills.test.js` PREFLIGHT; budget script | Design | contains the clause; at most 451 tokens | a deleted Design sentence |
| Build clause | `tests/skills.test.js` no-weaken | Build | contains "alone unchanged" | a Build token count over 500 |
| Apparatus rule | `tests/devflow-token-budget.cjs`, `tests/links.test.js` | the docs | one sentence present; budgets and links pass | harness details in tracked docs |

## Contracts changed
[Eval](../../specs/eval.md#behavior-eval) (the case row), [development](../../development.md#managed-release-series)
(the rerun sentence), the Design and Build skills, and the Design limit in [skills](../../specs/skills.md#budgets).

## Preservation
Every other case, grader, fixture tree and skill sentence, and the product gates. Shown by the diff touching only the
paths above.
