# Intent: Reduce skill overhead while preserving trustworthy decisions

## Problem
Both hosts use project guidance before a task starts. Unnecessary instructions recur and can hide a decision.
A failed routing session can also look like a successful quiet control. Shorter prompts alone cannot establish savings.

## Outcome
Keep routine work direct. Give users an optional economy mode for work that already uses devflow.
Reduce the text read across all ten skills and distinguish completed work, justified holds and evaluation errors.

## Affected users and systems
Claude Code and Codex users, project authors, maintainers of skill tests and operators of the routing evaluation.

## Constraints
Preserve public entry points, stage selection, read-only endpoints, approvals, independent audits and reviews,
branch checks, required verification, evidence and failure reporting. Do not change external settings or add state.

## Decisions
- The owner chose full and off only. An explicit choice lasts for the conversation to avoid repeated setup.
  A new conversation starts fresh. Compare both before choosing the shipping default.
- The owner prioritized recurring instructions and repeated reads, then all skill bodies. Compare natural and direct
  use separately so a forced invocation cannot hide a routing failure.
- The owner requires paired tasks and two hosts before claiming common savings. A justified stop can be successful.
- The owner chose the combined local base to preserve pending corrections and selected minimal routing records
  so attempts remain auditable without retaining host output.
- Trial full is opt-in through the existing entry. Off skips the optional read. The project and fixture targets
  separate recurring text from claims about actual task cost.

## Open questions
None for this trial. The shipping default requires a separate decision after measurement.

## Acceptance criteria
- AC1. Show smaller project and skill inputs with reproducible counts and retain every hard limit.
- AC2. Apply the chosen mode once per relevant context and preserve every mandatory rule in both modes.
- AC3. Retain routine edits, advice, ambiguity, authorization, branch and independent skill boundaries.
- AC4. Distinguish errors from completed routing outcomes while retaining cost and protecting private output.
- AC5. Apply the same evidence and review exceptions at Test and Deploy. Keep mandatory checks tied to their head.
- AC6. Separate static, delivery and task evidence. Apply the agreed decision rule before reporting savings.

## Scope, exclusions, dependencies and permissions
Includes the ten skills, project guidance, affected contracts, evaluation code and checks. Excludes new host tools,
automatic installation, trackers and changes to repositories used as comparisons. No publishing, paid runs or
integration without separate authority. Approval of this design does not grant any of those effects.
