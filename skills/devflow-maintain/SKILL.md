---
name: devflow-maintain
description: Runs Maintain. Use when explicitly invoked.
disable-model-invocation: true
---

# Maintain

Read [devflow](../devflow/SKILL.md) first unless this conversation already read it; the session-start core is not the entry.

Reads: signal, revision/artifact, intent, checks, contracts.
Leaves: diagnosis/limits, fix or lesson.

## Diagnose

Diagnosis alone is read-only. Link signal to revision/artifact. Compare timing and impact against a healthy control. Trace/reproduce before edits. [Diagnose](../devflow/references/diagnosis.md) as needed.
Separate observations and diagnosis. Cite redacted path:line or command/output per claim, else mark hypothetical. Recovery proves no cause.
Missing evidence or no reproduction: leave open with limits, hypotheses and next discriminating check.

## Follow up

Compare prior evidence, scope and fix. Never inherit grants or edit archives. Changed scope returns to Plan.
Only the same event with unchanged criteria reuses intent. Otherwise Plan sizes the fix. Link consequential intent to signal.
After authorized repair recheck original symptom and control. Keep feasible regression tests.

## Exit

- [ ] Report evidence/uncertainty.
- [ ] Open, sized or lesson in test, else spec/instructions.
