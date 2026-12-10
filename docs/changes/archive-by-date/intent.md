# Intent: Name archived change folders by date and keep their links working

Status: approved 2026-12-11 by owner (chat); sha256 3cb3949fa9294de2a60971c9827005fd76e459ab28f65a33358d4ba1345bed46

Issue: #422

## Problem

The last implementing PR moves `docs/changes/<id>/` to `docs/changes/archive/<id>/`, one level deeper, so every
relative link inside the moved documents breaks (for example `../../specs/repository.md` resolves under
`docs/changes/`). `tests/links.test.js` skips the archive, so nothing reports it. The specs name the folder a
lowercase kebab slug, while all archived folders are `i<issue>-<slug>` and one Issue has two; the archive has no
sort order a reader can rely on.

## Outcome

- A finished change folder is archived as `docs/archive/YYYY-MM-DD-<id>/`, the date of the archiving commit. The new
  location has the same depth as `docs/changes/<id>/`, so relative links keep resolving without rewriting.
- The existing archived folders move to `docs/archive/` under their current names, which repairs their links.
- The links test covers `docs/archive/`; slug uniqueness ignores the date prefix.
- The slug wording is the same in the specs and the design documents.

## Affected users and systems

`docs/specs/workflow.md`, `docs/specs/packaging.md`, `docs/design/current-decisions.md`, the Deploy stage file,
`tests/links.test.js`, `tests/skills.test.js`, `tests/devflow-token-budget.cjs`, tests and comments that name an
archived path, and projects that adopt devflow.

## Constraints

- Active folders keep their bare slug; numbering active folders collides across parallel branches.
- Archived documents are not edited, only moved; their approval results stay the same.
- Token budgets of the stage files hold.

## Decisions

- 2026-12-11, owner: archive names are `YYYY-MM-DD-<id>`, the OpenSpec convention, because they sort by time and need
  no Issue.
- Proposed: the archive moves to `docs/archive/`, because equal depth keeps links valid with no rewriting step.
- Proposed: links in archived documents that point into another active change folder are not repaired.

## Open questions

None.

## Acceptance criteria

- `tests/links.test.js` checks every Markdown file under `docs/archive/` and passes.
- `docs/changes/archive/` no longer exists; each former folder is under `docs/archive/` with the same files and
  content (`git diff -M --stat` shows renames only).
- The Deploy stage file and `workflow.md` name `docs/archive/YYYY-MM-DD-<id>/`, and `workflow.md` judges slug
  uniqueness without the prefix; `tests/skills.test.js` pins both.
- `node tests/devflow-token-budget.cjs` and the whole test suite pass.

## Scope, exclusions, dependencies and permissions

In scope: the move, the rule, the tests and the documents above. Out of scope: renaming existing archived folders,
rewriting links, the approval record change. No external effect.
