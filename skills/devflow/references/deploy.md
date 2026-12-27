# Deploy

Each merge, deployment or rollback needs the user's grant. Reuse it only for the same target and conditions.

## Merge
A PR is ready when
- the required checks passed on its head; a missing, cancelled or skipped check is no pass;
- the review covers the head, and later commits only fix its findings or merge the default branch with the same diff;
- a change with a contract reads `build: ready` in a temporary copy of the head, so only a committed record counts;
- the body lists reviewed and head commits, each check and result, each finding and outcome, risk, undo steps and any `Change: <id>`;
- the last PR deletes `open`, or moves an older folder unchanged to `docs/archive/<YYYY-MM-DD>-<id>/`, and changed rules are in the documents that own them.

Report changed listed paths, workflow, manifest or instruction edits, post-review commits, open findings and contracts staying open. For requested merges ask only for missing permission.

Right before merging, reread the base, head and checks. Stop if any changed. Merge with `gh pr merge <n> --merge --match-head-commit <sha>`, then confirm the default branch and its CI. To preserve another open PR, verify `git rev-list --count <head> --not <base>` is unchanged after appending that PR's head.

## Deploy and roll back
- Before a rollout, have the artifact, health baseline, signals, window, stop criteria and a working rollback target; otherwise hold it.
- Stop rollout on regression. Declare health only after the full window.
- Before a rollback, verify the target and the grant. Afterwards confirm the restored version and its health.

## Incident
An incident or a rollback waits for no approval check. Diagnosis is read-only. Tie the signal to a revision, compare it with a healthy case, and keep observation apart from suspected cause; a recovery proves no cause. If it does not reproduce, say so and name the next check. The fix is a change like any other: recheck the original symptom and keep a test for it.
