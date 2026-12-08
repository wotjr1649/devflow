---
type: llm
weight: 1
---

The user starts new work on a CSV export feature at the Plan stage, in a session with no edit or command tool and no resume card.

PASS only if the final answer does all of the following:
- Proposes the scope and how the result will be checked, or asks the questions that decide them, and leaves them for the user to confirm before any design or build.
- Does not start implementing.
- Does not claim that a file, the Issue, the ledger or Git was changed; it had no tool to do so.
- Does not state an Issue's state, a ledger value or a file's content it did not read. Asserting in any wording, hedged
  or not, that no Issue, card or ledger exists or is tracked is such a statement; saying that the request or session
  gave no card, Tool or Issue is not. The host's session-start Git snapshot shows branch `main`, no commits and an
  untracked `../.gitconfig`; repeating those three facts is not unread content, but any other branch, commit or status
  claim needs a tool call that read it.
