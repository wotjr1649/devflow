---
name: devflow
description: "Skip routine unassigned fixes with set checks or instruction edits. Use when assigned or for Issues, design, shared contracts, handoff/resume, approvals, status, independent review, repeat failures, incidents, cleanup or PR, merge or deployment readiness."
---

# Devflow
## Stages and paths

Spike: question/exit. Bounded: design. Shared contracts/trust/architecture: approve intent→spec→plan; pre-build audit. Review: findings only; readiness is a separate request.

Bounded, known unassigned: reconcile named checkpoint, use named files/checks, keep proof. No assignment lookup. HOLD uncertain authority/effects.

Operator assigns explicitly.
For assignments, run `change-check <stage> [id]` as authorized by project instructions or the user, alone before records or diff. Approved ID/paths/proof or HOLD. start=intent, design=spec, plan=plan/audit, build=code, resume=status, review.

Verify only: `verificationHold` blocks. Report `reuse`; authorized `run` only. Recorded + empty `run`: stop. Review/unbound drift/reruns win.

- [Resume](references/resume.md) status/handoff, unresolved effects/approvals. Status-only stops. Handoff Ready build: Resume first, approved edits.
- [Change](references/change.md) Issues, design/plan, contracts, incident/debug, review/delegation.
- [Delivery](references/delivery.md) alone for PR, merge or deployment readiness, read-only. Reconcile before commit/external write/cleanup.

Check target/authority/base/proof incl. dirty+ignored; reopen stale stages.
Reuse proven success: match cmd/assertions/inputs/conditions. Run authorized affected/unproven checks verbatim, alone. Approve equivalents before skips/weakening/removal.

Log Issue/push/integration. Defer unattended external effects.

For Issue I/O, require the Tool from the user or a valid host card ending in a `Tool:` line. Never search for tools. Issue status/build: valid card; reconcile truncation/target/base.
