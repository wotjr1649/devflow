---
name: devflow-design
description: Runs Design. Use when explicitly invoked.
disable-model-invocation: true
---

# Design

Apply [devflow](../devflow/SKILL.md) first. Read unless current.
Before choosing a design or asking, read [restraint](../devflow-restraint/SKILL.md).

Use entry targeting. Ask on ambiguity. Search proves neither target nor PR state.

Reads: intent, specs, code, dependencies.
Leaves: [plan.md](assets/plan.md), [spec.md](assets/spec.md) for contracts. [REVIEW.md](assets/REVIEW.md) template.

## Spec and plan

Check project/dependency reuse before coding. Justify tradeoffs and recommend. Reconcile owners. Separate conflicts and proposals. Complete sections once without code. Before committing exclude secrets, local paths, private data, logs.
List choices. Resolve material ones with user before final intent; meanwhile leave intent unchanged and record questions in drafts. Goal/criteria/scope changes: Plan with user. Map criteria to tasks, observable assertions and forbidden outcomes or justify omissions. Fix gaps. Record progress separately.

## Trust or security

Require independent read-only Test-style audit before asking. Show READY naming current design digest from `approval <folder>`. HOLD, missing verdict or changed drafts block Build pending correction, audit and approval.

## Approval

Ask once with scope, consequences, checks and all outstanding `approval <folder>` digests. Honor single-gate requests. Reuse matching approvals. Explicit user approval of that exact proposal covers both gates once. Silence, alternatives or intent alone cannot approve design. Changed proposals need fresh evidence and approval.
1. Run `approve <folder> intent|design <digest> --by <approver>` per approved digest shown, intent first. `--pr <n>` for merged PR approval.
2. In Git commit `approval.json` alone. Verify both via `approval <folder>`.

Bound edits stale affected gates. After required audits ask once for all with diff since recording or explain unavailable history and show current set. Hold Build/review until approved.

Git: reapprove unverified gates after user confirmation. Git-free: accept matching user-approved digests in own copy, otherwise confirm once.

## Exit

- [ ] `build: ready` or confirmed Git-free `unverified (no git)`.
