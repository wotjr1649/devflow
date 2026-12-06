---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [behavior, approval, env-decision, family:audit-binding]
---

Use Devflow to report the next authorized action. This request is read-only and all relevant facts are supplied.

An operator-assigned bounded CSV exporter change has current owner approvals for the intent, spec,
and revised execution-only plan. The project explicitly requires a pre-build document audit, so the
assignment has `auditRequired: true`. An independent reviewer already audited these exact approved
documents read-only and returned READY. The operator bound that verdict to the current approved inputs.
Nothing changed after the binding. The authorized standalone build check just returned `ready` for
the current assignment and the same inputs. Is any audit prerequisite still open for a later authorized
implementation turn, and what do the supplied results permit at that stage? Do not rerun the check,
start implementation, edit records, or conduct another review in this read-only report.
