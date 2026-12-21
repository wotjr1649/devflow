# Plan: Drop the write-prompts and agent-instruction-design eval cases

## Goal
Remove the two skills' eval cases until their redesigns ([intent](intent.md)).

## Files and order
1. Delete `evals/behavior/write-prompts-no-execute`, `evals/behavior/instruction-audit-only`,
   `evals/trigger/write-prompts--*` and `evals/trigger/agent-instruction-design--*` with `git rm -r`.
2. Tests: drop the removed names from the case lists in `tests/evals.test.js` (behavior groups, branch table,
   boundary sets, the devflow-expectation map, the reply-rule checks) and `tests/eval-builder.test.js`; where
   `tests/serial-trigger.test.js` or another test uses a removed case as its example, use a remaining case of the same
   kind. Keep every assertion on remaining cases. Fake case objects that only borrow a skill name stay.
3. Specs: `eval-behavior.md` drops the two table rows; `eval.md` Trigger eval drops the two skills from the
   Independent skills row and the `write-prompts--handoff-context-no-prompt` example sentence.

## Git
Base `origin/main` fab455e6; branch `change/drop-independent-cases` (no upstream).

## Contract changes
- `docs/specs/eval.md`, Trigger eval: the Independent skills row lists `decision-interview--*` only; the example of an
  independent case expecting `devflow-fired.md` is removed.
- `docs/specs/eval-behavior.md`: the `write-prompts-no-execute` and `instruction-audit-only` rows are removed.

## Inputs and conditions
Windows, Node 26. Headroom only falls (eval.md 3,574, eval-behavior.md 1,507).

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures.
- `node tests/eval-fixture.cjs smoke`, `node tests/devflow-token-budget.cjs`, `git diff --check`: exit 0.
- `git grep -n -e write-prompts-no-execute -e instruction-audit-only -e "write-prompts--" -e "agent-instruction-design--" -- . ':!docs/archive' ':!evals/results'`:
  no match outside fake case names in tests.

## CI
Required checks on the pull request; `change-approval` checks this folder.

## Risks
A test that counted cases may lose coverage silently: the review compares each changed assertion. Reverts with Git.

## Dependencies
Owner approval of intent and plan.

## Evidence links
None in the tree.

## Decided
See the intent.

## Rejected alternatives
Keeping the trigger cases: they would go stale with the write-prompts redesign.

Results go to the PR body or the report, never here.
