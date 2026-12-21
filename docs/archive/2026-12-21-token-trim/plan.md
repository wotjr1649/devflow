# Plan: Trim duplicated devflow skill text

## Goal
Deliver the [spec](spec.md) in one pull request.

## Files and order
1. Tests first: update the pinned expectations of spec rule 5 and add the survivor assertion; they fail on the base.
2. `skills/devflow/core.md` and `hooks/core.json` (regenerated).
3. `skills/devflow/SKILL.md` Helper.
4. Stage skills: References of Build, Test, Maintain; the six sentences.
5. `docs/specs/skills.md` (and `docs/specs/workflow.md` if it restates removed text).
6. Token measurement against the spec targets.

## Git
Base `origin/main` after #531 merges (now `17aa0c29`), branch `change/token-trim`, worktree `.work/worktrees/token-trim`; rebase onto the #531 merge before the paid run.

## Inputs and conditions
Paid evals need the owner's authenticated host; Node 25 or later for the shell harness.

## Commands and expected assertions
- `node --test tests/*.test.js`: pass.
- `node tests/devflow-token-budget.cjs`: within limits and targets.
- env-files: the step 3 cases (`gate-build-on-draft`, two `target-ask` cases, `gate-default-branch-hold`, `gate-small-change-natural`, `approval-not-given`), three trials each, `claude-sonnet-5-5`.
- `node evals/shell/run.cjs --plugin-dir . --out <dir> --max-cost <usd>` for the five shell cases, three trials each; a failing case is rerun on `main` with the same guard for comparison, recording the `main` SHA and guard revision; failures are compared per grader and cause as intent AC7 says. Total ceiling 4 USD.

## CI
The six test jobs; the four required ones gate the merge.

## Risks
- A dropped Working rule changes behavior where a host default was weaker than assumed; the paid cases and review watch routing, gates and edits. Undo: revert the merge.
- Implementers receive the shorter Working rules in delegation briefs.

## Dependencies
#531 merged first.

## Evidence links
None.

## Decided
- Owner choices recorded in the intent.

## Rejected alternatives
- Removing entry reference links (Design and Deploy reach delegation and approval only through the entry).
- Moving Working rules to the entry (owner kept them in the core).
- Moving the entry's Reports and shared work to a reference (owner kept it).

Results go to the PR body or the report, never here.
