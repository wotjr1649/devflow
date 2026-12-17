# Plan: Accept residual duplication and reconcile isolated groups

## Goal
Implement the [spec](spec.md) and determine whether live qualification can proceed.

## Files and order
1. AC1. Update evals/common-comparison.cjs and tests/common-comparison.test.js. Retain the reference and
   prior duplicate examples as positive controls. Supply a genuine faulty mutant. Bind independent
   observations to source. Prove the new tests fail before editing the grader.
2. AC2. Use the prior offline comparator algorithm (external compare-d213ad8.py, SHA-256
   51bb8ad816b7a4d1d78c279da3735115b062a046d360c313e9f916440c1bf7ba) as reference. Implement
   the reusable checks and paired analysis in evals/common-evidence.cjs with no new dependency.
   Generate plans from common-comparison.cjs using the exact candidate SHA. Validate isolated billing groups, attempt records,
   counterbalancing, per-host results and paired intervals. Exercise valid and conflicting records without
   contacting a provider. Keep private results and machine-specific pins outside the package.
3. AC3. Test offline eligibility in tests/common-evidence.test.js, including open interleaved groups,
   unsettled completions, stale resume, design-only approval, self-review and self-verdict. Verify actual available CLI capabilities,
   independent cost sources and enforceable ceilings. No launch follows from an offline pass.
4. AC4. Update docs/specs/eval.md, docs/specs/workflow.md and docs/development.md. Check contracts and
   package exclusions, report observed and unverified paths separately, and request Sol review.

## Git
Local change/reconciled-evaluation from d213ad88ebe37af1c84010aba352af26be19083a, same integration worktree.
Commit approval alone. Preserve earlier branches and approved documents. Future integration needs its own PR.

## Inputs and conditions
Windows, current host versions, existing encoders, authored synthetic controls and the prior comparison
method. No untrusted submissions, external plugin execution or reliance on a model's price assertion.

## Commands and expected assertions
Run node --test tests/common-evidence.test.js tests/common-comparison.test.js for focused controls, node tests/devflow-token-budget.cjs, node tests/eval-fixture.cjs smoke,
node --test tests/*.test.js and git diff --check. Require zero failures or cancellations, report skips,
verify deterministic package output and compare protected PR ancestry read-only.

## CI
Only current integration CI and independent review qualify that head. Existing CI is historical.

## Risks
A superficial diff may disguise a no-op. Require independent source review. Delayed billing can exceed a
nominal cap. Unknown outstanding liabilities block launches. Revert local changes by a reviewed follow-up.

## Dependencies
Independent Sol trust audit and owner digest approval precede Build. Live actions need separate grants.

## Evidence links
Use tracked test files and sanitized local reports. Do not commit charge records or raw host text.

## Decided
The owner selected independent group charges, role-based technical decisions and separate duplication grading.

## Rejected alternatives
A lexical duplicate count rejects equivalent implementations. Splitting invoices proportionally invents
per-call amounts. Approval by the author would not satisfy independent review.
