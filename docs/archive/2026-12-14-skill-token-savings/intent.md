# Intent: Cut recurring input and qualify one integration candidate

## Problem
Small text reductions left each skill less than 50 tokens below its original size. Both direct tasks and the
project router pay for repeated wording, and adding intermediate measurements can multiply evaluation cost.

## Outcome
Reduce each of the ten complete skills and each agreed recurring input by at least 50 more tokens. Keep all
safeguards, manual commands, routing boundaries and evidence requirements. Qualify one reproducible candidate.

## Affected users and systems
Claude Code and Codex users, maintainers, skill dispatch, project instructions and release reviewers.

## Constraints
No extra mandatory read, new state, new plugin or hidden transfer of instructions to the host. Preserve the
previous approvals, test inputs, reviews, two-fix stop, release rules and default-branch protections.

## Decisions
- The owner chose 3880266 as the baseline for each reduction to measure new savings independently.
- The owner requested one final paid batch across both hosts and excluded POSIX-only trials for this environment.
  Preserve their definitions and mark them unrun. Free checks and independent reviews precede the batch.
- The owner chose a new main-based replacement PR preserving the two draft PRs and their branches. Merge only
  after the batch, independent review and required checks. Stop before release or deployment.

## Open questions
None for implementation. Paid trial count and ceiling require separate approval before any live evaluation.

## Acceptance criteria
- AC1. A deterministic comparison confirms the required savings for every item and preserves the old caps.
- AC2. Preserve invocation, safety, gate, evidence, recovery and role boundaries across both modes.
- AC3. Keep equivalent coverage of each changed instruction with positive, negative and mixed controls.
- AC4. Show both hosts receive the candidate, distinguish delivery from behavior and qualify outcome claims.
- AC5. Preserve approval provenance through integration and archival and protect both existing PRs.

## Scope, exclusions, dependencies and permissions
Includes the ten skills, project instructions, description and budget contracts, routing copies, free tests and
candidate preparation. No release, tag, deployment, general host change or POSIX-only run. A separate grant
governs test-profile updates. The user controls any paid evaluation ceiling and any unresolved integration issue.
