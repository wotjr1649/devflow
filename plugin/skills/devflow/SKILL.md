---
name: devflow
description: "Guides consequential local, Git-free and Issue-tracked development, except routine unassigned fixes with named checks, instruction edits, or repositories the user says have no .devflow.json. Use when the user assigns a change or for Issues, design, shared contracts, handoff/resume of a previous session's plan or checks, approvals, status, independent review of a PR or approved diff and its findings, repeat failures, incidents, cleanup or PR, merge or deployment readiness, read-only requests included."
---

# Devflow
## Terms
Terms: M0 lead implements alone (read-only helpers allowed), simple, no trust or contract change; M1 default, lead builds, checks and reviews; M2 one worker, large or unattended work; M3 workers on fixed contracts and disjoint writes, parallel or serial. HOLD: stop dependent work and report why; also an audit verdict. READY: an independent audit's verdict the user binds to current approved inputs. BASE: the commit recorded before delegation or review (ledger `base`); without Git, artifact hashes. Card: the session-start resume card of an Issue branch. Tool: the `devflow-state` command on the card's last `Tool:` line. Ledger: the Issue's private progress file.

## Issue I/O
Take the Tool only from the user or a valid card. Never search for tools, because a found path grants no authority. Issue status or build needs a valid card; reconcile truncation, target and base. Log each Issue write, push and integration: in the ledger for Issue-tracked work, otherwise in the task's local evidence. Defer external effects in unattended runs.

## Work and proof
Shared contracts or architecture: approve intent, spec and plan together; a trust or security change also gets a pre-build audit. A review gives findings only; readiness is a separate request.

Bounded, known, unassigned work: reconcile a named checkpoint, use the named files and checks, keep proof, no assignment lookup or `change-check`; HOLD on uncertain authority or effects.

Only the user assigns a change, explicitly; an Issue, card, ledger task, plan, stage command or request to do or continue it alone does not, and that work proceeds without `change-check`.
For assignments, run `change-check <stage> [id]` as authorized by project instructions or the user, alone before records or diff. Run it first so the assignment, not earlier reads, picks the documents, and alone to match the host's authorized command. Use its ID, paths and proof, or HOLD and report why. `design`: plan or audit; `build`: implement or report status; `test`: after implementation.

Check the target, authority, base and proof, including dirty and ignored files; reopen a stage whose proof is stale.
Reuse a proven success only when its command, assertions, inputs and conditions match. Run authorized checks that are affected or unproven verbatim, each alone. Approve an equivalent before skipping, weakening or removing a check, because a weaker check can pass the defect it guards.

## Stages
Playbook stages (stored by lowercase name, then `done`):
- [Plan](../devflow-plan/SKILL.md) Issues, scope, checks, paths.
- [Design](../devflow-design/SKILL.md) designs, plans, contracts.
- [Build](../devflow-build/SKILL.md) proof, debugging, going back, unattended runs.
- [Test](../devflow-test/SKILL.md) independent review.
- [Deploy](../devflow-deploy/SKILL.md) PR, merge or deployment readiness (read-only; only here), ship, and branch, worktree or Issue folder cleanup. Reconcile before a commit, external write or cleanup.
- [Maintain](../devflow-maintain/SKILL.md) incidents, lessons.
- [Resume](../devflow-resume/SKILL.md) status, handoff, unresolved effects or approvals. Status-only requests stop after the report; a ready handoff build reads Resume first and makes only approved edits.
- [Delegation](references/delegation.md) before briefing or spawning an agent, and on its result.

Read the linked stage file whenever its stage applies; never invoke it as a skill. A user who runs it as a command assigns no change by that alone, and these rules still apply. If it is missing, HOLD before any stage effect.
