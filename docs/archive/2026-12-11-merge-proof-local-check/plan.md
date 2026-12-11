# Plan: Keep approvals proven after a merge commit, and check delegates without a GitHub origin

## Goal

Implement [the spec](spec.md).

## Files and order

1. Tests first, failing on main: `tests/folder-approval.test.js` (flip the side-branch merge case to `approved`; add
   the changed-entry merge, octopus merge, bundled side commit, archived-move and kept record-only-merge cases) and
   `tests/devflow-check.test.js` (no-origin and non-GitHub-origin tokens and `after` output; the sweep of local-only
   manifests; an origin read failure; keep the failing-`gh` cases; adjust the cases that used a missing origin to
   reach the remote step).
2. `skills/devflow/scripts/devflow-check.cjs`: in `chatProof`, after the record-only and exact-rename paths, a
   two-parent merge whose second parent holds the entry becomes a hop from `<merge>^2` at the same path; in `delegationBefore`, a missing or non-GitHub origin records
   `remote: { notApplicable: 'no GitHub origin' }`; in `delegationRemoteAfter`, that marker returns the
   not-applicable line and `UNCHANGED`; `delegationManifest` accepts exactly that remote shape so the sweep removes
   expired local-only manifests; only Git's no-such-remote answer counts as no origin.
3. `docs/specs/checks.md`, `docs/specs/workflow.md`, `docs/design/current-decisions.md`, `README.md`; the delegation
   reference only if a cap-safe line is needed.
4. Archive this folder in the same PR, under the archive rule in force when it merges.

## Git

Base `main` after the workflow wording change merges; branch `change/merge-proof-local-check`; one PR.

## Inputs and conditions

None beyond the test suite; POSIX-only tests run in CI.

## Commands and expected assertions

- Each new test fails before the helper change and passes after it, unchanged.
- `node --test --test-timeout=120000 tests/*.test.js`: exit 0.
- `node tests/devflow-token-budget.cjs`: exit 0.

## CI

The four required checks on the PR head; the advisory jobs recorded.

## Risks

- Following the second parent could accept a record the merge altered: rule 3 compares the merge's entry with the
  second parent's and refuses octopus merges, and rule 4 keeps the existing paths ahead of it; tests pin each.
- A new manifest shape could escape the 7-day sweep: rule 8 and its test.
- A delegate in a local-only repository could publish elsewhere unseen: the output says the remote is not applicable,
  and Git config changes are still local changes.
- Undo: revert the merge commit.

## Dependencies

The workflow wording change merged first.

## Evidence links

None.

## Decided

Owner, 2026-12-11, in chat (Issue #444): helper change for merged proofs; local-only delegation tokens.

## Rejected alternatives

- Documenting re-approval after each merge: keeps asking the user for unchanged content.
- Accepting any committed record ("committed and clean"): drops the record-only commit tripwire.
- Requiring `PR #<n>` sources for multi-PR changes: needs `gh` and a second record per merge.

Results go to the PR body or the report, never here.
