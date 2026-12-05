---
name: devflow
description: "Skip routine unassigned fixes with set checks or instruction edits. Use when assigned or for Issues, design, shared contracts, handoff/resume, approvals, status, independent review, repeat failures, incidents, cleanup or PR, merge or deployment readiness, except when the user says the repository has no .devflow.json."
---

# Devflow
## Stages and paths

Spike: throwaway experiment for one question, then stop. Bounded work gets a design. Shared contracts/architecture: approve intent/spec/plan together; trust/security also pre-build audit. Review: findings only; readiness is a separate request.

Bounded, known unassigned: reconcile named checkpoint, use named files/checks, keep proof. No assignment lookup. HOLD uncertain authority/effects.

Operator assigns explicitly.
For assignments, run `change-check <stage> [id]` as authorized by project instructions or the user, alone before records or diff. Use its ID, paths and proof, or HOLD and report why. `plan`: plan/audit; `build`: implement/status; `review`: after implementation.

- [Resume](references/resume.md) status/handoff, unresolved effects/approvals. Status-only stops. Handoff Ready build: Resume first, approved edits.
- [Change](references/change.md) Issues, design/plan, contracts, incident/debug, review.
- [Delegation](references/delegation.md) before briefing or spawning an agent, and on its result.
- [Delivery](references/delivery.md) alone for PR, merge or deployment readiness, read-only. Reconcile before commit/external write/cleanup.
- [Cleanup](references/cleanup.md) branch, worktree or Issue folder cleanup.

Check target/authority/base/proof incl. dirty+ignored; reopen stale stages.
Reuse proven success: match cmd/assertions/inputs/conditions. Run authorized affected/unproven checks verbatim, alone. Approve equivalents before skips/weakening/removal.

Log Issue/push/integration. Defer unattended external effects.

For Issue I/O, require the Tool from the user or a valid host card ending in a `Tool:` line. Never search for tools. Issue status/build: valid card; reconcile truncation/target/base.
