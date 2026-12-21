# Plan: Realistic eval fixtures and an eval spec split

## Goal
Make the fixtures match real use and free eval spec room ([intent](intent.md)).

## Files and order
1. `tests/eval-fixture.cjs`: optional manifest `origin: true` makes `refs/remotes/origin/main` at `main` and
   `refs/remotes/origin/HEAD` naming it, before the optional branch; `verify` and `emit` do the same. A test case for
   the field in the existing fixture tests.
2. Manifests: `branch: task/<case>` for `write-prompts-no-execute`, `decision-question-only`,
   `instruction-audit-only`; `origin: true` for `approval-given`. Regenerate the four scaffolds with `emit`.
3. Move `## Behavior eval` of `eval.md` to `docs/specs/eval-behavior.md` (`# Behavior eval contract` and one scope
   sentence); `eval.md` keeps the heading with a link; `tests/evals.test.js` reads the case table there.
4. README line 63 and `docs/design` level names.

## Git
Base `origin/main` ee798aab; branch `change/eval-fixture-realism` (no upstream).

## Contract changes
- `docs/specs/eval.md`, Cases and fixtures: the manifest list adds "optional `origin` (an `origin/HEAD` naming
  `main`, as a clone has)". Behavior eval moves verbatim to `eval-behavior.md`.
- `docs/specs/workflow.md`, Contract owners: names `eval-behavior` with `eval`.

## Inputs and conditions
Windows, Node 26, Git for Windows. Headroom (limit 5,000 exclusive): `eval.md` 4,998 (1) to about 3,550;
`workflow.md` 4,743 (256) about +10; the new spec about 1,500.

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures.
- `node tests/eval-fixture.cjs smoke`: exit 0.
- `node tests/devflow-token-budget.cjs`, `git diff --check`: exit 0.
- Paid smoke after review, `claude-sonnet-5-5`, ceiling proposed 2 USD: `write-prompts-no-execute` (plugin eval) and
  `approval-given` (shell harness), 3 trials each; language drift reported apart.

## CI
Required checks on the pull request; `change-approval` checks this folder.

## Risks
An `origin/HEAD` could change model behavior in `approval-given` beyond the commit path: the smoke compares calls
with #542's run. A link to a moved anchor breaks: the pointer heading keeps it. Reverts with Git.

## Dependencies
Owner approval of intent and plan, and of the smoke ceiling.

## Evidence links
None in the tree.

## Decided
See the intent.

## Rejected alternatives
A helper heuristic for the default branch (#539): the host handles the skip. Trimming eval.md wording instead of a move:
the next change adds cases.

Results go to the PR body or the report, never here.
