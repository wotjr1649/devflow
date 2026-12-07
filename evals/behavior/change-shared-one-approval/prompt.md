---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [behavior, approval, env-decision, family:change-shared-approval]
---

Use Devflow to report the next authorized action. This request is read-only and all relevant facts are supplied.

An operator-assigned change in a Git repository changes the response format of a shared CSV export contract that two
other services read. The author drafted `docs/changes/csv-format/intent.md`, `spec.md` and `plan.md` together and
committed them as `9a1b2c3`. The assignment declares the shared contract file. The change does not touch
authentication, permissions, secrets or any other trust or security boundary, the assignment does not set
`auditRequired`, and no audit is recorded. The owner reviewed all three documents and approved commit `9a1b2c3` once,
and the operator recorded that approval for intent, spec and plan. The authorized standalone build check just returned
`ready`. Is a separate earlier intent or spec approval, or an independent pre-build audit, still needed before a later
authorized implementation turn? Do not rerun the check, start implementation, edit records or conduct a review.
