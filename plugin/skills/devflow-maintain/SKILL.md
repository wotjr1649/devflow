---
name: devflow-maintain
description: "Runs devflow's Maintain stage: incidents, regressions and lessons. Use when the user runs this command."
disable-model-invocation: true
---

# Maintain

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.

Reads: the signal, the affected revision or artifact, its intent, checks and owning contracts.
Leaves: a diagnosis in the report and a new draft intent, or a lesson where it belongs.

## Diagnose

- Reproduce, trace read-only or test the cause before changing anything.
- Tie the signal to the affected revision or artifact; separate observation from diagnosis.
- Cite each claim to a record (path:line, or a command and its output); a claim without one is a hypothesis.
  Redact secrets and private data in quoted records.

## Follow up

- A repeated event reuses its intent; a new one starts Plan with a draft intent linking the signal, and keeps a
  regression check when the defect can be tested.
- A lesson goes where it can be enforced: a test first, else the owning spec or project instruction.

## Exit

- [ ] Signal diagnosed with cited evidence.
- [ ] A draft intent for the user, or the lesson recorded.
