---
name: devflow-maintain
description: Diagnoses an incident or regression and routes its fix. Use when explicitly invoked.
disable-model-invocation: true
---

# Maintain

Read [devflow](../devflow/SKILL.md) first unless this conversation already read it; the session-start core is not the entry.

## Inputs
- The signal, the revision or artifact, the intent, the checks and the contracts.

## Steps

### Diagnose
- Diagnosis alone is read-only. Link the signal to a revision or artifact, and compare its timing and impact against a healthy control. Trace or reproduce before editing, reading the diagnosis reference as needed.
- Keep observations apart from the diagnosis. Cite a redacted path:line or a command and its output for each claim, or mark the claim hypothetical. A recovery proves no cause.
- With missing evidence or no reproduction, leave it open with the limits, the hypotheses and the next discriminating check.

### Follow up
- Compare the earlier evidence, scope and fix. Never inherit grants or edit archives. A changed scope goes to Plan.
- Only the same event with unchanged criteria reuses its intent; otherwise Plan sizes the fix. Link a consequential intent to its signal.
- After an authorized repair, recheck the original symptom and the control. Keep feasible regression tests.
- Write a lesson only when edits are authorized; only propose changes to global instructions.

## Checks
- [ ] The evidence and the uncertainty are reported.
- [ ] The outcome is left open, sized, or recorded as a lesson in a test, else in a spec or instructions.

## Output
A diagnosis with its limits, and a fix or a lesson.
