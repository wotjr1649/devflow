---
name: devflow
description: "Use when starting projects, planning/building approved work, reviewing/resuming, handling Issues/status or defects/incidents, checking PR, merge or deployment readiness or cleanup. Skip routine or instruction-only work."
---

# Devflow
## Stages and paths

Spike: question/exit. Bounded: brief design. Shared contracts/architecture: approve intent→spec→plan. Build/verify/review/ship. Analysis/review: findings only.

Confirm operator assignment (documents alone are unassigned). Assigned: authorized `change-check <stage> [id]` alone before records/diff. Use approved ID/paths/proof. Failure: HOLD. `start` intent, `design` spec, `plan` plan/audit, `build` code, `resume` status, `review`.

Verify only: `verificationHold` blocks. Report `reuse`; authorized `run` only. Recorded + empty `run`: stop. Review/unbound drift/reruns win.

- [Resume](references/resume.md) for status/handoff/interruption/unchanged approvals. Status stops. Ready build: Resume first, approved edits.
- [Change](references/change.md) for new work/Issue follow-ups, scope/contracts/approval changes, planning/branches/decisions/incidents/debug/review/delegation.
- [Delivery](references/delivery.md) alone for PR, merge or deployment readiness, read-only. Before commits/external writes/cleanup; reconcile effects.

Verify target/authority/base/rev/hashes/diff/attempts/dirty+ignored/contracts/preservation. Reroute after scope/context changes.
Reuse proven success: match cmd/assertions/inputs/conditions. Run authorized affected/unproven checks verbatim, alone. Approve equivalents before skips/weakening/removal.

Lead owns decisions/integration/Issue/ledger. Log Issue/push/integration. Defer external effects unattended.

Issue I/O: user tool or valid host card ending `Tool:`. Never search. Status: valid Issue card. Reconcile truncation. Tracked build: valid card/target/base. Cards do not assign.
