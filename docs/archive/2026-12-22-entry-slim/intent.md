# Intent: A shorter entry and stage text, with the flow defects found in it fixed

## Problem
Every devflow route reads the session-start core, the entry and one stage: 1,692 to 2,104 `o200k_base` tokens, against 1,366 to 1,735 at 0.23.0. The entry grew from 480 to 811. Part of that is text a route reads twice, a stage path written nine times and sentences that instruct nothing. The audit before the 0.24.0 release also found nine places in the same text where the flow stops without need, routes wrongly or lets a gate pass on weak evidence.

## Outcome
- Every route reads less, and no gate, safety rule or route is lost.
- The nine defects are fixed in the text that ships and in the contracts that own them.

## Affected users and systems
Claude Code and Codex users of devflow. Files: the entry, the Plan, Design, Test and Deploy stages, two references, the plan template, four contract documents, and the tests that pin the changed text.

## Constraints
- The core, every description and Build stay byte for byte. A reworded branch line in Build changed behavior before (#504).
- The entry keeps its seven headings, each stage its skeleton.
- No check is weakened. The token limits go down, not up.

## Decisions
- Scope: the entry and the duplicated stage text; Build's `### Branch` is not rewritten (owner, 2026-12-22).
- The nine defects are fixed in this change, and the small path is measured as 8,000 bytes instead of 2,000 tokens (owner, 2026-12-22). A project without a tokenizer cannot count tokens; archived change documents average 4.2 characters a token.
- The change rewords the approval step, so it is treated as trust or security: it has a spec and gets an independent audit.
- Proposed: the entry limit drops from 1,000 to 750 and the route limit from 2,500 to 2,200, so the text cannot grow back unnoticed.
- Proposed: no paid run for this change. The 0.24.0 release run measures the new wording.

## Open questions
None.

## Acceptance criteria
- AC1: the entry equals the text in the spec, at most 700 tokens; each stage and reference edit equals the spec.
- AC2: each removed sentence has the surviving rule the spec names.
- AC3: each of the nine defects has its new text in the skill and in the owning contract.
- AC4: run in a temporary repository, the commands the text names give the verdicts the spec lists.
- AC5: the token budget passes with the lower limits; every route is at least 120 tokens shorter than at `5f856112`.
- AC6: `node --test tests/*.test.js` passes, and tests change only where the spec changes a pinned sentence or limit.

## Scope, exclusions, dependencies and permissions
In scope: the above on `change/entry-slim`. Out of scope: the helper, CI checks, descriptions, the delegation reference, the independent skills, README and release notes, evals. Merging needs the owner's own grant.
