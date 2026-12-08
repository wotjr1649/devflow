# Plan: #338 recommended items

## Goal
Add the four recommended practices of [the spec](spec.md) with tests that pin them.

## Files and order
1. `skills/devflow-test/SKILL.md` (R1, R2), `skills/devflow-build/SKILL.md` (R3), `skills/devflow-deploy/SKILL.md` (R2).
2. `docs/specs/orchestration.md` Review (the R2 definition), `docs/specs/hooks.md` (R4) and the `stop_hook_active: true` sequence in `tests/devflow-hook.test.js`.
3. `docs/design/current-decisions.md` "Stage practices" paragraph and `SOURCES.md` ideas row.
4. `tests/skills.test.js`: one test pinning R1-R4, the decision paragraph and the source row, with counterexamples
   (each sentence removed fails it).

No interface, CLI or hook code changes.

## Git
Base `a1d0414` (main after PR #356). Branch `feat/338-review-findings` in the primary checkout; no worktree.

## Inputs and conditions
None beyond the repository.

## Commands and expected assertions
- `node --test --test-timeout=120000 tests/*.test.js`: no failures.
- `node tests/devflow-token-budget.cjs` (after `npm ci --prefix tests --include=dev --ignore-scripts`): exit 0.
- Counterexamples: removing each pinned sentence makes the new test fail.

## CI
The four required checks of `test.yml` on the PR, including the closing-keyword step; the main push run after merge.

## Risks
- A new sentence could restate an existing rule. Limit: each sentence is checked against its stage's text and the
  delegation reference; overlaps are merged or dropped before review.
- No behavior eval runs (owner, 2026-12-08); the effect is judged in real use after release.

## Dependencies
None. The suggested items follow in a second change.

## Evidence links
`.work/devflow/i338/` ledger notes.

## Decided
- 2026-12-06, the owner: all recommended and suggested concepts, none of the not-recommended ones.
- 2026-12-08, the owner: no paid evals; conditional items are out of #338; criterion 4 becomes tests plus independent
  review against the #332 rubric; two PRs, recommended then suggested.

## Rejected alternatives
- Reading `stop_hook_active` in the Stop hook: the per-task count already bounds continuation on both hosts, and Codex
  and Claude differ in what the flag means.
- A new record for finding outcomes: the PR body, ledger note or local evidence already holds the review.
- Editing existing stage sentences: T15 pins them; added sentences keep the record of what moved.

Results go to the checkpoint or the evidence record, never here.
