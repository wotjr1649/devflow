# Plan: Run paid evals on defined triggers and keep their raw results outside the work tree

## Goal

Put the [spec](spec.md)'s trigger table and raw-result rule into the eval contract and the development guide.

## Files and order

1. `docs/specs/eval.md`: add `## When to run` (rules 1 to 3) and its contents link; replace the three per-eval lists
   with links; replace "Raw results stay in ignored `artifacts/`" with rule 4.
2. `docs/development.md`: `$evidence` in the eval and routing commands; replace the "Pick the cases" paragraph with a
   link and the sizing example.
3. `docs/specs/workflow.md`: the raw-log rule points devflow's own eval results to `eval.md#running-and-recording`.
   `docs/design/current-decisions.md`: point the Evals choice and the rejected alternative at `eval.md#when-to-run`.
4. `tests/evals.test.js`: the test named in the spec.

## Git

Base `origin/main`, branch `change/eval-triggers`, worktree outside the main checkout.

## Inputs and conditions

Node 22 or later and Git; no model calls.

## Commands and expected assertions

- `node --test tests/evals.test.js tests/links.test.js tests/skills.test.js`: all pass, the new test included.
- The new test fails on the base `eval.md` (it still has "Worth running when").
- `node tests/devflow-token-budget.cjs`: exit 0 (spec documents stay under 5,000 tokens).

## CI

The 9 test jobs on the PR; Linux and macOS on Node 22 and 24 are required.

## Risks

- Rewording drops a trigger the old lists had: the review compares the old lists with the table row by row. Undo:
  revert the merge.
- A path example leaks a local absolute path: the example is relative.

## Dependencies

None.

## Evidence links

None.

## Decided

- Trigger-based paid evals and raw results outside the work tree: the owner, chat, 2026-12-11.

## Rejected alternatives

- Paid evals on every change: about $900 a year at 100 changes for little added signal.
- A full eval on every release: repeats runs whose evidence still holds.
