---
name: devflow-design
description: "Runs devflow's Design stage: spec, plan, audits and approval. Use when the user runs this command."
disable-model-invocation: true
---

# Design

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.

Reads: the approved intent, owning specs (`docs/specs/` or the project's equivalent), the code and dependencies involved.
Leaves: `spec.md` when contracts change and `plan.md`, from [spec](assets/spec.md) and [plan](assets/plan.md), each
approved by the user; [REVIEW.md](assets/REVIEW.md) is a template for a project's review rules.

## Spec and plan

- Before new code, search the repository and its dependencies for a helper or pattern to reuse; record what is reused
  or why not. For a material choice, compare viable alternatives with trade-offs and a recommendation.
- Spec: rules, a criterion-to-assertion table (input, expected effect, what must not happen), contracts changed,
  preservation. One fact in one place.
- Plan: files and order, interfaces, commands with expected assertions, risks and undo. No code bodies, no results.
- Reconcile intent, spec and plan with owning specs; tell a proposed contract change from a contradiction. Every
  criterion maps to a task and an assertion.
- Committed documents hold only publishable text: no secrets, local absolute paths, raw logs or private content. Check
  before the first commit, since history keeps it.

## Trust or security

An independent read-only audit, briefed like a Test review, of intent, spec and plan must return READY naming the
design digest from `approval <folder>` before Build. HOLD, a missing verdict or a content change holds Build until
fixed, re-audited and approved again.

## Approval

Run `approval <folder>` and show the user the digest of the gate to approve: `intent`, or `design` (intent, spec and
plan as one set). After the user approves that content in the conversation:
1. Run `approve <folder> intent|design <digest> --by <approver>` with the digest shown; `--pr <n>` when approval is
   merging that PR.
2. Commit `approval.json` alone, then run `approval <folder>`: the gate must report `approved`.

In Git, an `unverified` gate is approved again the same way once the user confirms the current content. An edit to a
bound document makes its gate `stale`: dependent work and affected audits hold until the user approves again.

## Exit

- [ ] `approval <folder>` reports `build: ready`; a trust or security change has a READY audit of the current design
  digest.
