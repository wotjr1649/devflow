# Intent: Split the slowest test files for Windows Node 22

Issue: #457

## Problem

The gate command gives each test file 120 seconds. On Windows with Node 22.23.5 the slowest files have reached that
limit. The runner then cancels the file and the command exits 1 even when every case reported. Maintainers on Windows
and the advisory Windows CI jobs are affected. See [#457](https://github.com/wotjr1649/devflow/issues/457).

## Outcome

The 137 registrations of three test files run from eight files. All 276 registrations of the 16 test files stay, now in
21 files, with the same names, outcomes, skips and diagnostics on the same host.

## Affected users and systems

Maintainers and contributors who run the gate, the pre-push hook and CI, which all use the unchanged command. The change
touches test files, test support modules and the test references in `docs/specs/checks.md`.

## Constraints

- Keep inputs, assertions, negative checks, setup, cleanup, the 120 second limit, the concurrency settings and product
  behavior.
- Keep real Git and Bash, the fake `gh`, proofs, CLI success and rejection paths, diagnostics and platform skips.
- New tests do not assert duration.
- Committed text is public English with no local paths, private file contents or raw logs. Results go to the PR body.

## Decisions

The owner decided to take the full path through PR and CI, to keep every check and limit and to remove duplicated
definitions. The partition, the support modules and the numeric goals below are proposed.

## Open questions

None.

## Acceptance criteria

1. The eight suites in the [plan](plan.md) table hold their 137 registrations, each original name once, so 21 files
   hold the 276 registrations. Names, outcomes and skips match the base on the same host.
2. Each moved case keeps its body, options and skip condition. Only reads of moved definitions change.
3. `git diff --check origin/main...HEAD`, the token budget check, `node --test --test-timeout=120000 tests/*.test.js`
   and `sh scripts/verify.sh` pass on the final revision.
4. On Windows x64 with Node 22.23.5, three complete candidate runs at `--test-concurrency=3`, the default
   `sh scripts/verify.sh` and the Windows Node 22 CI job pass with no cancelled file. Per-file times and host load are
   recorded. A slowest file under 108 seconds is a reported goal.
5. A Node 26 comparison of three complete pairs at `--test-concurrency=3` reports the median duration ratio of split
   to original against 1.05. A higher ratio flags reassessment and incomplete data stays unknown.
6. `docs/specs/checks.md` and the test file headers name the new files. The 8.3 short-name case stays in
   `eval-fixture.test.js`, where [host facts](../../research/host-facts.md) point.
7. An independent review and CI cover the exact PR head, with every matrix job recorded and the four required jobs
   passing.

## Scope, exclusions, dependencies and permissions

In scope are the split, the support modules, the headers and the `checks.md` references. Out of scope are runtime,
helper or fixture changes, `scripts/verify.sh`, the workflow file, follow-on eval work, paid models, authentication,
global configuration, releases and Issue edits. The owner requested the commit, push and PR. The owner approves the
design before implementation, and the merge remains a separate owner gate.
