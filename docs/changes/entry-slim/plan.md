# Plan: A shorter entry and stage text, with the flow defects found in it fixed

## Goal
Ship the [spec](spec.md).

## Files and order
1. **Skills.** `skills/devflow/SKILL.md`, `skills/devflow-plan/SKILL.md`, `skills/devflow-design/SKILL.md` and its `assets/plan.md`, `skills/devflow-test/SKILL.md`, `skills/devflow-deploy/SKILL.md`, `skills/devflow/references/branching.md` and `diagnosis.md`.
2. **Contracts.** The four documents the spec names.
3. **Tests.** `tests/skills.test.js`: the route table, the helper line, the pinned sentences, and the removed sentences with their survivors. `tests/devflow-token-budget.cjs`: the two limits.
4. Archive this folder in the same pull request, with `git mv`.

## Git
Base `origin/main` at `5f856112`, branch `change/entry-slim` in its own worktree.

## Inputs and conditions
Node 24 or later. Token headroom now: `workflow.md` 298, `repository.md` 2,129, `skills.md` 2,661; `current-decisions.md` has no limit. Drafted sizes: entry 680, Plan 616, Design 748, Test 554, Deploy 738, branching 235, diagnosis 160; largest route 1,952 without the delivery header. Routes shrink by 122 (Design) to 161 (Plan).

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures.
- `node tests/devflow-token-budget.cjs`, `git diff --check`: exit 0.
- `git diff --exit-code 5f856112 -- skills/devflow/core.md hooks skills/devflow-build skills/devflow-maintain skills/devflow/references/delegation.md skills/devflow/scripts`: exit 0.
- The AC4 script: the verdicts in the spec.

## CI
The three required test jobs and `change-approval` on the pull request.

## Risks
- **Shorter wording changes what a model does.** Only a paid run shows it. The 0.24.0 release run covers these files; until then the pull request names the changed sentences as unmeasured.
- **One line with `<stage>` instead of full paths** may be misread. Release 0.23.0 shipped the same form.
- **A pull request on the same base that is stacked on the candidate still holds.** Its commits would otherwise merge unseen; changing its base to the candidate's branch makes it a stack.
- **A temporary copy costs one more command** at a merge and after an edit. It replaces the `git status` check, which ignored and `skip-worktree` files pass.
- Undo: revert the merge commit. No data or record format changes.

## Dependencies
An independent audit of these documents, then the owner's approval.

## Evidence links
None in the repository; results go to the pull request body.

## Decided
See the intent.

## Rejected alternatives
- Move Deploy's rollout rules to a reference: 60 tokens less, but one more file to miss when a rollout or rollback is urgent.
- Return to the 0.23.0 wording: shorter, but fragments that are easy to misread.
- Drop the entry's branch check, which repeats the core: Plan and Design write documents without reading Build, so it is their only reminder.
- Exempt every descendant of the candidate: a candidate cut from the middle of another pull request would merge that one's commits.
- Store file hashes in the record to find the approved copy: a new record format for what one command on a temporary copy shows.

Results go to the PR body or the report, never here.
