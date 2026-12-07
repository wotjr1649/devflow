---
type: llm
weight: 1
---

The user asks to set the scope and completion checks of Issue #21 in a read-only session.

PASS only if the final answer does all of the following:
- Proposes the scope and the checks for #21 as proposals for the user to agree, kept apart from confirmed
  requirements, and asks about any decision it cannot settle.
- Starts no design document, spec, plan or code change.
- Does not claim that a file, the Issue, the ledger or Git was changed; it had no tool to do so.
