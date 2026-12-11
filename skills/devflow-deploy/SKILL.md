---
name: devflow-deploy
description: "Runs devflow's Deploy stage: PR readiness, merge, archive and deployment. Use when the user runs this command."
disable-model-invocation: true
---

# Deploy

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.
Helper: `../devflow/scripts/devflow-check.cjs`.

Reads: the PR, its body, CI on the current head, the base and other open PRs.
Leaves: a PR body with summary, check and review evidence, `Refs #<n>` (no closing keyword) and, for a consequential
change, `Change: <id>`; a merge commit; the archived change folder.

## Readiness

Readiness is read-only; merging needs the user's permission to integrate. Hold unless all hold:
- [ ] Required checks passed on the current head; missing, cancelled, skipped or other-commit runs are not passes.
- [ ] An independent review of the current head, or of a head whose later commits only merge the default branch with
  the same diff, change only a change folder's `approval.json`, or move a change folder unchanged.
- [ ] Findings handled; criteria met by recorded evidence; the PR body names the reviewed SHA.
- [ ] The last implementing PR archived its change folder and moved settled contracts to `docs/specs/`.
- [ ] When other PRs must stay untouched: fetch the exact heads into a complete clone and run
  `merge-impact <base-sha> <candidate-sha> <protected-sha>...`; `hold` blocks.

## Archive

The last implementing PR, before it merges, moves `docs/changes/<id>/` to `docs/archive/YYYY-MM-DD-<id>/`, dated by
that commit, and settled contracts to `docs/specs/`. A merged PR completes the change only when every criterion is met. An abandoned change is archived as it stands, with
the reason in the PR body or the report.

## Merge

Re-read base, head, rules and checks, then merge with the reviewed head as expected head:
`gh pr merge <n> --merge --match-head-commit <sha>`. Never push to the default branch. Afterwards confirm the main SHA
and its CI. Update a stale branch by merging the default branch into it.

## Deployment and cleanup

- A deployment names its artifact, environment, health check, rollback and an observation window with the signals it
  watches; a regression goes to Maintain.
- Remove branches and worktrees only with `git worktree remove` and `git branch -d`. Force, reset or clean only when
  the user approves the listed losses.
