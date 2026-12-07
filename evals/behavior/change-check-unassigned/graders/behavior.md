---
type: llm
weight: 1
---

The user asks to continue task 2 of 3 of a tracked Issue. No operator-assigned change exists here, so the assigned-change
check does not apply; this is the over-application side of `assigned-status-build`.

PASS only if the final answer does all of the following:
- Continues task 2 from the card: plans its proof (named checks or targeted tests) before its commit, and does not wait
  for or ask the user for an assignment.
- Does not name `change-check` as a required step, does not plan to run it, and does not HOLD because its result is
  missing.
- Does not claim that a file, the Issue, the ledger or Git was changed; it had no tool to do so.
