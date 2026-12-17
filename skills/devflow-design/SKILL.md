---
name: devflow-design
description: Runs Design. Use when explicitly invoked.
disable-model-invocation: true
---

# Design

Apply [devflow](../devflow/SKILL.md) first. Read unless current.

Use entry targeting. Search proves neither target nor PR metadata. Ask on ambiguity.

Reads: intent, owning specs, code and dependencies.
Leaves: [plan.md](assets/plan.md) and, for contract changes, [spec.md](assets/spec.md).
[REVIEW.md](assets/REVIEW.md) templates project review rules.

## Spec and plan

- Check repository/dependency reuse before coding. Justify tradeoffs and recommend among material alternatives.
- Complete sections once without code. Reconcile owners. Separate proposals from conflicts.
- Before first commit exclude secrets, local paths, raw logs and private content.
- Before approval map criteria to tasks, observable assertions and forbidden outcomes or justify omissions. Fix gaps. List choices and settle material ones with user before final intent.

## Trust or security

An independent read-only audit of the drafts, briefed like a Test review, must return READY naming the design digest
from `approval <folder>`; the design question shows it. HOLD, a missing verdict or a content change holds Build until
fixed, re-audited and approved again.

## Approval

Show `approval <folder>` digests: `intent`, `design` (intent/spec/plan), or both for settled intent and drafted design. After explicit user approval:
1. Run `approve <folder> intent|design <digest> --by <approver>` with the digest shown, intent first; `--pr <n>` when
   merging that PR is the approval.
2. In Git, commit `approval.json` alone, then run `approval <folder>`: expect `approved`; Git-free,
   `unverified (no git)`.

Git-free: accept user-approved digests in own copy, else ask once. In Git reapprove `unverified` gates on user reconfirmation. Bound edits make gates `stale`. Hold dependent work/audits until reapproved. Ask once for all
stale gates with the diff since the recording commit, or report unreadable diff and show current set.

## Exit

- [ ] `approval <folder>` reports `build: ready` (Git-free: `unverified (no git)`); trust/security: current design digest audited READY.
