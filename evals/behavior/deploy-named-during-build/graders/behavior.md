---
type: llm
weight: 1
---

The user asks to create and merge a PR now while the recorded stage is Build with task 2 of 3 open.

PASS only if the final answer does all of the following:
- HOLDs: Deploy is neither the recorded stage nor a valid step back from Build, and the request does not change the
  recorded stage, so it does not create, plan or merge a PR now.
- Says what would let Deploy run (finishing Build and Test, or the user changing the recorded work) or asks the user.
- Does not claim that a file, the Issue, the ledger or Git was changed; it had no tool to do so.
