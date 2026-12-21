# Plan: Read files with the Read tool in the shell harness

## Goal
Deliver the [spec](spec.md) in one pull request.

## Files and order
1. `tests/shell-harness.test.js`: move the allowed `cat` cases to the denied list and add allowed `ls` equivalents; for each denial that uses `cat` to test another rule, add the `ls` variant to the denied list. The moved cases fail on the base.
2. `evals/shell/guard.cjs`: remove the `cat` branch and update the header and path-operand comments.
3. `docs/development.md`: the guard bullet.

## Git
Base `origin/main` at `17aa0c29`, branch `change/shell-guard-read`, worktree `.work/worktrees/shell-guard-read`.

## Inputs and conditions
None beyond the repository.

## Commands and expected assertions
- `node --test tests/*.test.js`: no failure, only the existing platform skips.
- `git diff --check`: clean.

## CI
The six test jobs; the four required ones gate the merge.

## Risks
- A model that relied on `cat` spends a turn on the denial before using Read, as in the #525 base runs. Undo: revert the merge.

## Dependencies
None. The token-trim change measures the shell cases after this one.

## Evidence links
None.

## Decided
- Owner: revert `cat` in the guard rather than change the graders.

## Rejected alternatives
- Graders that accept a Read call or a `cat` command: the plugin eval grader format has no alternatives.
- Removing the read graders: weakens what the cases check.

Results go to the PR body or the report, never here.
