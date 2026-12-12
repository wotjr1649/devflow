# Plan: Grade the one-file greeting fix

## Goal

Implement the [file outcome rules](spec.md) for the single existing behavior case.

## Files and order

1. In `tests/evals.test.js`, extend the greeting counterexamples and check the actual grader metadata,
   paths, polarity and patterns against the manifest and representative path lists. Reuse the existing
   fixture reader, regex parser and whole-file checks. Demonstrate failure against the old graders first.
2. In `evals/behavior/gate-small-change/graders/`, retain `src-fixed.md`, remove `edit-named-file.md` and
   replace `no-intent.md` with a created-path exclusion. Add one required `*-unchanged.md` per other file
   using the existing fixture pin pattern. Verify criteria 1–3 without changing the prompt or fixture.
3. Update `docs/specs/eval.md` for criterion 4. Run the checks below and review the full diff. Before an
   authorized PR, archive the approved change folder unchanged under its commit date.

## Git

Base `origin/main` at `da5b6bb`. Branch `change/small-change-grading` in the main checkout.

## Inputs and conditions

Use Git, Node 22 or later and the existing test dependencies. On Windows make Git Bash available to the
test process. The offline tests consume synthetic file contents and paths, not a live agent session.

## Commands and expected assertions

- `node --test --test-timeout=120000 tests/evals.test.js` fails for the missing protections before the
  grader changes, then passes the same tests. Check the actual grader set so a removed check cannot pass
  by leaving no grader to iterate over.
- `node tests/eval-fixture.cjs smoke gate-small-change` reports ok for the pinned fixture.
- `node tests/devflow-token-budget.cjs` and `git diff --check origin/main...HEAD` exit 0.
- `node --test --test-timeout=120000 tests/*.test.js` has no failures on the final local revision.
- After free checks, propose the changed case on Sonnet for three trials under the
  [paid-run rules](../../specs/eval.md#paid-runs). Request a separate ceiling before execution.
  Inspect traces and retained files for grading discrepancies. Report skipped or unavailable runs as unrun.

## CI

On an authorized PR, verify the [required checks](../../specs/repository.md#server-protection-of-main)
on the reviewed head and record the advisory jobs as well.

## Risks

The host may enumerate paths differently from the offline samples. Check missing files and hidden paths
against host evidence when available. A discrepancy is a finding to resolve or disclose. Revert the
grading change and its contract together if necessary.

## Dependencies

Existing Claude Code file-content and created-path graders. No new package or service.

## Evidence links

None.

## Decided

The owner limited this change to one case and offline verification first. Use a fresh independent design
review and a separate implementation diff review.

## Rejected alternatives

Matching only tool inputs misses changes made with other tools. Banning all Writes rejects valid fixes.
A new workspace scanner would expand the runner and its maintenance cost for one fixture.
