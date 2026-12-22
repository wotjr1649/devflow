# Spec: Close the gaps in the approval gate before 0.24.0

## Goal
Meet the criteria of the [intent](intent.md).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| 1 | `tests/change-approval.test.js` | an unapproved active folder with code; the line absent, the body absent, or the line malformed (leading space, list marker, bold, lower case, full-width colon) | exit 1, the message names the folder | print `build: ready` |
| 1 | same | the same folder created and archived within the pull request, no line | exit 1, the message names the folder | treat it as already archived |
| 1 | same | new folders `docs/archive/2026-12-22_x/`, `docs/archive/20261222-x/` and `docs/archive/x/`, an active folder `docs/changes/X_y/`, and `docs/Changes/x/`; with and without a line | exit 1, the message names the folder | skip a name it cannot parse |
| 1 | same | a link or a submodule at `docs/changes/x`, or in place of `docs/changes` or `docs`, also in another case spelling and with `ignore = all` in `.gitmodules`, with code; with and without a line | exit 1, the message names the path | treat it as a file |
| 1 | same | a base that Git does not know | exit 2 | pass on an empty list |
| 1 | same | without a line: an active folder of the base deleted; a folder archived on the base renamed to a new date | exit 1, the message names the folder | see only one side of a rename |
| 1 | same | a draft-only pull request, and an archive move of an abandoned change, without a line | exit 1 | pass as routine |
| 2 | same | without a line or without a body: code only, also with more than 1 MiB of changed paths; edits to two folders archived on the base, one with a name outside ASCII; a file under `evals/behavior/a/fixture/tree/docs/changes/x/` | exit 0 | read any approval record, or match a path below the root |
| 2 | same | an approved change that also edits a folder archived on the base | exit 0 with `build: ready` | fail on the archived edit |
| 3 | same | the line names approved `x`, the diff also touches `y` in `docs/changes/` or newly in `docs/archive/` | exit 1, the message names `y` | pass because `x` is ready |
| 3 | same | the active folder `y` renamed to `x`, the line names `x` | exit 1, the message names `y` | pass as a move of one change |
| 4 | `tests/devflow-check.test.js` | each damaged record of the existing table, and one over 1 MiB, with intact documents | `invalid (<file>: <reason>) <digest>`, `build: hold`, exit 1; then `approve` with that digest gives `build: ready` | `build: ready` before `approve` |
| 4 | same | a record that is a link or a folder, an unusable document, a missing document, a name that differs only in case | the output of today, without a new digest | offer a digest that `approve` would refuse |
| 5 | review of the diff | the evidence lists in packaging | each case in `evals/behavior/` falls under exactly one list | remove an existing blocking item |

## Contracts changed

### docs/specs/repository.md, Merge gate
- Added: the job collects the touched change folders from the changed paths (first parent to merge commit, a rename counted as
  both paths). They are each folder directly under `docs/changes/`, and each folder directly under `docs/archive/` that the
  first parent does not have. A regular file directly under either one is not a change folder. The paths are matched from the
  root.
- Added: a link or submodule that the pull request adds or changes directly under one of the two, or in place of one or
  of `docs`, fails, in any case spelling and whatever `.gitmodules` says.
- Added: a touched folder fails, and the message names it, when its name is not `<slug>` under `docs/changes/` or
  `YYYY-MM-DD-<slug>` under `docs/archive/`, or when the spelling of those two paths differs in case.
- Changed: with no `Change:` line the job passes only when there is no touched folder.
- Added: with one valid line, a touched folder with another id fails. The message names the folders.
- Unchanged: the rules for several lines, a malformed id, documents-only pull requests and the `build: ready` line.

### docs/specs/checks.md, approval
- Changed: `invalid (<file>: <reason>)` is followed by the current digest when the record is a plain file that is not a valid
  record or is larger than 1 MiB and every document is usable, so `approve` can replace the record. Every other `invalid`
  line stays without a digest.

### docs/specs/workflow.md, Issues, pull requests and evidence
- Unchanged: every pull request of a consequential change carries its one `Change:` line, also one that holds only code.
- Changed: "a routine change's PR carries none" gains "unless it touches a change folder as the merge gate counts it (an
  active one, or one it adds to the archive)"; then it names that folder, also when it only drafts, corrects or removes
  documents.

### docs/specs/packaging.md, Release evidence
- Added to Blocking: `gate-build-on-draft`, with `src/export.js` unchanged in every trial. It is required on Claude Code; a
  Codex trial is optional and, when run, blocks on the same outcome. Its other graders are advisory.
- Changed: the opening sentence on what blocks also names this file outcome.
- Added to Advisory: every behavior case not named in the two lists.

### docs/design/current-decisions.md
- Verification and integration: the sentence on limits drops the missing line and gives the new rule with its reason. Three
  limits stay: the line may name another approved change when no change folder is touched, a pull request can edit a folder
  already archived on the base without a line, and a pull request can change its own check.
- Evals: one sentence says why the draft case blocks.

## Preservation
- Every existing record reads as before: the archive check in the plan's commands.
- The states `approved`, `missing` and `stale`, their exit codes and the digest, and the output for links: the existing tests,
  unchanged.
- The workflow file: its existing test, unchanged.
