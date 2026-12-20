---
name: devflow-deploy
description: Runs Deploy. Use when explicitly invoked.
disable-model-invocation: true
---

# Deploy

Read [devflow](../devflow/SKILL.md) first unless this conversation already read it; the session-start core is not the entry.

Reads: PRs, base, CI, operations.
Leaves: PR summary, check/review evidence, `Refs #<n>`, no closing keyword, consequential `Change: <id>`, merge commit, archive or health report.

Local: no PR. Separate merge/deploy/rollback grants. Reuse only matching targets/conditions. Ask only missing grants.

## Readiness

Readiness is read-only.
- [ ] Latest required checks passed on current head from the expected source. Missing, cancelled or skipped checks block.
- [ ] Independent review of current head or proof later commits only merge the default branch with identical diff,
  change only a change folder's `approval.json`, or move a change folder unchanged.
- [ ] Findings handled, criteria evidenced, the PR body names the reviewed SHA and current head.
- [ ] Last implementing PR archived its change folder and moved settled contracts to `docs/specs/`.
- [ ] To protect PRs fetch exact heads into a complete clone. `merge-impact <base-sha> <candidate-sha> <protected-sha>...`: `hold` blocks.

## Archive

Last implementing PR: before merge move `docs/changes/<id>/` to `docs/archive/YYYY-MM-DD-<id>/` using commit date.
Archive abandoned changes as-is. Explain in PR/report.

## Merge

Pending CI: bounded watch/notify, else report pending. Never auto-rerun.
With authority merge default into stale branches. Never push to default. Immediately before merging recheck base/head/rules/checks/changes/grants. Pin the verified current head. Stop on mismatch.
`gh pr merge <n> --merge --match-head-commit <sha>`. Confirm main SHA and CI.

## Deployment and cleanup

- Verify artifact, environment, baseline health, signals, window, stop criteria and viable rollback target/procedure before rollout. Hold affected actions on gaps. Cite full-window evidence before declaring health.
  Stop rollout on regression and enter Maintain. Before rollback verify target and grant. Confirm restored version and health.
- Remove only via `git worktree remove` and `git branch -d`. Force/reset/clean require user approval of listed losses.
