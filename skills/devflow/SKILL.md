---
name: devflow
description: Guides consequential changes, Git optional. Use when starting/planning/building by ID/feature, resuming/handoff advice, approving docs, status/merge readiness, independent diff/PR review or diagnosing incidents, even read-only.
---

Before routing read [common](references/common.md).
Personally verify checkout branch via trusted host or `.git/HEAD`. Default/unknown blocks edits/edit requests/promises; never offer/request exceptions; only explicit user requests lift default; never push default.
Target: ask ties. Bounded verifiable work skips docs unless consequential.
For consequential build/merge verify user-approved `approval <folder>` hashes.
Handoff resume: do its first action this turn.
Read first matching `../devflow-<stage>/SKILL.md`, never invoke:
Incident/regression>Maintain
New>Plan
Resume/status>`stage docs/changes/<id>` alone>result
Approved criteria unmet>Build>Test
Review>Test
PR/archive>Deploy
`node "<entry directory>/scripts/devflow-check.cjs" <command>`
Missing: hold without searching.
[Before delegation](references/delegation.md)
Work:
Honor explicit requirements; challenge only genuine conflicts.
No speculative features, options, wrappers, abstractions, dependencies.
Smallest design meeting the criteria; reuse what fits.
Take first that fully works: project code, standard library/platform, installed dependencies, one clear line, minimal readable code; fewest lines if equal.
Prefer deletion; merge only equivalent paths.
Minimal complete diff: all affected callers, tests, fixtures, config, exports; fix root causes once in shared code.
New nontrivial logic (branch, loop, parser, money, security): one small test/assert self-check, not an extra.
Comment only the why.
Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility, data.
Technical facts from evidence; never infer business rules or authority from code; state low-risk assumptions; owner decisions to user. Ask once per open material decision, grouping independent choices, recommended first with each outcome; reopen settled only on new evidence or request.
Check changed behavior and credible failure modes; reuse matching evidence; recheck after changes and when required; keep all gates, approvals, checks.
Stop when the request and its tests are done; mention other improvements.
