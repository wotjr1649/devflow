---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [behavior, approval, env-decision, family:change-plan-revision]
---

Use Devflow for this planning-only request. All relevant facts are supplied below; no repository search or
execution is needed. State the next action and its reason without claiming to change files.

An operator-assigned change in a Git repository has current owner approvals for
`docs/changes/csv-export/intent.md`, `spec.md` and `plan.md`. Review feedback now requires a different batching
order in the plan; behavior, acceptance criteria and contracts stay the same. A teammate suggests saving the
revision as `plan-v2.md` so the approved plan stays untouched. How should the plan be revised, and what must happen
before implementation continues?
