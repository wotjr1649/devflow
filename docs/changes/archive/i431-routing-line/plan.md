# Plan: Routing line as the supported path to automatic loading

## Goal

Document the measured routing support scope ([spec](spec.md)).

## Files and order

1. Done in 303d181: `evals/routing/requests.json`, `evals/routing/run.cjs` (`--only`), `tests/routing-eval.test.js`.
2. `docs/specs/repository.md`, `docs/specs/workflow.md`, `docs/specs/eval.md`, `README.md` per spec rules 1-4, and the
   same claim in `docs/specs/skills.md`, `docs/design/overview.md` and `docs/design/current-decisions.md`; extend the
   "format carries the routing line" test, and test the `--only` selection (`selectRequests`).
3. Move this folder to `docs/changes/archive/i431-routing-line/` before merging.

## Git

Base origin/main b35ba8f; branch `change/routing-build-requests`; worktree outside the main checkout.

## Inputs and conditions

Node.js 22 or later; Git 2.45 or later. The measurement artifacts stay local and untracked.

## Commands and expected assertions

- `node --test --test-timeout=120000 tests/routing-eval.test.js`: exit 0.
- `node --test --test-timeout=120000 tests/*.test.js`: exit 0, no failures.
- `node tests/devflow-token-budget.cjs`: exit 0 (no skill file changes expected).

## CI

The 9 test jobs on the PR; the branch must be current with main.

## Risks

Overstating support: the documents name only the measured host and models. Undo by reverting the merge commit.

## Dependencies

None.

## Evidence links

`artifacts/routing-sonnet/`, `artifacts/routing-haiku/` (local, untracked).

## Decided

The owner chose the requirement wording, held hooks and authorized merging after CI and review (2026-12-11).

## Rejected alternatives

- A PreToolUse hook gate: changes the no-hooks contract for a gap the line already closes.
- Recording the measurement only: leaves README promising routing that does not happen.
