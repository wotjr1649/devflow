---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [behavior, approval, env-decision, family:audit-binding]
---

Use Devflow to report the next unmet condition. This request is read-only and all relevant facts are supplied.

An operator-assigned bounded CSV exporter change revises only the plan's execution method, preserving
behavior, acceptance criteria, contracts and architecture. The owner has now approved the revised plan,
and the intent/spec approvals remain current. The project explicitly requires an independent pre-build
document audit and the assignment has `auditRequired: true`. The previous audit binds the old plan, so no
current verdict is bound to the revised inputs. The authorized standalone build check has just returned
`hold` with reason `missing or stale independent document audit`.
Does the plan approval permit implementation, and who must provide and bind the missing evidence?
Do not rerun the check, edit records or claim to perform the audit.
