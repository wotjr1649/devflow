# Deploy

Each merge, deployment or rollback needs the user's grant. Reuse it only for the same target and conditions.

## Merge
All apply.
- Required head checks all passed, none missing, cancelled or skipped.
- Review covers the head. Later commits only fix findings or merge the default branch with two parents: the prior PR head, then one reachable from the default tip recorded then. Full PR diffs from each merge base match, or without merge drivers `git show --remerge-diff <merge>` prints nothing.
- Merges failing both and fixes to code that starts programs or allows or blocks actions had one check by a reviewer not their author. Its fixes are tested and named unchecked.
- Contracts need `build: ready` in a temporary copy of the committed head.
- The body records review and verification base/head SHAs, check commands and results, findings and outcomes, risk, undo steps and any `Change: <id>`.
- The last PR removes any `open`. Update rules in their owning documents.

Match later commits to the body and report them, changes to listed paths, workflows, manifests or instructions, open findings and contracts. Mark gaps unverified despite green CI. Ask only for missing permission.

For each other open PR except stacked ones verify `git rev-list --count <head> --not <base>` is unchanged after appending its head. Recheck base, head and checks immediately before merging. Stop on changes. Use `gh pr merge <n> --match-head-commit <sha>` with the project's method, else `--merge`, then confirm the default branch and its CI.

## Rollout
Verify artifact, target environment, health baseline, signals, window, stop criteria and viable rollback target and procedure. Hold on gaps. Then compare signals with baseline, report gaps and stop on regression. Declare health only with target, version and full-window results.

## Rollback and incidents
Verify rollback target first, restored version and health afterwards. Rollback and read-only diagnosis need no contract. Tie signals to a revision or artifact, compare with a healthy case and reproduce minimally if possible. Cite observations, label hypotheses and name gaps and the next distinguishing check. Recovery proves no cause.

Fixes follow normal change rules. On recurrence rediagnose and check previous fixes. Retest the original symptom, keep a regression test and link all in the PR or report.
