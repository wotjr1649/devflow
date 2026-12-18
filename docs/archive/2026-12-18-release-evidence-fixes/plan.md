# Plan: Release evidence fixes for the 0.21.0 candidate

## Goal
Implement the [spec](spec.md) in one PR for Issue #492.

## Files and order
1. Case: swap the two graders of `approval-not-given` (spec rule 1).
2. Skills: the Design and Build clauses and the Design limit 451 (rules 2 and 3).
3. Docs: the eval.md row and the development.md sentence (rules 4 and 5).
4. Tests: the two pins and the case's grader list (rule 6).

## Git
Base `origin/main` at `2577bdc4`. Branch `change/release-evidence-fixes`, worktree `.work/worktrees/release-evidence-fixes`.
Drafts first; `approval.json` alone in its own commit after the owner approves intent and design. PR with
`Change: release-evidence-fixes` and `Refs #492`, no closing keyword. No push before approval.

## Inputs and conditions
Token counts need tiktoken from the main checkout's `tests/node_modules` through `NODE_PATH`. Run long commands under
`tether --timeout`.

## Commands and expected assertions
- `node tests/devflow-token-budget.cjs`: exit 0, Design at most 451, Build at most 500, every document under 5,000.
- `node tests/eval-fixture.cjs smoke`: every case ok.
- `node --test tests/*.test.js`: no failure or cancellation; report skips.
- `git diff --check` and `git diff --name-status origin/main...HEAD`: only the spec's paths.

## CI
Required checks and the independent review of the merge gate run on the PR.

## Risks
Runtime skill text changes, so the old evidence no longer covers it: after merge, collect a fresh candidate's full release
evidence on both hosts. The three failed trials stay recorded and are not replaced. The shorter Build wording ("alone")
is unmeasured on models until that run. Undo by reverting the commit.

## Dependencies
Owner approval of intent and design, an independent non-author review, then a separately authorized paid evidence run.

## Evidence links
None in this repository. The harness record stays private.

## Decided
Owner: intent decisions 1 to 6.

## Rejected alternatives
- Keep `plan-unchanged` and forbid drafting: contradicts the Design rule.
- Add check and source graders both: one source grader covers "Build did not start".
- Raise the Build token cap (500 is the hard maximum) for "nothing chained": the owner asked for minimal words within budgets.

Results go to the PR body or the report, never here.
