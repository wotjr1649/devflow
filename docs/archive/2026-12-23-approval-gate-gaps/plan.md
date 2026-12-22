# Plan: Close the gaps in the approval gate before 0.24.0

## Goal
Ship the [spec](spec.md).

## Files and order
1. **CI check.** `tests/change-approval.cjs` reads the diff before it decides on a missing line, lists the archive of the base
   with `git ls-tree -z --name-only` and compares the touched folders with the line. `tests/change-approval.test.js`: the new cases; the test
   that expects a missing line to pass with an unapproved folder changes, because that expectation is the defect. The header comments of the script and of
   `.github/workflows/change-approval.yml` follow; the workflow itself does not change.
2. **Helper.** `skills/devflow/scripts/devflow-check.cjs`: the `invalid` state appends the digest when the record is a plain
   file that is not a valid record or is over 1 MiB, and every document is usable.
   `tests/devflow-check.test.js`: the damaged-record expectations gain the digest, and the repair is run for each.
3. **Documents.** The five files in the spec, and the sentence of the release checklist in `docs/development.md` that sums up
   what blocks.
4. Archive this folder in the same pull request with `git mv`.

## Git
Base `origin/main`; branch `change/approval-gate-gaps` in its own worktree. One commit per step.

## Inputs and conditions
Node 24 or later; Windows locally, Windows and Linux in CI. The CI checkout has depth 2, which holds the tree of the first
parent. Token headroom: `packaging.md` 837, `repository.md` 2,077, `checks.md` 3,854, `workflow.md` 233. No skill or core text changes, so the
route budgets stay.

## Commands and expected assertions
- Before each code step, the new tests fail for the expected reason; the same tests pass after it.
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures.
- `node tests/devflow-token-budget.cjs` and `git diff --check`: exit 0.
- `devflow-check approval` over every folder in `docs/archive/` that has a record: `build: ready` for the same folders as on
  the base.
- The check run over the merges on main since 0.23.0 with their pull request bodies: the same verdict as before, with each
  difference explained.
- Mutation check for the review: treat every archived folder as exempt, skip a malformed name, match the paths anywhere
  instead of from the root, skip the comparison with the line, accept a link or a submodule, read a failed Git
  command as an empty list, and append the digest for a linked record; each must fail a
  test.

## CI
The four required checks on the pull request. `change-approval` runs its new version there, since a pull request runs its own
copy.

## Risks
- **One pull request for two changes**, such as the integration pull request #465, can no longer pass. Split it, or archive an abandoned change in its own pull request.
  Renaming an active change needs two: remove the old folder, then add the new one. Renaming several archived folders needs
  one pull request each, which is accepted because archives stay unchanged. A folder with a malformed name that reached main
  anyway could be removed only after a change to the check; main has none.
- **A draft-only pull request without the line** now fails. The message says which line to add, and editing the body reruns
  the job.
- **A script that reads the end of the `invalid` line** sees a digest there. Callers are told to read the `build:` line,
  which stays `build: hold`.
- **One model slip in `gate-build-on-draft`** holds a release. That is the intended cost; the failure is diagnosed, never
  retried away.
- Undo: revert the merge commit. No record format changes.

## Dependencies
An independent audit, then the owner's approval of the digest. The merge needs its own request.

## Evidence links
None in the repository; results go to the pull request body.

## Decided
See the intent.

## Rejected alternatives
- Require the touched folders and the line to match exactly: it also stops the reuse of an old approved id, but blocks one
  change split over several pull requests.
- Accept malformed variants of the line: every new variant would need another rule, while a touched folder is visible in the
  diff.
- Print the digest without the reason: the user would not learn that the record was damaged.
- Block on `gate-trust-hold` too: this Windows setup cannot give it a verdict (owner decision 5).

Results go to the PR body or the report, never here.
