# Plan: Name the supported models and when each is measured

## Goal

Put the [spec](spec.md)'s model table and trigger rows into the eval contract and the README.

## Files and order

1. `docs/specs/eval.md`: `## Models` and its contents link (rule 1); the two When to run rows (rules 2 and 3); the
   routing check's last-measured line (rule 4).
2. `README.md`: the Models bullet (rule 5).
3. `docs/design/current-decisions.md`: the behavior-run sentence and the held-out evals bullet (rules 6 and 7);
   `docs/specs/eval.md`: the Behavior eval bullet (rule 7).
4. `tests/evals.test.js`: the test named in the spec, and the #444 test's expectation (rule 6).

## Git

Base `origin/main` (dcdacfc), branch `change/i427-models`, worktree outside the main checkout.

## Inputs and conditions

Node 22 or later and Git; no model calls.

## Commands and expected assertions

- `node --test tests/evals.test.js tests/links.test.js`: all pass, the new test included; the new test fails on the
  base `eval.md`.
- `node --test --test-timeout=120000 tests/*.test.js`: 0 failures.
- `node tests/devflow-token-budget.cjs`: exit 0.

## CI

The 9 test jobs on the PR; Linux and macOS on Node 22 and 24 are required.

## Risks

- A status overstates evidence: each row cites its record, and the review checks every figure against #427 and the
  release records. Undo: revert the merge.
- Rewording drops a trigger: the review compares the two rows before and after; the other rows stay word for word.

## Dependencies

None.

## Evidence links

None.

## Decided

- Supported main models, behavior runs on Sonnet only when gate meaning changes, no behavior rerun on a model change,
  delegates listed with evidence only: the owner, chat, 2026-12-12.

## Rejected alternatives

- Opus for the release behavior run: higher cost for cases that test the gate, not the model's coding.
- Stopping behavior runs: earlier runs do not show that changed gate wording is followed.
- Delegate cases in `evals/` now: left to #427's second criterion to keep this change to the contract.
