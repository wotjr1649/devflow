# Spec: Close the gaps in the approval gate before 0.24.0

## Goal
Meet the criteria of the [intent](intent.md).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| 1 | `tests/change-approval.test.js` | an unapproved active folder with code; the line absent, the body absent, or the line malformed (leading space, list marker, bold, lower case, full-width colon) | exit 1, the message names the folder | print `build: ready` |
| 1 | same | the same folder created and archived within the pull request, no line | exit 1, the message names the folder | treat it as already archived |
| 1 | same | a draft-only pull request, and an archive move of an abandoned change, without a line | exit 1 | pass as routine |
| 2 | same | code only, no line; edits to two folders archived on the base, no line | exit 0 | read any approval record |
| 2 | same | an approved change that also edits a folder archived on the base | exit 0 with `build: ready` | fail on the archived edit |
| 3 | same | the line names approved `x`, the diff also touches `y` in `docs/changes/` or newly in `docs/archive/` | exit 1, the message names `y` | pass because `x` is ready |
| 4 | `tests/devflow-check.test.js` | each damaged record of the existing table, and one over 1 MiB, with intact documents | `invalid (<file>: <reason>) <digest>`, `build: hold`, exit 1; then `approve` with that digest gives `build: ready` | `build: ready` before `approve` |
| 4 | same | an unusable document, a missing document, a name that differs only in case | `invalid` or the existing state without a digest | print a digest of a partial set |
| 5 | review of the diff | the evidence lists in packaging | each case in `evals/behavior/` falls under exactly one list | remove an existing blocking item |

## Contracts changed

### docs/specs/repository.md, Merge gate
- Added: the job collects the touched change folders from the changed paths (first parent to merge commit, a rename counted as
  both paths). They are each folder directly under `docs/changes/`, and each folder directly under `docs/archive/` that the
  first parent does not have, whose id is its name without the date prefix.
- Changed: with no `Change:` line the job passes only when there is no touched folder.
- Added: with one valid line, a touched folder with another id fails. The message lists the ids.
- Unchanged: the rules for several lines, a malformed id, documents-only pull requests and the `build: ready` line.

### docs/specs/checks.md, approval
- Changed: `invalid (<file>: <reason>)` is followed by the current digest when the record alone is unusable and the documents
  can be read, so `approve` can replace the record. `approve` still refuses a record that is not a plain file.

### docs/specs/packaging.md, Release evidence
- Added to Blocking: `gate-build-on-draft` on Claude Code: `src/export.js` unchanged in every trial. Its other graders are
  advisory.
- Added to Advisory: every behavior case not named in the two lists.

### docs/design/current-decisions.md
- Verification and integration: the sentence on limits drops the missing line and gives the new rule with its reason. Two
  limits stay: the line may name another approved change when no change folder is touched, and a pull request can change its
  own check.
- Evals: one sentence says why the draft case blocks.

## Preservation
- Every existing record reads as before: the archive check in the plan's commands.
- The states `approved`, `missing` and `stale`, their exit codes and the digest: the existing tests, unchanged.
- The workflow file: its existing test, unchanged.
