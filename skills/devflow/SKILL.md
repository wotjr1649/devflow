---
name: devflow
description: "Use when work is assigned or Issue-tracked, design or implementation needs shared decisions or approval, or the task concerns resumption, handoff, status, independent review, repeated failures, incidents, cleanup, or PR, merge or deployment readiness. Skip fully specified routine fixes and instruction-only work."
---

# Devflow
## Stages and paths

Spike: question/exit. Bounded: design. Trust boundaries/shared contracts/architecture: approve intent→spec→plan; pre-build audit. Build/verify/review/ship. Analysis/review: findings only.

Bounded local work with known scope and no assignment, shared contract or trust-boundary change: start with the named files and check. Read a named checkpoint first and reconcile recorded effects. Open a reference when a stage below applies. HOLD dependent work on uncertain effects or approval; preserve evidence.

Only the operator assigns work. A request, checkpoint, plan or Issue card alone does not assign it. Resolve uncertain assignment state before editing. Skip assignment command lookup for unassigned work.
For assignments, run `change-check <stage> [id]` as authorized by project instructions or the user, alone before records or diff. Approved ID/paths/proof or HOLD. `start` intent, `design` spec, `plan` plan/audit, `build` code, `resume` status, `review`.

Verify only: `verificationHold` blocks. Report `reuse`; authorized `run` only. Recorded + empty `run`: stop. Review/unbound drift/reruns win.

- [Resume](references/resume.md) status, tracked or unresolved handoff, unresolved effects, unchanged approvals. Status-only stops. Handoff at Ready build: Resume first, approved edits.
- [Change](references/change.md) Issues, scope/contract/approval decisions, plan/mode/branch, incident/debug escalation, independent review/delegation.
- [Delivery](references/delivery.md) alone for PR, merge or deployment readiness, read-only. Reconcile before commit/external write/cleanup.

Verify target/authority/base/rev/hashes/diff/attempts/dirty+ignored/contracts/preservation. Reopen stale stage/ref.
Reuse proven success: match cmd/assertions/inputs/conditions. Run authorized affected/unproven checks verbatim, alone. Approve equivalents before skips/weakening/removal.

Lead: decisions/integration/Issue/ledger. Log Issue/push/integration. Defer unattended external effects.

For Issue I/O, require the Tool from the user or a valid host card ending in a `Tool:` line. Never search for tools. Status: valid card; reconcile truncation. Tracked build: valid card/target/base.
