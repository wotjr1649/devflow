# Spec: Name archived change folders by date and keep their links working


## Goal

Archived change folders sort by date and their relative links resolve ([intent](intent.md)).

## Rules

1. The last implementing PR, before it merges, moves `docs/changes/<id>/` to `docs/archive/YYYY-MM-DD-<id>/`, the
   date of the moving commit, and merges settled contracts into `docs/specs/`. The moved files are not edited.
2. `<id>` is a lowercase kebab slug not used by any active folder or by any archived folder after removing a leading
   `YYYY-MM-DD-` or `i<n>-`.
3. Folders archived before this change keep their names under `docs/archive/`.
4. `tests/links.test.js` checks `docs/archive/` like any tracked Markdown.
5. Deploy's Readiness lists "the change folder archived and settled contracts in `docs/specs/`" for the last
   implementing PR, and its Archive section comes before Merge.
6. `docs/changes/i438-eval-triggers/` moves unchanged to `docs/archive/YYYY-MM-DD-i438-eval-triggers/`.
7. The four links to specs removed in #407 (`i338-review-findings/spec.md`: `ledger.md#ledger-keys`;
   `i375-revision-fence-scope/spec.md`: `assigned-changes.md`, `hooks.md`, `documents.md`) become
   `https://github.com/wotjr1649/devflow/blob/e71528802e1fba11a68a6993a647cc536ccef0eb/docs/specs/<file>` with the
   same fragment. No other archived text changes.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Archived links resolve | `tests/links.test.js` | every file under `docs/archive/` | every relative link resolves | skip `docs/archive/` |
| Deploy archives before merge | `tests/skills.test.js` | Deploy stage file | Readiness has the archive item; `## Archive` precedes `## Merge` | — |
| Removed specs relinked | `git diff <links>^ <links>` | the link commit | four lines change, each a link target only | change other text |
| Former folders moved intact | `git diff -M --stat <move>^ <move>` | the move commit | renames only, 100% similarity | edit a moved file |
| Rule text pinned | `tests/skills.test.js` | Deploy stage file, `workflow.md` | name `docs/archive/YYYY-MM-DD-<id>/` and the prefix-free uniqueness | name `docs/changes/archive/` |
| Paths that tests read | `tests/*.test.js`, `tests/devflow-token-budget.cjs` | the suite | exit 0 with archive paths under `docs/archive/` | — |

## Contracts changed

`docs/specs/workflow.md` (change folder and archive rules), `docs/specs/packaging.md` (layout row),
`docs/design/current-decisions.md` (slug wording, decision record), Deploy stage file.

## Preservation

Archived documents keep their content, except the four link targets of rule 7, and their `approval <file>` results; active folder names do not change.
