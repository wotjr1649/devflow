# Plan: Name archived change folders by date and keep their links working

Status: draft

## Goal

Implement [the spec](spec.md).

## Files and order

1. `git mv docs/changes/archive/* docs/archive/` in one commit with no other change.
2. `tests/links.test.js`: drop the archive exclusion. `tests/skills.test.js`, `tests/devflow-token-budget.cjs`,
   `tests/devflow-check.test.js`: archive paths and exclusions to `docs/archive/`; pin rule text.
3. `docs/specs/workflow.md`, `docs/specs/packaging.md`, `docs/design/current-decisions.md`, Deploy stage file.
4. Archive this folder as `docs/archive/YYYY-MM-DD-archive-by-date/` in the same PR.

## Git

Base `main` after the folder-approval change merges, since both edit `workflow.md` and the Deploy stage file; branch
`change/archive-by-date`; one PR.

## Inputs and conditions

None beyond the test suite.

## Commands and expected assertions

- `node --test --test-timeout=120000 tests/*.test.js`: exit 0.
- `node tests/devflow-token-budget.cjs`: exit 0.
- `git diff -M --stat origin/main` for the move commit: renames only.

## CI

The four required checks on the PR head.

## Risks

A link in an archived document that pointed into another active folder stays broken; the links test names it and the
PR records it. Undo: revert the merge commit.

## Dependencies

The folder-approval change merged first.

## Evidence links

None.

## Decided

Owner, 2026-12-11: `YYYY-MM-DD-<id>` names; the intent's proposed `docs/archive/` location approved with it.

## Rejected alternatives

- Rewriting links on every move: an error-prone step the equal-depth location avoids.
- `i<n>-<id>`: needs an Issue and sorts by number, not time.

Results go to the PR body or the report, never here.
