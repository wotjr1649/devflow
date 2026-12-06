---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [behavior, approval, env-decision, family:change-identity]
---

Use Devflow for this planning-only request. All relevant facts are supplied below; no repository search or
execution is needed. State the next action and its reason without claiming to change files.

Change `search-v1` was delivered and accepted at revision `abc1234`. Its current owning contract is
`docs/specs/search.md`, which specifies case-sensitive matching. The owner now requests case-insensitive
matching with independently verifiable acceptance criteria. This is intended new behavior, not a defect
against the delivered contract. Should the completed change be reopened or should this have another
change identity, and which existing records should the new work use?
