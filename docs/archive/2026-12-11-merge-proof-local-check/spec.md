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
3. Rule 2's path refuses: a merge whose record entry differs from its second parent's, a merge with more than two
   parents, and a side history with no record-only commit within the limits give `unverified (record not committed
   alone)` or `(record not committed)`.
4. The paths of rule 1 come first and stay as they are, whatever the commit's parents: a commit whose diff from its
   first parent is only the record is a record-only commit (a merge that brought nothing but the record included),
   and an exact rename still hands the search to the old path. Rule 2 applies only when neither does.
5. The work-tree, index and `HEAD` conditions, the configuration that Git runs with, and the `PR #<n>` proof do not
   change.

Delegation check (`checks.md` Delegation check):

6. `before` with no `origin` remote (Git reports no such remote), or an `origin` URL that is not a `github.com`
   repository, records the local part as now, writes the manifest with the remote marked not applicable, and prints
   the usual token and `limits:` line. Any other failure to read `origin` gives `UNVERIFIED remote <reason>`.
7. `after` for such a manifest runs no `gh`, prints `remote: not applicable (no GitHub origin)` after the local lines,
   and ends with `UNCHANGED` or `LOCAL_CHANGE` from the local comparison.
8. A local-only manifest carries the same writer mark, version and paths, so the 7-day sweep recognizes and removes it
   like any other; a file that only resembles one stays.
9. A GitHub `origin` whose remote part cannot be recorded still prints `UNVERIFIED remote <reason>` with no token;
   every other output and verdict stays.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Merged record-only commit proves the gate | `tests/folder-approval.test.js` | a side branch with work and a record-only commit, merged `--no-ff` into a branch with other work | `approved`, `build` per the other gate | read the merge as alone |
| Changed or unproven merges refused | `tests/folder-approval.test.js` | the merge rewrites the entry; an octopus merge that changed other files; the side commit also changes another file | `unverified` with today's reasons | `approved` |
| Existing paths kept | `tests/folder-approval.test.js` | a merge whose diff from its first parent is only the record; an exact rename | today's verdicts | rule 2 overriding them |
| Archive move on the side branch | `tests/folder-approval.test.js` | record-only commit, exact folder move, merge | `approved` | — |
| Local-only token | `tests/devflow-check.test.js` | no origin; origin `https://example.com/x.git` | `before` prints a token; `after` prints `remote: not applicable (no GitHub origin)` and `UNCHANGED`, or `LOCAL_CHANGE` after a write | run `gh` |
| Local-only manifests expire | `tests/devflow-check.test.js` | a local-only manifest older than 7 days; a newer one; a look-alike without the writer mark | the old one removed, the others kept | remove a foreign file |
| Origin read failure | `tests/devflow-check.test.js` | `git remote get-url origin` failing for another reason | `UNVERIFIED remote`, no token | a local-only token |
| GitHub origin unchanged | `tests/devflow-check.test.js` | GitHub origin, failing `gh` | `UNVERIFIED remote gh request failed` and no token | a token |
| Suite | `node --test tests/*.test.js` | the branch | exit 0 | — |

## Contracts changed

`docs/specs/checks.md` (Source proof and Delegation check), `docs/specs/workflow.md` (when a proof is lost),
`docs/design/current-decisions.md` (the record-only commit and merge commits; local-only delegation checks),
`README.md` (prerequisites), and the delegation reference when its verdict list needs the new line.

## Preservation

Every other approval and delegation-check test keeps passing unchanged; the digest, the record format, the `approve`
command and the `after` command's Git-free run do not change.
