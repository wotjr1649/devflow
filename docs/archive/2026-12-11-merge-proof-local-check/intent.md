# Intent: Keep approvals proven after a merge commit, and check delegates without a GitHub origin

Issue: #444

## Problem

- The repository merges pull requests with merge commits, and the helper's `chat` source proof looks for the record's
  commit on the first-parent line. On the default branch that commit is the merge, which changed other files, so every
  approved folder reads `unverified (record not committed alone)` and `build: hold` after its PR merges (reproduced
  on main for `docs/changes/i438-eval-triggers` and the archived `i431-routing-line`). A change built over several
  PRs, or continued from the default branch, needs the user to approve unchanged content again after every merge.
  `tests/folder-approval.test.js` pins this refusal on purpose; `checks.md` says a side branch's record-only commit
  does not prove the record.
- `delegation-check before` gives no token when `origin` is missing or not on GitHub: it prints `UNVERIFIED remote no
  GitHub origin` and discards the local snapshot, so in a local-only repository or one hosted elsewhere every
  delegate runs unchecked, though the local part could still be compared.

## Outcome

- A merge commit that brought the record proves a `chat` gate when the merged branch holds the same entry and that
  branch's history has the record-only commit; a record the merge changed, an octopus merge or a branch without
  such a commit still reads `unverified`. Today's record-only and rename proofs are unchanged.
- Without a GitHub origin, `before` gives a token for the local part, and `after` reports
  `remote: not applicable (no GitHub origin)` with a verdict from the local comparison. Expired local-only manifests
  are swept like the others.

## Affected users and systems

The helper (`skills/devflow/scripts/devflow-check.cjs`), `docs/specs/checks.md`, `docs/specs/workflow.md` where it
explains when a proof is lost, `docs/design/current-decisions.md`, `README.md`, the delegation reference if its
verdict list needs it, `tests/folder-approval.test.js`, `tests/devflow-check.test.js`, and projects that use devflow.

## Constraints

- The helper stays self-contained, runs no network outside `gh`, and keeps its other verdicts, refusals and output.
- Content binding is unchanged: the digest still decides `stale`.
- A GitHub origin with a failing `gh` still gives `UNVERIFIED remote`: only a missing or non-GitHub origin is local-only.
- The delegation reference stays within its 400-token cap.

## Decisions

- 2026-12-11, owner: change the helper so a merged record-only commit keeps its proof, rather than documenting
  re-approval; give a local-only delegation token when there is no GitHub origin.
- Proposed: the search follows only the second parent of a two-parent merge, within the existing 100-commit and
  10-hop limits.

## Open questions

None.

## Acceptance criteria

- On a repository where a branch's record-only commit is merged with `--no-ff` after other commits, `approval` reports
  the gate `approved` on the merged branch; with the merge's record changed, an octopus merge, or the record committed
  together with another file on the branch, it reports `unverified`. Tests show each.
- An archived folder that was moved on the branch and then merged keeps its proof.
- `delegation-check before` in a repository without an origin, and with a non-GitHub origin, prints a token; `after`
  prints `remote: not applicable (no GitHub origin)` and `UNCHANGED` or `LOCAL_CHANGE`. With a GitHub origin and a
  failing `gh` it still prints `UNVERIFIED remote`.
- `checks.md` states both rules; the whole test suite passes.

## Scope, exclusions, dependencies and permissions

In scope: the helper's `chat` proof and `delegation-check before`/`after`, their tests and contracts. Out of scope:
the `PR #<n>` proof, squash or rebase merges, other hosts' remote records, workflow wording (a separate change). This is
a trust change: an independent audit must return READY on the design digest before Build. Merging follows the owner's
approval and the repository's review and CI rules.
