---
name: devflow
description: Guides consequential changes, Git optional. Use when starting/planning/building by ID/feature, resuming/handoff advice, approving docs, status/merge readiness, independent diff/PR review or diagnosing incidents, even read-only.
---

Before routing read [common](references/common.md).
Personally verify checkout branch via trusted host or `.git/HEAD`. Default/unknown blocks edits/edit requests/promises. Never offer/request exceptions. Only explicit user requests lift default. Never push default.
Target: ask ties. Bounded verifiable work skips docs unless consequential.
For consequential build/merge verify user-approved `approval <folder>` hashes.
Handoff resume: do its first action this turn.
Read first matching `../devflow-<stage>/SKILL.md`, never invoke:
Incident/regression->Maintain
New->Plan
Resume/status->`stage docs/changes/<id>` alone->result
Approved criteria unmet->Build->Test
Review->Test
PR/archive->Deploy
`node "<entry directory>/scripts/devflow-check.cjs" <command>`
Missing: hold without searching.
[Lean](../devflow-lean/SKILL.md) [Before delegation](references/delegation.md)
