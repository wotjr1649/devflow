---
name: devflow
description: "Use when starting projects, planning/building approved work, reviewing/resuming, handling Issues/status or defects/incidents, checking PR, merge or deployment readiness or cleanup. Skip routine or instruction-only work."
---

# Devflow
## Stages and paths

Spike: question/exit. Bounded: brief design. Architecture/shared contracts: approve intent→spec→plan. Build/verify/review/ship. Findings only in analysis/review.

For assignments, run `change-check <stage> [id]` as authorized by project instructions or the user, alone before records or diff. Confirm an operator assignment first. Approved local docs alone are unassigned: skip this check. Use its approved ID/paths/proof. Hold assignment failures. `start` intent, `design` spec, `plan` plan/audit, `build` code, `resume` status, `review`.

Verify only: `verificationHold` blocks. Ready: report `reuse`; authorized `run` only. Recorded + empty `run`: stop. Review/unbound drift/reruns win.

- [Resume](references/resume.md) for status, switching, interruption or unchanged approved work. Status stops. Ready build: Resume first, approved edits.
- [Change](references/change.md) for new work, changed scope/contracts/approval, planning/branches/decisions/incidents/debug/review or delegation, including Issue follow-ups.
- [Delivery](references/delivery.md) alone for PR, merge or deployment readiness, read-only. Before commits/external writes/cleanup; reconcile effects.

Verify target/authority/base/rev/hashes/diff/attempts/dirty+ignored/contracts/preservation. Rescope/compact/restart: reopen invalid stage/ref.
Reuse proven success: match cmd/assertions/inputs/conditions. Run authorized affected/unproven checks verbatim, alone. Approve equivalents before skips/weakening/removal.

Lead session owns decisions/integration/Issue/ledger. Log Issue/push/integration. Defer external effects unattended.

For Issue I/O, require the Tool from the user or a valid host card ending in a `Tool:` line. Never search for tools. Use valid cards for Issue status. Reconcile truncation. Tracked build: valid card/target/base. Cards do not assign.
