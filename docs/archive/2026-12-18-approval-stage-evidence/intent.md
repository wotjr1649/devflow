# Intent: Report the current document stage on resume

## Problem
A draft intent was reported as preceding Plan even though the session found the missing approval
and held Build. The helper describes approval, leaving the reader to distinguish the current stage
from the next action. A command fragment and an unchanged tree cannot prove what else ran.

## Outcome
A status or continuation request for one active change gets direct evidence of its document stage.
The session explains what remains blocked and uses fresh work evidence for later stages.

## Affected users and systems
Claude Code and Codex users, the entry skill, the Node helper, approval consumers and release operators.

## Constraints
Keep user authority, proof rules, stage precedence, approved records, read-only scope, token caps and
all mandatory release checks. Store no stage. Never infer a grant from a successful query.

## Decisions
The owner chose a helper contract and independent Sol audit before deciding implementation scope.
The proposed separate `stage <folder>` command reuses both gate verdicts. Existing approval consumers
keep their interface. The session resolves incidents, Git-free confirmation and work context.

## Open questions
None for audit. Implementation and any subsequent host trials require separate owner decisions.

## Acceptance criteria
- AC1. Existing approval commands retain their arguments, exact results, streams, exit codes and effects.
- AC2. A single read-only query identifies current Plan or Design with the controlling gate and reason,
  or identifies missing context. A draft intent is in Plan. The query confers no approval.
- AC3. Target, incident, Git-free, audit, criteria, diff, PR and archive evidence retain their proper roles.
  Unknown evidence never becomes a ready decision. No extra discovery or state is added to the helper.
- AC4. The shipped entry and operator guidance agree. Keep the token limits and verify outcomes and
  tool evidence independently, including negative controls for a wrong stage and an unexplained command.

## Scope, exclusions, dependencies and permissions
Local design covers the helper, entry, owning contracts, existing tests and release checks.
Exclude new evaluators, new hooks, model calls, changes to approval records of other changes,
host configuration, publication, merges and release. The user alone approves the exact digests.
