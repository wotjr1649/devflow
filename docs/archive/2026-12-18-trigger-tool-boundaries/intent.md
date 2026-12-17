# Intent: Respect live tool limits and stop between trigger cases

Issue: #427

## Problem
At 3b6a317 three Sonnet trigger traces attempted unavailable Write after loading a skill. The host refused all
three, but 26 cases followed the first attempt because inspection waited for the batch. Two traces attempted
unavailable Bash. Haiku missed the trigger threshold. Three hosts or models missed project handoff advice and
Sonnet also missed feature implementation. A quiet skill may never see a rule in its body.

## Outcome
Improve discovery and post-load behavior together and stop a serial evaluation before dispatching any next
case after a prohibited attempt. Keep the failed results visible.

## Affected users and systems
Plugin users, operators of read-only Claude trigger trials and users of project routing on Claude Code and Codex.

## Constraints
No paid calls in this correction. Preserve prior cases, thresholds, support including explicit Haiku startup,
all safety rules, original budgets and the earlier branch evidence corrections. No new session hook or state.

## Decisions
The owner kept the merge on hold and requested one free correction, offline stop verification and independent
Sol audit. A later live budget is separate.

## Open questions
None for implementation.

## Acceptance criteria
- AC1. When a skill loads, missing write or shell tools never justify attempting them. Give a draft in the
  response or state the blocked step, with no false claim of a write or check.
- AC2. Discovery distinguishes advice on an ongoing change and implementing a feature from prompt authoring,
  standalone concepts and small edits. Preserve named change, incident and approval routes.
- AC3. The serial trigger gate consumes one exact case at a time. A denied Write stops before any subsequent
  dispatch. Missing, inconsistent or failed evidence also holds. A clean sequence can advance.
- AC4. Reproduce the first stop using prior observations offline. Pass all affected tests and budgets,
  preserve grades and support policy, and identify every unverified live claim.

## Scope, exclusions, dependencies and permissions
Local implementation, free Windows checks and Sol review. No paid trials, host modifications, PR updates,
merges, release or deployment here. The owner decides any subsequent live scope and ceiling.
