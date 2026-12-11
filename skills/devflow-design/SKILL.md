---
name: devflow-design
description: "Runs devflow's Design stage: spec, plan, audits and approval. Use when the user runs this command."
disable-model-invocation: true
---

# Design

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.
Helper: `../devflow/scripts/devflow-check.cjs`.

Reads: the intent, owning specs (`docs/specs/` or equivalent), the code and dependencies.
Leaves: `spec.md` when contracts change and `plan.md`, from [spec](assets/spec.md) and [plan](assets/plan.md);
[REVIEW.md](assets/REVIEW.md) templates a project's review rules.

## Spec and plan

- Before new code, look in the repository and dependencies for something to reuse; record what is reused or why
  not. For a material choice, compare viable alternatives with trade-offs and a recommendation.
- Fill every template section: one fact in one place, each criterion mapped to a task and assertion, no code bodies.
- Reconcile intent, spec and plan with owning specs; tell a proposed contract change from a contradiction.
- Before the first commit, check that documents hold no secrets, local paths, raw logs or private content.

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
