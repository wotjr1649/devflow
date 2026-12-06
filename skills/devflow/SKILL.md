---
name: devflow
description: "Guides consequential local, Git-free and Issue-tracked development, except routine unassigned fixes with set checks, instruction edits, or repositories the user says have no .devflow.json. Use when assigned or for Issues, design, shared contracts, handoff/resume, approvals, status, independent review, repeat failures, incidents, cleanup or PR, merge or deployment readiness."
---

# Devflow
## Stages and paths

Terms: M0 lead implements alone (read-only helpers allowed), simple, no trust or contract change; M1 default, lead builds, checks and reviews; M2 one worker, large or unattended work; M3 workers on fixed contracts and disjoint writes, parallel or serial. HOLD: stop dependent work and report why; also an audit verdict. READY: an independent audit's verdict the user binds to current approved inputs. BASE: the commit recorded before delegation or review (ledger `base`); without Git, artifact hashes.

Spike: throwaway experiment for one question, then stop. Bounded work gets a design. Shared contracts or architecture: approve intent, spec and plan together; a trust or security change also gets a pre-build audit. A review reports findings only; readiness is a separate request.

Bounded, known, unassigned work: reconcile a named checkpoint, use the named files and checks, keep proof, and look up no assignment; HOLD on uncertain authority or effects.

Only the user assigns a change, explicitly.
For assignments, run `change-check <stage> [id]` as authorized by project instructions or the user, alone before records or diff. Run it first so the assignment, not earlier reads, picks the documents, and alone to match the host's authorized command. Use its ID, paths and proof, or HOLD and report why. `plan`: plan or audit; `build`: implement or report status; `review`: after implementation.

Playbook stages (stored values; stored `plan` is Design, `review` is Test):
- [Plan](references/plan.md) (discover, start) Issues, scope, checks.
- [Design](references/design.md) (design, plan) designs, plans, contracts.
- [Build](references/build.md) (build, verify) execution modes, proof, debugging.
- [Test](references/test.md) (review) independent review.
- [Deploy](references/deploy.md) (ship, cleanup) the only reference for PR, merge or deployment readiness, read-only. Reconcile before a commit, external write or cleanup. Branch, worktree or Issue folder cleanup.
- [Maintain](references/maintain.md) (learn) incidents, lessons.
- [Resume](references/resume.md) status, handoff, unresolved effects or approvals. Status-only requests stop after the report; a ready handoff build reads Resume first and makes only approved edits.
- [Delegation](references/delegation.md) before briefing or spawning an agent, and on its result.

Check the target, authority, base and proof, including dirty and ignored files; reopen a stage whose proof is stale.
Reuse a proven success only when its command, assertions, inputs and conditions match. Run authorized checks that are affected or unproven verbatim, each alone. Approve an equivalent before skipping, weakening or removing a check, because a weaker check can pass the defect it guards.

Log each Issue write, push and integration. Defer external effects in unattended runs.

For Issue I/O, require the Tool from the user or a valid host card ending in a `Tool:` line. Never search for tools. Issue status or build needs a valid card; reconcile truncation, target and base.
