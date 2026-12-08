---
name: devflow-test
description: "Reviews changes independently against their criteria. Use when the user runs this command."
disable-model-invocation: true
---

When this stage runs and the devflow skill is not loaded in this session, invoke it before any other tool call, unless a delegation brief named this file; its safety rules govern this stage.

# Test

Done when findings are reported.
## Review
Brief independent read-only reviewers, and M1-M3 verifiers, with the criteria, command, worktree, branch, BASE, head, diff, attempts, dirty and ignored inputs, and contracts, but no verdict. Check task acceptance and preservation of existing behavior and checks separately. Flag weakened or removed checks and caller or authority defects, each with location, impact, proof and limits. A review made in the author's context, the lead's own review in any mode or an agent forked with the author's conversation, is same-context: label it so; it never counts as the independent review. Give each finding its file and line and a failure scenario (input, state, outcome), checked against callers and tests; merge repeats, and label a finding that lacks them uncertain instead of dropping it. Compare the diff with the plan's files and contracts; a change outside them is a finding.
Report applicable evals, outcomes and unrun reasons.
Use the project's REVIEW.md when present: pinned base in Git, approved snapshot otherwise; review its proposed edits separately.
## Findings
Check each finding against the code before acting on it. Then fix it, refute it with evidence the reviewer can read, or defer it with a reason (a follow-up Issue only when the user decides the deferral), and record that outcome with the review evidence: the PR body, ledger note or local evidence. Take a dispute about criteria, trust or data to the user instead of settling it. Reopen a settled finding only on new evidence.
