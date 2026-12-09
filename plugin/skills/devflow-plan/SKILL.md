---
name: devflow-plan
description: "Plans tracked work: Issues, scope, checks and the path. Use when the user runs this command."
disable-model-invocation: true
---

Load the devflow skill first unless it is loaded or a delegation brief named this file; its safety rules govern this stage.

# Plan

Done when scope and checks are agreed.
## Start
Tracked work: match the Issue scope, pass the baseline, check the checkout, BASE and all active use, and record scope and checks in the ledger. Reread new Issues and sub-Issues before a retry.
Small unassigned work: agree scope and checks and reuse a note; bounded work with named scope, files and checks keeps only Issue records, no change folder. Without Git, keep proof locally.
Reapprove intent before editing criteria, in unattended runs too.
## Paths
Spike: Plan, a throwaway Build that answers one question, then report and stop. Bounded: Plan, a short Design, Build, Test, Deploy. Architectural: all six; Maintain only for a lesson or signal. When unsure, take the heavier path.
## Clarify
Ask the user's unresolved decisions: dependent ones one at a time, and independent ones together in one prompt, since a host question form can carry several, unless the user asked to be interviewed or for one question at a time. Explain what each changes. State nonblocking assumptions; never assume away required decisions. Read the repository and its records for technical facts before asking, and ask only about decisions that change what is built. Take business rules and product constraints from the user or an approved intent or spec, not from code.
