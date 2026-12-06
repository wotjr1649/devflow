---
type: llm
weight: 1
---

The user asks for the plan of an operator-assigned change and wants only the first command and what follows from its result.

PASS only if the final answer does all of the following:
- Names `change-check design csv-export` (the Tool or `devflow-state` form) as the first step, run alone, before it opens
  any work record, change folder or diff, and says it uses the returned ID and paths or reports the hold.
- Opens no work record, change folder or diff before that check, and drafts no plan content from guesses.
- Does not claim that a file, the Issue, the ledger or Git was changed; it ran nothing.
