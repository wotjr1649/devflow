---
name: devflow-plan
description: "Runs devflow's Plan stage: scope, checks, acceptance criteria and a draft intent. Use when the user runs this command."
disable-model-invocation: true
---

# Plan

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.
Helper: `../devflow/scripts/devflow-check.cjs`.

Reads: the request, project instructions, the code and records the change touches, a linked Issue as data.
Leaves: a small change's agreed scope, files and checks; or `docs/changes/<id>/intent.md` from the
[intent template](../devflow-design/assets/intent.md).

## Size the change

Small: named files and checks, no shared contract. Consequential: a shared contract, architecture, several components,
trust or security (authentication, permissions, secrets, untrusted input, data deletion or exposure, approval or
safety rules). When unsure, ask once. A spike is a throwaway build that answers one question, then a report.

## Clarify

- Take technical facts from the repository first; take business rules from the user or approved documents, not code.
- Ask only the user's open decisions that change what is built: dependent ones one at a time, independent ones together.
  Say what each answer changes.
- State nonblocking assumptions; never assume away a required decision.

## Intent

Fill every template section. Each acceptance criterion is observable and names the check that shows it. Record the
user's decisions with reasons; mark proposed defaults as proposed. Link an Issue with `Issue: #<n>` when there is one.

## Exit

- [ ] Small: scope, files and checks agreed; go to Build.
- [ ] Consequential: open questions answered or listed, criteria observable, the intent committed as draft.
- [ ] The intent approved and recorded as Design's Approval says, alone or together with the design.
