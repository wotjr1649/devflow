# Plan: Split the slowest test files for Windows Node 22

## Goal

Run three slow test files from eight files as the [intent](intent.md) states. No spec is needed.

## Files and order

The table pins each case to its declaration line in the files at `a8465856`. A loop counts once per registration
(801 twice, 816 eight times, 348 twice). Every file uses `tests/tmpdir.js`.

| New file | Cases | Original lines |
|---|---:|---|
| `devflow-check.test.js` | 30 | `devflow-check` 123-460, 1273, 1516-1747 |
| `devflow-local.test.js` | 46 | `devflow-check` 476-1202, 1254 |
| `devflow-remote.test.js` | 15 | `devflow-check` 1212-1476 except 1254, 1273 |
| `folder-approval.test.js` | 15 | `folder-approval` 104-293, 488, 505, 694, 707, 726, 782 |
| `approval-history.test.js` | 13 | `folder-approval` 306-472, 650, 657, 672, 683 |
| `approval-pr.test.js` | 3 | `folder-approval` 568, 610, 665 |
| `eval-builder.test.js` | 7 | `eval-fixture` 30, 39, 52, 81, 220, 267, 289 |
| `eval-fixture.test.js` | 8 | `eval-fixture` 99, 117, 144, 164, 196, 254, 307, 323 |

1. Proposed modules `tests/devflow-check-support.cjs`, `tests/folder-approval-support.cjs` and
   `tests/eval-fixture-support.cjs` hold only definitions two or more files of a family use, moved unchanged. Only the
   devflow-check module sets `TEMP`, `TMP`, `TMPDIR` and `LOCALAPPDATA`, removes manifests and exports a getter for
   the live spawn counter, once per test process. Criterion 2.
2. Move each registration with its body, options and skip condition, changing only reads of moved definitions. Update
   the file headers and line 4 of `docs/specs/checks.md`. Criteria 1, 2 and 6.
3. Compare each moved case with its base text, and each file's names, outcomes, skips and diagnostics with the base on
   one host, using the existing negative checks and no new mutations. Criterion 1.
4. Run the commands below and record them in the PR body. Criteria 3 to 5 and 7.

## Git

Base `origin/main` at `a8465856`, branch `change/i457-windows-timeout`, worktree `.work/worktrees/i457-windows-timeout`.

## Inputs and conditions

Git, Bash (Git Bash on Windows), Node 22 or later and the fake `gh` without network. Record host load for every run and
never assume it equal. Compare outcomes within one host because skips depend on the platform.

## Commands and expected assertions

- `git diff --check origin/main...HEAD` and `node tests/devflow-token-budget.cjs` exit 0.
- `node --test --test-timeout=120000 tests/*.test.js` and `sh scripts/verify.sh` exit 0 with 21 files and 276
  registrations. A cancelled file fails the run even when every case reported.
- Windows x64, Node 22.23.5, three complete candidate runs of
  `node --test --test-timeout=120000 --test-concurrency=3 tests/*.test.js` and the default `sh scripts/verify.sh`
  exit 0 with no cancelled file. Record per-file times, cancellations and branches that did not run.
- The completed base run on that host gives the full comparison. A timed-out base is neither retried nor required to
  complete. Compare only the cases it reported and infer no unseen case.
- Node 26, three full pairs at `--test-concurrency=3` in order AB, BA, AB (A original, B split), median B to A duration
  ratio at most 1.05. A timed-out original never stands in for a full timing.

## CI

`.github/workflows/test.yml` runs the matrix on the merge result. Record every job. The four required jobs and the
Windows Node 22 job pass. The base `a8465856` is already reviewed and the independent review covers the diff to the
exact final PR head. Commits that only merge main with the same diff, change `approval.json` or move the change folder
to `docs/archive/` unchanged keep that review valid. The PR body records the reviewed and head SHAs.

## Risks

A case dropped or weakened in the move is caught by the table and task 3. The slowest file may still approach the limit
on Windows Node 22, so the limit and concurrency stay and the change is reassessed. More files add process starts,
which the Node 26 ratio measures. To undo, revert the merge commit through a PR. Nothing is irreversible.

## Dependencies

None.

## Evidence links

None.

## Decided

The owner decided on the full path through PR and CI, keeping every check and limit and removing duplication. The table,
the support modules and the numeric goals are proposed.

## Rejected alternatives

- Raising `--test-timeout` loosens the gate for everyone and hides slow cases.
- Lowering or serializing concurrency changes the gate settings and slows every run.
- A coarser split keeps the slowest cases together, so one cancellation still hides a large group.
- Skipping, filtering, shrinking or optimizing cases changes what the tests prove.
- Copying the preamble or importing one `.test.js` from another duplicates definitions or reruns cases.
