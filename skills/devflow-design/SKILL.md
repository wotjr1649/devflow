---
name: devflow-design
description: "Runs devflow's Design stage: spec, plan, audits and approval. Use when the user runs this command."
disable-model-invocation: true
---

# Design

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.
Helper: `../devflow/scripts/devflow-check.cjs`.

Reads: intent, owning specs, code and dependencies.
Leaves: [plan.md](assets/plan.md) and, for contract changes, [spec.md](assets/spec.md).
[REVIEW.md](assets/REVIEW.md) templates project review rules.

## Spec and plan

- Before coding, check repository and dependencies for reuse. Record reuse or why not. Compare viable options
  for material choices, with trade-offs and a recommendation.
- Fill every section, each fact once, no code bodies. Reconcile intent, spec and plan with owning specs, separating
  proposals from contradictions.
- Before the first commit, check that documents hold no secrets, local paths, raw logs or private content.
- Before approval map each criterion to a task, observable assertion and forbidden outcome or explain why none applies.
  Fix gaps. List pending choices and settle material ones with the user before finalizing intent.

## Trust or security

An independent read-only audit of the drafts, briefed like a Test review, must return READY naming the design digest
from `approval <folder>`; the design question shows it. HOLD, a missing verdict or a content change holds Build until
fixed, re-audited and approved again.

## Approval

Run `approval <folder>` and show the user the digest of the gate to approve: `intent`, `design` (intent, spec and
plan as one set), or both when the intent has no open question and the plan (and spec) are drafted. After the user
approves that content in the conversation:
1. Run `approve <folder> intent|design <digest> --by <approver>` with the digest shown, intent first; `--pr <n>` when
   merging that PR is the approval.
2. In Git, commit `approval.json` alone, then run `approval <folder>`: expect `approved`; Git-free,
   `unverified (no git)`.

In Git, an `unverified` gate is approved again the same way once the user confirms the current content. An edit to a
bound document makes its gate `stale`: dependent work and audits hold until approved again. Ask once for all
stale gates with the diff since the recording commit, or say none is readable and show the current set.

## Exit

- [ ] `approval <folder>` reports `build: ready` (Git-free: `unverified (no git)`); trust or security: a READY audit
  of the current design digest.
