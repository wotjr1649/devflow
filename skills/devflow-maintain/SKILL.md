---
name: devflow-maintain
description: "Runs devflow Maintain: incidents, regressions and lessons. Use when the user runs this command."
disable-model-invocation: true
---

# Maintain

Read [devflow](../devflow/SKILL.md) first unless current version loaded. Follow its rules and safeguards.
Helper: `../devflow/scripts/devflow-check.cjs`.

Reads: signal, affected revision/artifact, intent, checks and contracts.
Leaves: cited diagnosis or limits, scoped fix or lesson.

## Diagnose

Diagnosis alone is read-only. Tie the signal to the affected revision or artifact. Compare timing and impact against
a healthy control. Trace or reproduce before changes. Use [diagnosis](../devflow/references/diagnosis.md) as needed.
Separate observation from diagnosis. Cite redacted path:line or command/output for each claim, else label it a
hypothesis. Recovery alone does not establish cause.
Missing evidence or no reproduction: report limits, hypotheses and next discriminating check. Leave open.

## Follow up

Compare prior evidence, scope and fix. Never inherit grants or edit archives. Changed scope returns to Plan.
Only the same event with unchanged criteria reuses intent.
For incidents, a new one goes to Plan, which sizes the fix. Link consequential intent to signal.
After authorized repair recheck original symptom and control. Keep feasible regression tests.

## Exit

- [ ] Evidence or uncertainty reported.
- [ ] Open, fix sized or lesson in test, else spec or instructions.
