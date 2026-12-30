# Deploy

Each merge, deployment or rollback needs the user's grant. Reuse it only for the same target and conditions.

## Merge
All conditions apply.
- All required head checks passed. Missing, cancelled or skipped checks never count.
- Review covers the head. Later commits only fix findings or merge the default branch. For merges verify the first parent was the prior PR head and all others were reachable from the default tip recorded then. Full PR diffs from each merge base must match.
- Contracts need `build: ready` in a temporary copy of the committed head.
- The body records review and verification base/head SHAs, each check command and result, each finding and outcome, risk, undo steps and any `Change: <id>`.
- The last PR removes any `open` or archives a legacy folder unchanged at `docs/archive/<YYYY-MM-DD>-<id>/`. Update rules in their owning documents.

Match each later commit to the body. Mark gaps unverified despite green CI. Report those commits, changes to listed paths, workflows, manifests or instructions, open findings and open contracts. For requested merges ask only for missing permission.

For each other open PR except stacked ones verify `git rev-list --count <head> --not <base>` is unchanged after appending its head. Recheck base, head and checks immediately before merging. Stop on changes. Use `gh pr merge <n> --merge --match-head-commit <sha>`, then confirm the default branch and its CI.

## Rollout
Before rollout verify artifact, target environment, health baseline, signals, window, stop criteria and viable rollback target and procedure. Hold on gaps.

## Monitor
Compare signals with baseline. Report gaps. Stop rollout on regression. Cite target, version and full-window results before declaring health.

## Rollback
Verify target and grant first, restored version and health afterwards.

## Incident
Diagnosis and rollback need no contract approval. Diagnose read-only. Tie signals to a revision or artifact. Compare with a healthy case and reproduce minimally when possible. Cite evidence for observations and label hypotheses. Recovery proves no cause. For missing evidence or failed reproduction, name the gap and next distinguishing check.

## Follow-up
Follow normal change rules. Reopen diagnosis on recurrence and check previous fixes. Retest the original symptom and keep a regression test. Link symptom, fix and result in the PR or report.
