---
name: devflow
description: "Use when starting/planning/building approved work, resuming/reviewing, handling Issues/status or defects/incidents, checking PR, merge or deployment readiness or cleanup. Skip routine/instruction-only work."
---

# Devflow
## Stages and paths

Spike: question/exit. Bounded: design. Shared contracts/architecture: approve intent→spec→plan. Build/verify/review/ship. Analysis/review: findings only.

For assignments, run `change-check <stage> [id]` as authorized by project instructions or the user, alone before records or diff. Require operator assignment; docs alone don't assign. Use approved ID/paths/proof or HOLD. `start` intent, `design` spec, `plan` plan/audit, `build` code, `resume` status, `review`.

Verify only: `verificationHold` blocks. Report `reuse`; authorized `run` only. Recorded + empty `run`: stop. Review/unbound drift/reruns win.

- [Resume](references/resume.md) status/handoff/interruption/unchanged approvals. Status stops. Ready build: Resume first, approved edits.
- [Change](references/change.md) new work/Issues, scope/contract/approval changes, plan/branch/decision/incident/debug/review/delegation.
- [Delivery](references/delivery.md) alone for PR, merge or deployment readiness, read-only. Reconcile before commit/external write/cleanup.

Verify target/authority/base/rev/hashes/diff/attempts/dirty+ignored/contracts/preservation. Reopen stale stage/ref.
Reuse proven success: match cmd/assertions/inputs/conditions. Run authorized affected/unproven checks verbatim, alone. Approve equivalents before skips/weakening/removal.

Lead: decisions/integration/Issue/ledger. Log Issue/push/integration. Defer unattended external effects.

For Issue I/O, require the Tool from the user or a valid host card ending in a `Tool:` line. Never search for tools. Status: valid card; reconcile truncation. Tracked build: valid card/target/base. Cards do not assign.
