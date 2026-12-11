# Plan: Name archived change folders by date and keep their links working

Status: approved 2026-12-11 by owner (chat); sha256 66e885d9c18e5b60d5a9a8c869330b66fd11a68bc2ac4e84470f0335437db050

## Goal

Implement [the spec](spec.md).

## Files and order

1. `git mv docs/changes/archive/* docs/archive/` in one commit with no other change; then one commit changing only the
   four link targets (spec rule 5); confirm each URL's file and heading exist at e71528802e1f with `git show`.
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
- `git diff -M --stat <move>^ <move>`: renames only; `git diff <links>^ <links>`: four link targets only.

## CI

The four required checks on the PR head.

## Risks

A later move or removal of a spec breaks archived links again; the links test reports it, and the fix is the same
immutable URL. Undo: revert the merge commit.

## Dependencies

The folder-approval change merged first.

## Evidence links

None.

## Decided

Owner, 2026-12-11: `YYYY-MM-DD-<id>` names; the intent's proposed `docs/archive/` location approved with it; links to
specs removed in #407 become immutable URLs.

## Rejected alternatives

- Rewriting links on every move: an error-prone step the equal-depth location avoids.
- `i<n>-<id>`: needs an Issue and sorts by number, not time.
- An exception list in the links test: keeps four dead links a reader cannot follow.
- Linking the successor specs: they state different rules than the change modified.

Results go to the PR body or the report, never here.
