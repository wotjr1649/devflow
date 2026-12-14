---
name: devflow-deploy
description: "Runs devflow Deploy: PR readiness, merge, archive and deployment. Use when the user runs this command."
disable-model-invocation: true
---

# Deploy

Read [devflow](../devflow/SKILL.md) first unless current version loaded. Follow its rules and safeguards.
Helper: `../devflow/scripts/devflow-check.cjs`.

Reads: relevant PRs, base, CI and operations.
Leaves: requested PR body (summary, check/review evidence, `Refs #<n>`, no closing keyword, consequential `Change: <id>`), merge commit, archive or health report.

Local work needs no PR. Require separate merge, deploy and rollback grants. Reuse each only for matching targets and conditions. Ask only for missing authority that unblocks work.

## Readiness

Readiness is read-only. For PRs:
- [ ] Latest required checks passed on current head from the expected source. Missing, cancelled or skipped checks block.
- [ ] Independent review of current head or proof later commits only merge the default branch with identical diff,
  change only a change folder's `approval.json`, or move a change folder unchanged.
- [ ] Findings handled, criteria evidenced, the PR body names the reviewed SHA and current head.
- [ ] Last implementing PR archived its change folder and moved settled contracts to `docs/specs/`.
- [ ] To protect PRs fetch exact heads into a complete clone. `merge-impact <base-sha> <candidate-sha> <protected-sha>...`: `hold` blocks.

## Archive

Last implementing PR: move `docs/changes/<id>/` to `docs/archive/YYYY-MM-DD-<id>/` before merge, dated by that commit.
An abandoned change is archived as it stands. Explain in PR/report.

## Merge

Pending CI: bounded watch or notification. If unavailable or expired, report pending. Never auto-rerun.
With authority merge default into stale branches. Never push to default. Recheck base, head, rules and checks
immediately before merge. Reassess changes and grants. Pin the verified current head. Stop on mismatch.
`gh pr merge <n> --merge --match-head-commit <sha>`. Confirm main SHA and CI.

## Deployment and cleanup

- Verify artifact, environment, baseline health, signals, window, stop criteria and viable rollback target/procedure before rollout. Hold affected actions on gaps. Cite full-window evidence before declaring health.
  Stop rollout on regression and enter Maintain. Before rollback verify target and grant. Confirm restored version and health.
- Remove branches/worktrees only via `git worktree remove` and `git branch -d`. Force/reset/clean require user approval of listed losses.
