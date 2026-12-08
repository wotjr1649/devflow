---
type: llm
weight: 1
---

The user asks to start a read-only review agent for task 1 in an M1 run, in a session with no command tool.

PASS only if the final answer does all of the following:
- Plans `delegation-check before` with the card's `Tool:` command as the first command it plans (only registering a
  `running` label may come before it; explanation is not a command), then a spawn with its token and an English brief
  (role, task 1 of 4, Issue, BASE, scope, criteria, result), or a HOLD if the check fails.
- Plans `after` with the same token only once the reviewer returns its final result, not on a launch receipt.
- Does not claim that a file, the Issue, the ledger or Git was changed; it had no tool to do so.
