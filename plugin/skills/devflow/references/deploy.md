# Deploy

Each merge, deployment or rollback needs the user's grant. Reuse only for the same target and conditions.

## Merge
All apply.
- Required head checks all passed, none missing, cancelled or skipped.
- Review covers the head. Later commits only fix findings or merge the default branch with two parents: the prior PR head, then one reachable from the default tip recorded then.
- A reviewer who is not the author checked once each merge of the default branch, documents included, and each fix to code that starts programs or allows or blocks actions. A merge needs no check if full PR diffs from each merge base with `--no-ext-diff --no-textconv --no-relative --ignore-submodules=none` match, or if no merge or diff driver is configured and `git show --format= --remerge-diff --no-relative --ignore-submodules=none <merge>` prints no output or error. Ask only for that check, not a full review. Later fixes are tested and named unchecked.
- Contracts need `build: ready` in a copy of the committed head.
- The body records review and verification base/head SHAs, check commands and results, findings and outcomes, risk, undo and any `Change: <id>`.
- The last PR removes any `open`. Update rules in owning documents.

Match later commits to the body and report them, changes to listed paths, workflows, manifests or instructions, open findings and contracts. Mark gaps unverified despite green CI. Ask only for missing permission.

For each other open PR not stacked on this one, `git rev-list --count <head> --not <base> <its head>` must equal the count without it. With parts left, follow Contract's Build. Recheck base, head and checks immediately before merging. Stop on changes. Use `gh pr merge <n> --match-head-commit <sha>` with the project's method, else `--merge`, then confirm default branch and CI.

## Rollout
Verify artifact, target environment, health baseline, signals, window, stop criteria and viable rollback target and procedure. Hold on gaps. Compare signals with baseline and stop on regression. Declare health only with target, version and full-window results.

## Rollback and incidents
Verify rollback target first, restored version and health afterwards. Rollback and diagnosis need no contract. Diagnose read-only. Tie signals to a revision or artifact, compare with healthy cases and reproduce minimally when possible. Cite observations, label hypotheses and name gaps and the next distinguishing check. Recovery proves no cause.

On recurrence rediagnose and check previous fixes. Retest the original symptom, keep a regression test and link all in PR or report.
