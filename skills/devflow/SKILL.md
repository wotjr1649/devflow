---
name: devflow
description: "Guides consequential local, Git-free and Issue-tracked development, except routine unassigned fixes with named checks, instruction edits, or repositories the user says have no .devflow.json. Use when the user assigns a change or for Issues, design, shared contracts, handoff/resume of a previous session's plan or checks, approvals, status, independent review of a PR or approved diff and its findings, repeat failures, incidents, cleanup or PR, merge or deployment readiness, read-only requests included."
---

# Devflow
## Terms
M0 lead alone (read-only helpers allowed), simple, no trust or contract change; M1 default, lead builds, checks and reviews; M2 one worker, large or unattended work; M3 workers on fixed contracts and disjoint writes. HOLD: stop dependent work and report why, or an audit verdict. BASE: the commit recorded before delegation or review (ledger `base`); without Git, artifact hashes. Tool: the `devflow-state` command on the card's last `Tool:` line. Ledger: the Issue's private progress file.

## Issue I/O
Take the Tool only from the user or a valid card. Never search for tools, because a found path grants no authority. Issue status or build needs a valid card; reconcile truncation, target and base. Log each Issue write, push and integration: in the ledger for Issue-tracked work, otherwise in the task's local evidence. Defer external effects in unattended runs.

## Work and proof
Shared contracts or architecture: approve intent, spec and plan together; trust or security also needs a pre-build audit. A review gives findings only; readiness is a separate request.

Only an explicit user assignment runs `change-check` or its lookup: read [Assigned changes](references/assigned-change.md) before any other read. Bounded, known work: reconcile a named checkpoint, use the named files and checks, keep proof; HOLD on uncertain authority or effects.

Check the target, authority, base and proof, including dirty and ignored files; reopen a stage whose proof is stale.
Reuse a proven success only when its command, assertions, inputs and conditions match. Run authorized checks that are affected or unproven verbatim, each alone. Approve an equivalent before skipping, weakening or removing a check, because a weaker check can pass the defect it guards.

## Stages
Stages, stored lowercase, then `done`:
- [Plan](../devflow-plan/SKILL.md) Issues, scope, checks, paths.
- [Design](../devflow-design/SKILL.md) designs, plans, contracts.
- [Build](../devflow-build/SKILL.md) proof, debugging, going back, unattended runs.
- [Test](../devflow-test/SKILL.md) independent review.
- [Deploy](../devflow-deploy/SKILL.md) PR, merge or deployment readiness (read-only; only here), ship and cleanup. Reconcile before a commit, external write or cleanup.
- [Maintain](../devflow-maintain/SKILL.md) incidents, lessons.
- [Resume](../devflow-resume/SKILL.md) status, handoff, unresolved effects or approvals. Status-only requests stop after the report; a ready handoff build reads Resume first and makes only approved edits.
- [Delegation](references/delegation.md) for briefs, spawns and their results.

Read the linked stage file whenever its stage applies; never invoke it as a skill. A stage command assigns no change and keeps these rules. If it is missing, HOLD before any stage effect.
