# Contract: ask open business decisions before the work

## Goal
An agent that uses devflow asks the user about an open business rule before it writes code or a contract. Today it often
takes a similar value from the code and names it in the contract, for approval as a whole, or only in the final report.

## Done when
1. The core says that code never settles business rules or authority, and that open material decisions are asked together
   before code or a contract; naming or reusing a default is not asking.
2. The contract reference says that the open decisions are answered before the template is filled in. The template lets only a
   technical choice that the owner would not want to make stand as proposed.
3. The workflow spec carries the same rule for both levels, and the test that pins the Working rules pins the new wording.
4. The caps in `docs/specs/skills.md` stay as they are and hold for the generated `hooks/core.json` too. To make room, a few
   sentences of the contract and review references get shorter without a change of meaning.
5. The full tests pass.

## Out of scope
- When a change needs a contract, who approves, the digest, the audit and the review.
- An evaluation case: a paid comparison outside this repository measures the effect, simple tasks included.

## Decisions
- The user chose to change this rule after sessions had built on their own choice.
- Both the core and the contract step change, because some of those sessions had no contract and others put their choice into
  one (proposed).
- Existing sentences are reworded instead of adding a section, so that the always-on text stays under its cap (proposed).

## Risks and undo
- The agent may ask more than it needs to. "Material" limits it, and technical facts and low-risk assumptions still need no
  question. The comparison counts questions on tasks that leave nothing open.
- Four behavior fixtures hold a contract with a file format marked as proposed. An agent could now ask about it instead of
  recording the approval. The behavior evaluation before the release would show it.
- Without a person to answer, the session stops at the question instead of building on a guess.
- Undo: revert the pull request. Nothing else is stored.
