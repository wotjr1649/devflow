---
name: devflow-deploy
description: Checks merge readiness, archives the change and merges its pull request. Use when explicitly invoked.
disable-model-invocation: true
---

# Deploy

Read [devflow](../devflow/SKILL.md) first unless this conversation already read it; the session-start core is not the entry.

## Inputs
- Pull requests, the base, CI and operations.
- Local work has no pull request. Merging, deploying and rolling back each need their own grant. Reuse a grant only for a matching target and conditions, and ask only for missing grants.

## Steps

### Readiness
Checking readiness is read-only. Merge only when every item under Checks holds.

### Archive
In the last implementing pull request, before merging, run `archive <folder>` and commit its move. It names `docs/archive/YYYY-MM-DD-<id>/` with the local day of the move and commits nothing; after `archive: unknown` retry nothing until you have checked that no Git process you started still runs and inspected both folders and the index. Archive an abandoned change as it is, and explain it in the pull request or report.

### Merge
- While CI is pending, watch or notify for a bounded time; otherwise report it as pending. Never rerun CI automatically.
- With authority, merge the default branch into a stale branch.
- Immediately before merging, recheck the base, head, rules, checks, changes and grants. Pin the verified current head and stop on any mismatch. Merge with `gh pr merge <n> --merge --match-head-commit <sha>`, then confirm the main SHA and CI.

### Deployment and cleanup
- Before a rollout, verify the artifact, the environment, baseline health, the signals, the window, the stop criteria and a viable rollback target and procedure. Hold the affected actions on any gap. Cite evidence covering the full window before declaring health. On a regression, stop the rollout and enter Maintain. Before a rollback, verify its target and grant, then confirm the restored version and its health.
- Remove only with `git worktree remove` and `git branch -d`. Force, reset and clean need the user's approval of the listed losses.

## Checks
- [ ] The latest required checks passed on the current head from the expected source. Missing, cancelled or skipped checks block.
- [ ] An independent review covers the current head, or there is proof that later commits only merge the default branch with an identical diff, change only a change folder's `approval.json`, or move a change folder unchanged.
- [ ] A consequential change's folder, named by the `Change:` line, shows `build: ready` from `approval <folder>` on the current head.
- [ ] Findings are handled, the criteria are evidenced, and the pull request body names the reviewed SHA and the current head.
- [ ] The last implementing pull request archived its change folder and moved settled contracts to `docs/specs/`.
- [ ] To protect pull requests, their exact heads are fetched into a complete clone and `merge-impact <base-sha> <candidate-sha> <protected-sha>...` is run; `hold` blocks.

## Output
A pull request summary with check and review evidence, `Refs #<n>` and no closing keyword, `Change: <id>` for a consequential change, then a merge commit, and an archive or a health report.
