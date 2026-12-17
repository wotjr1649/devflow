# Intent: Verify worker advice and release evidence

## Problem
An implementation brief can omit lean advice. A branch check can lack attributable evidence. A later credit read can mask the original stop.

## Outcome
Hand off current advice exactly once where applicable. Distinguish missing proof from failed behavior and preserve both operational and funding evidence.

## Affected users and systems
Claude Code and Codex on Windows, implementers and the release operator.

## Constraints
No new hook, mode, persistent state, broad tool grant or evaluation suite. Keep lean, existing ceilings and mandatory checks unchanged.

## Decisions
The owner chose exact implementation briefs, attributable branch evidence and a conditional stream-close window. Prior reservations and failures remain closed.

## Open questions
None.

## Acceptance criteria
- AC1. The brief rule requires one current body per on implementer and none for other roles, off or unknown. The evidence check accepts only observed matching receipt. Live delivery remains a separate release requirement.
- AC2. Attribute task-branch evidence to the current checkout before the first edit attempt. Distinguish direct lookup, trusted host and unknown.
- AC3. Preserve the first stop and independent funding result. Only a valid reply with normal process exit qualifies for extended stream drainage.

## Scope, exclusions, dependencies and permissions
Local guidance, documentation, targeted checks and the private operator copy. No installation, spending, retries, publication, merge, release or removal follows from approval alone.
