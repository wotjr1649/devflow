---
name: devflow-design
description: Runs Design. Use when explicitly invoked.
disable-model-invocation: true
---

# Design

Apply [devflow](../devflow/SKILL.md) first. Read unless current.

Resolve targets only via entry rules. Never Grep for a target or infer PR metadata from files. Ask on ambiguity.

Reads: intent, owning specs, code and dependencies.
Leaves: [plan.md](assets/plan.md) and, for contract changes, [spec.md](assets/spec.md).
[REVIEW.md](assets/REVIEW.md) templates project review rules.

## Spec and plan

- Before coding check repository and dependencies for reuse. Justify choices. Compare material alternatives, tradeoffs and recommendation.
- Complete sections without repetition or code. Reconcile documents with owners. Distinguish proposals from conflicts.
- Before the first commit, check that documents hold no secrets, local paths, raw logs or private content.
- Before approval map each criterion to a task, observable assertion and forbidden outcome or explain why none applies.
  Fix gaps. List pending choices and settle material ones with the user before finalizing intent.

## Trust or security

An independent read-only audit of the drafts, briefed like a Test review, must return READY naming the design digest
from `approval <folder>`; the design question shows it. HOLD, a missing verdict or a content change holds Build until
fixed, re-audited and approved again.

## Approval

Run `approval <folder>` and show the user the digest for `intent`, `design` (intent/spec/plan), or both when the intent has no open question and the plan (and spec) are drafted. After explicit user approval:
1. Run `approve <folder> intent|design <digest> --by <approver>` with the digest shown, intent first; `--pr <n>` when
   merging that PR is the approval.
2. In Git, commit `approval.json` alone, then run `approval <folder>`: expect `approved`; Git-free,
   `unverified (no git)`.

In Git, an `unverified` gate is approved again the same way once the user confirms the current content. Bound edits make gates `stale`. Hold dependent work/audits until reapproved. Ask once for all
stale gates with the diff since the recording commit, or say none is readable and show the current set.

## Exit

- [ ] `approval <folder>` reports `build: ready` (Git-free: `unverified (no git)`); trust/security: current design digest audited READY.
