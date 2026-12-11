# Spec: Keep approvals proven after a merge commit, and check delegates without a GitHub origin

## Goal

A record-only commit keeps proving its gate after a merge commit brings it, and a delegate in a repository without a
GitHub origin gets a local check ([intent](intent.md)).

## Rules

`chat` source proof (`checks.md` Source proof):

1. The search is the current one: per hop, the newest of the last 100 commits that `git log --first-parent` lists
   for the record path whose record holds the gate's current entry while its first parent's does not. A commit that
   changed only the record proves the gate; an exact rename of the record hands the search to the old path from the
   first parent; at most 10 hops.
2. New: when that commit has exactly two parents and changed other files, and its second parent's record at the same
   path holds the same entry (compared as parsed JSON), the search continues from the second parent at that path as a
   new hop. It never continues through a third parent.
3. A merge whose own record entry differs from its second parent's, an octopus merge, or a side history with no
   record-only commit within the limits gives `unverified (record not committed alone)` or `(record not committed)`,
   as now.
4. The work-tree, index and `HEAD` conditions, the configuration that Git runs with, and the `PR #<n>` proof do not
   change.

Delegation check (`checks.md` Delegation check):

5. `before` with no `origin` remote, or an `origin` URL that is not a `github.com` repository, records the local part
   as now, writes the manifest with the remote marked not applicable, and prints the usual token and `limits:` line.
6. `after` for such a manifest runs no `gh`, prints `remote: not applicable (no GitHub origin)` after the local lines,
   and ends with `UNCHANGED` or `LOCAL_CHANGE` from the local comparison.
7. A GitHub `origin` whose remote part cannot be recorded still prints `UNVERIFIED remote <reason>` with no token;
   every other output and verdict stays.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Merged record-only commit proves the gate | `tests/folder-approval.test.js` | a side branch with work and a record-only commit, merged `--no-ff` into a branch with other work | `approved`, `build` per the other gate | read the merge as alone |
| Changed or unproven merges refused | `tests/folder-approval.test.js` | the merge rewrites the entry; an octopus merge; the side commit also changes another file | `unverified` with today's reasons | `approved` |
| Archive move on the side branch | `tests/folder-approval.test.js` | record-only commit, exact folder move, merge | `approved` | — |
| Local-only token | `tests/devflow-check.test.js` | no origin; origin `https://example.com/x.git` | `before` prints a token; `after` prints `remote: not applicable (no GitHub origin)` and `UNCHANGED`, or `LOCAL_CHANGE` after a write | run `gh` |
| GitHub origin unchanged | `tests/devflow-check.test.js` | GitHub origin, failing `gh` | `UNVERIFIED remote gh request failed` and no token | a token |
| Suite | `node --test tests/*.test.js` | the branch | exit 0 | — |

## Contracts changed

`docs/specs/checks.md` (Source proof and Delegation check), `docs/specs/workflow.md` (when a proof is lost),
`docs/design/current-decisions.md` (the record-only commit and merge commits; local-only delegation checks),
`README.md` (prerequisites), and the delegation reference when its verdict list needs the new line.

## Preservation

Every other approval and delegation-check test keeps passing unchanged; the digest, the record format, the `approve`
command and the `after` command's Git-free run do not change.
