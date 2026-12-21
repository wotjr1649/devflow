# Plan: Restore the lean lines the Ponytail dispositions keep

## Goal
Deliver the [spec](spec.md) in one pull request.

## Files and order
1. `tests/skills.test.js`: pin the restored text; it fails on the base.
2. `skills/devflow/core.md`, then `node scripts/build-core-hook.cjs` for `hooks/core.json`.

## Git
Base `origin/main` at `1c1a5f22`, branch `change/lean-restore`, worktree `.work/worktrees/lean-restore`.

## Inputs and conditions
None.

## Commands and expected assertions
- `node --test tests/*.test.js`: pass.
- `node tests/devflow-token-budget.cjs`: within limits; core at most 484.

## CI
The six test jobs; the four required ones gate the merge.

## Risks
- Every route grows by up to 38 tokens. Undo: revert the merge.

## Dependencies
None. The Ponytail study follows on the merged bytes.

## Evidence links
None.

## Decided
- Owner: restore all four lines; the study settings in the intent.

## Rejected alternatives
- Restoring only the test line: the other three are owner-approved dispositions too.
- Gating this merge on the study: the restoration only returns approved lines, and the study needs the final bytes.

Results go to the PR body or the report, never here.
