---
name: devflow-maintain
description: "Runs devflow's Maintain stage: incidents, regressions and lessons. Use when the user runs this command."
disable-model-invocation: true
---

# Maintain

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.
Helper: `../devflow/scripts/devflow-check.cjs`.

Reads: the signal, the affected revision or artifact, its intent, checks and owning contracts.
Leaves: a diagnosis in the report and a fix sized by Plan, or a lesson where it belongs.

## Diagnose

- Reproduce, trace read-only or test the cause before changing anything. Read the [diagnosis](../devflow/references/diagnosis.md) reference as needed.
- Tie the signal to the affected revision or artifact; separate observation from diagnosis.
- Cite each claim to a record (path:line, or a command and its output); a claim without one is a hypothesis.
  Redact secrets and private data in quoted records.

## Follow up

- A repeated event reuses its intent; a new one goes to Plan, which sizes the fix: a small change, or a draft intent
  linking the signal. Keep a regression check when the defect can be tested.
- A lesson goes where it can be enforced: a test first, else the owning spec or project instruction.

## Exit

- [ ] Signal diagnosed with cited evidence.
- [ ] The fix sized by Plan, or the lesson recorded.
