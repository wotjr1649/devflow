# Deploy

Each merge, deployment or rollback needs the user's grant. Reuse it only for the same target and conditions.

## Merge
A PR is ready when
- the required checks passed on its head; a missing, cancelled or skipped check is no pass;
- the review covers the head, and later commits only fix its findings or merge the default branch with the same diff;
- a change with a contract reads `build: ready` in a temporary copy of the head, so only a committed record counts;
- the body lists reviewed and head commits, each check and result, each finding and outcome, risk, undo steps and any `Change: <id>`;
- the last PR deletes `open`, or moves an older folder unchanged to `docs/archive/<YYYY-MM-DD>-<id>/`, and changed rules are in the documents that own them.

Check post-review commits against the body. Report them, changes to listed paths, workflows, manifests or instructions, open findings and contracts left open. For requested merges ask only for missing permission.

Right before merging, reread the base, head and checks. Stop if any changed. Merge with `gh pr merge <n> --merge --match-head-commit <sha>`, then confirm the default branch and its CI. To preserve another open PR, verify `git rev-list --count <head> --not <base>` is unchanged after appending that PR's head.

## Deploy and roll back
- Before rollout, verify the artifact, target environment, health baseline, signals, window, stop criteria and viable rollback target and procedure. Hold on any gap.
- Stop rollout on regression. Cite full-window evidence before declaring health.
- Before rollback, verify the target and grant. Afterwards verify the restored version and health.

## Incident
Diagnosis and rollback proceed without contract approval. Diagnose read-only. Link the signal to a revision or artifact, compare with a healthy case and reproduce minimally when possible. Cite evidence for observations and label hypotheses. Recovery proves no cause. If evidence is missing or the symptom does not reproduce, report the gap and the next check to distinguish causes. Use the normal change rules. Recheck the original symptom and keep a regression test.
