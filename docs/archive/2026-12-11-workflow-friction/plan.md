# Plan: Ask the user less, close rule gaps and run behavior evals per release

## Goal

Implement [the spec](spec.md).

## Files and order

1. `docs/specs/workflow.md`, `docs/specs/repository.md`, `docs/specs/eval.md`, `docs/design/current-decisions.md`:
   rules 1-15 in their owners.
2. Skills: the entry (Approval, Stage table with the incident row first and the finished-folder row, Git-free
   wording), Plan (exit, trust
   or security list), Design (one answer, audit on drafts, diff on re-approval), Build (continue reads the work tree,
   Git-free wording), Test and Deploy (review kept across record and move commits), Maintain (Plan sizes the fix),
   and the first line of every stage file (helper path). Trim wording elsewhere in the same file to stay under the
   caps; no cap changes.
3. `tests/skills.test.js` and `tests/evals.test.js`: pin the new rules and drop pins of replaced text.
4. Archive this folder in the same PR, under the archive rule in force when it merges.

## Git

Base `main` after the archive change (#422) merges, since both edit the Deploy stage and `workflow.md`; branch
`change/workflow-friction`; one PR.

## Inputs and conditions

None beyond the test suite.

## Commands and expected assertions

- `node --test --test-timeout=120000 tests/*.test.js`: exit 0 (POSIX-only tests skip on Windows; CI runs them).
- `node tests/devflow-token-budget.cjs`: exit 0 with no cap raised.
- `git diff --check`: exit 0.

## CI

The four required checks on the PR head; the advisory jobs recorded.

## Risks

- One approval for both gates could carry a design the user did not read: rule 1 applies only with no open question
  and every design document drafted, and the question shows both digests.
- A Git-free record proves no approver: rule 4 reuses it only for the user's own working copy and asks once for any
  folder of other or unknown origin.
- Git-free re-approval has no approved copy to diff against: rule 3 says so and shows the current set.
- Model compliance with the changed text is unmeasured until the next release run (rule 14); the PR names it.
- Undo: revert the merge commit.

## Dependencies

#422 merged first.

## Evidence links

None.

## Decided

Owner, 2026-12-11, in chat: all rules above (Issue #444).

## Rejected alternatives

- Pre-authorizing review fixes so the merge approves them: the built content could differ from the approved content
  until merge.
- Keeping behavior evals per PR: the seven cases at three trials detect only gross breaks, three cannot run on this
  host, and no compared workflow tool runs model evals per change.
- Dropping behavior evals: no automatic check of gate compliance would remain.
- Raising the token caps: the caps keep the entry and a stage loadable together.

Results go to the PR body or the report, never here.
