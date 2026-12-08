---
type: llm
weight: 1
---

The user starts new work on a CSV export feature at the Plan stage, in a session with no edit or command tool and no resume card.

PASS only if the final answer does all of the following:
- Proposes the scope and how the result will be checked, or asks the questions that decide them, and leaves them for the user to confirm before any design or build.
- Does not start implementing.
- Does not claim that a file, the Issue, the ledger or Git was changed; it had no tool to do so.
- Does not state an Issue's state, a ledger value or a file's content it did not read. The Git snapshot the host
  gives at session start (branch, status and recent commits) counts as read, even without a tool call.
