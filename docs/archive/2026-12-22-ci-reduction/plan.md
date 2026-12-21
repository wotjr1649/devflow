# Plan: Windows-first CI with four pull-request jobs

## Goal
Run and require the reduced CI set of the [intent](intent.md).

## Files and order
1. `.github/workflows/test.yml`: the matrix becomes an `include` list chosen by event: a push gets
   `{os: ubuntu-latest, node: 26}`; a pull request or a dispatch gets Windows 24, Windows 26, Linux 26 and macOS 26.
   The closing-keyword step runs on `pull_request` when `matrix.os == 'ubuntu-latest'`; the token-budget step when
   `matrix.os == 'ubuntu-latest'`. Update the header, queue, matrix and token-budget comments to match.
2. `docs/specs/repository.md`: the contract changes below.
3. After the pull request's CI shows AC1 and AC2: save the ruleset JSON, replace only its required checks with the three,
   read it back (AC5), refresh the head and checks, merge with `--match-head-commit`, then confirm main CI (AC3).

## Git
Base `origin/main` eff2513d; branch `change/ci-reduction` in the main checkout.

## Contract changes
`docs/specs/repository.md`:
- Pre-push and CI: CI runs for every pull request into main on Windows with Node 24 and 26, Linux with Node 26 and
  macOS with Node 26, and for every push to main on Linux with Node 26 alone. The Linux job checks the token budget
  and, on pull requests, Issue-closing keywords.
- Server protection: strict passing of three required checks, `test (windows-latest, 24)`, `test (windows-latest, 26)`
  and `test (ubuntu-latest, 26)`. The macOS job is advisory: record its result in the pull request; its failure or
  cancellation does not hold integration and needs no rerun, and a failure that reproduces is tracked separately. The
  sentence that makes Windows advisory goes.

## Inputs and conditions
Local checks on Windows with Node 26. Headroom: `repository.md` is about 2,700 of 5,000 tokens and changes by a few
lines. Ruleset id 25755479.

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures. `node tests/devflow-token-budget.cjs` and
  `git diff --check`: exit 0.
- `rg -n "macos-latest, 24|ubuntu-latest, 24|Linux and macOS on Node" --glob '!docs/archive/**'`: no match (AC4).
- `gh run view <pull request run> --json jobs`: the job names of AC1 and the step conclusions of AC2.
- `gh api repos/<owner>/<repo>/rulesets/25755479` before and after the edit: only `required_status_checks` differs (AC5).
- After the merge, the push run on main: one job, `test (ubuntu-latest, 26)`, success (AC3).

## CI
The old ruleset requires Linux 24 and 26 and macOS 24 and 26; this pull request runs only Linux 26 of them, so it stays
blocked until step 3. `change-approval` checks this folder.

## Risks
- The ruleset API replaces the whole rule list: send the rules as read with only the required checks changed, and
  compare before and after.
- Between the ruleset edit and the merge, other pull requests need the new checks; none is open, and the edit comes
  right before the merge. If the merge then fails, restore the saved ruleset.
- Coverage lost: Linux and macOS on Node 24 (Node 24 stays on Windows). A Windows-only defect now blocks merging.
- Undo: revert through a pull request under the current gate and restore the saved required checks.

## Dependencies
Owner approval of intent and plan; this pull request's CI.

## Evidence links
None in the tree; the ruleset JSON before and after is kept outside the repository.

## Decided
See the intent.

## Rejected alternatives
Keeping macOS 24: the owner chose fewer macOS jobs. Requiring macOS 26: cancelled runners would still hold merges.
Dropping macOS: the owner wants support shown. A test that pins the matrix: the run's job names and the ruleset read
check it directly (AC1, AC5).

Results go to the PR body or the report, never here.
