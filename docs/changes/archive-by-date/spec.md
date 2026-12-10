# Spec: Name archived change folders by date and keep their links working

Status: draft

## Goal

Archived change folders sort by date and their relative links resolve ([intent](intent.md)).

## Rules

1. The last implementing PR, before it merges, moves `docs/changes/<id>/` to `docs/archive/YYYY-MM-DD-<id>/`, the
   date of the moving commit, and merges settled contracts into `docs/specs/`. The moved files are not edited.
2. `<id>` is a lowercase kebab slug not used by any active folder or by any archived folder after removing a leading
   `YYYY-MM-DD-` or `i<n>-`.
3. Folders archived before this change keep their names under `docs/archive/`.
4. `tests/links.test.js` checks `docs/archive/` like any tracked Markdown, except an explicit list of historical links
   whose targets were removed before the document was archived, each named with its file and target. Today that is
   four links in `i338-review-findings/spec.md` and `i375-revision-fence-scope/spec.md`; a link that breaks later
   joins the list with its reason, since archived documents are not edited.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Archived links resolve | `tests/links.test.js` | every file under `docs/archive/` | every relative link resolves except the listed historical ones | skip `docs/archive/`; list a link without its file and target |
| The list stays exact | `tests/links.test.js` | a listed link that resolves again, or is gone | the test fails | keep stale entries |
| Former folders moved intact | `git diff -M --stat <move>^ <move>` | the move commit | renames only, 100% similarity | edit a moved file |
| Rule text pinned | `tests/skills.test.js` | Deploy stage file, `workflow.md` | name `docs/archive/YYYY-MM-DD-<id>/` and the prefix-free uniqueness | name `docs/changes/archive/` |
| Paths that tests read | `tests/*.test.js`, `tests/devflow-token-budget.cjs` | the suite | exit 0 with archive paths under `docs/archive/` | — |

## Contracts changed

`docs/specs/workflow.md` (change folder and archive rules), `docs/specs/packaging.md` (layout row),
`docs/design/current-decisions.md` (slug wording, decision record), Deploy stage file.

## Preservation

Archived documents keep their content and `approval <file>` results; active folder names do not change.
