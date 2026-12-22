# Plan: Restore the measured core Working rules

## Goal
Ship the [intent](intent.md). Small path: one section, its generated hook file and one test block.

## Files and order
The lead edits directly: `skills/devflow/core.md`, then `node scripts/build-core-hook.cjs` for `hooks/core.json`,
then `tests/skills.test.js`.

## Git
Base `origin/main` c0d28439; branch `change/core-rules-restore` in the main checkout.

## Contract changes
- `skills/devflow/core.md`: the lines under "## Working rules" become those of `fbf6c616^1` (12 bullets, from
  "Honor explicit requirements" to "stop; mention other improvements instead of making them.").
- `tests/skills.test.js`: `WORKING_RULES`, the `plan` and `design` survivors of `REMOVED_SENTENCES` and the kept-phrase
  list return to their `fbf6c616^1` text.

## Inputs and conditions
Windows, Node 26. Headroom now: core 563/600 (37), core delivery 576/600 (24); after the change about core 508 and
delivery 519. Change documents 966/2,000.

## Commands and expected assertions
`tether --timeout 900 -- node --test tests/*.test.js`: 0 failures; `node tests/devflow-token-budget.cjs` and
`git diff --check`: exit 0; `git diff fbf6c616^1 -- skills/devflow/core.md` shows only the opening line.

## CI
Required checks on the pull request; `change-approval` checks this folder.

## Risks
See the intent.

## Dependencies
Owner approval after the Codex review.

## Evidence links
Issue #557; PR #558.

## Decided
See the intent.

## Rejected alternatives
Keeping v7b with only the test sentence replaced: an unmeasured combination. Keeping v7b: fails the pre-registered
non-inferiority on test delivery.

Results go to the PR body or the report, never here.
