# Plan: report every approval and contract drift at once (#362)

## Goal
Make the approval check report all drift, as [the spec](spec.md) sets out, with a test for several problems.

## Files and order
1. Test first: new cases in `tests/devflow-change-check.test.js` for the spec's acceptance rows (joined reason in
   `build` and `test`, `design` with two contracts, an invalid entry before a changed one, a repeated path); they fail
   before the change.
2. `bin/devflow-state`: `approvalProblem` collects problems, drops repeats and returns them joined by `; `, or `null`.
3. `docs/specs/assigned-changes.md`: R2.

## Git
Base `7a0f908` (main after PR #361). Branch `feat/362-report-all-approval-drift` in the primary checkout; no worktree.

## Inputs and conditions
Drift seen on 2026-12-08 in another repository's assignment (three approvals and one contract), read-only.

## Commands and expected assertions
- `node --test tests/devflow-change-check.test.js`: the new case fails before step 2 and passes after.
- `node --test --test-timeout=120000 tests/*.test.js`: no failures.
- `node tests/devflow-token-budget.cjs`: exit 0.

## CI
The required checks of `test.yml` on the PR; the main push run after merge.

## Risks
- A consumer matching the exact reason sees a longer string when several items drift. Limit: one item keeps the
  current string; the reason is prose for the operator. Undo: revert the merge commit.

## Dependencies
None.

## Evidence links
`.work/devflow/i362/` ledger notes.

## Decided
- 2026-12-08, the owner: report all drift at once; the split procedure already exists and is out of scope.

## Review
- 2026-12-08 adversarial design review (independent subagent, read-only, c8c5dc0): no blocking defect; the audit
  limit, `design` scope, repeats and invalid-entry order were made explicit and given tests.

## Rejected alternatives
- A new `stale` list field: no consumer reads one yet, and the reason already names each item.
- A Design skill pointer to re-baselining: the observed project found the procedure without it.

Results go to the checkpoint or the evidence record, never here.
