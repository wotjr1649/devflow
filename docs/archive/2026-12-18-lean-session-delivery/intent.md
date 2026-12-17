# Intent: Compact skills and qualify lean delivery

Issue: #427

## Problem
Prompt auditing repeats rules. A worker may miss advice. Split runs can lose warning and cost history.
Incomplete evidence cannot establish implementation savings or model compliance.

## Outcome
Users get concise, predictable guidance and independently verifiable outcomes on both hosts.

## Affected users and systems
Claude Code and Codex users, delegated implementers, plugin maintainers and evaluation operators.

## Constraints
Retain authority, independent review, audit limits, existing safety and branch gates, model coverage and
per-item savings. Do not edit Maintain or historic approvals. Exclude POSIX-only model trials.

## Decisions
The owner requires a 500-token ceiling for write-prompts, including metadata, and current documentation.
Fresh sessions start lean automatically. Compaction restores only a reminder to respect prior choice.
Measure real source changes separately from document size and include all delegated work.

## Open questions
None for the agreed design. Runs and shared effects require explicit grants.

## Acceptance criteria
- AC1. Nine selected skill files shrink from c37dbdc. Maintain stays byte-identical. No relocated mandatory reads.
- AC2. Mode delivery respects explicit choices, isolated writers and inactive paths without increasing authority.
- AC3. Pauses retain warning and spend evidence. Incomplete, inconsistent or unsafe runs cannot qualify.
- AC4. Costs reconcile to independent records. Strict implementation savings, paired success, tests and
  token and price intervals are independently checkable for each required comparison.
- AC5. Active guidance, packaging and verification match. No suppressed historical misses or claims without proof.

## Scope, exclusions, dependencies and permissions
Skills, active documentation, affected fixtures, package verification and evaluation. No production deployment,
release, repository setting changes, personal profile edits or removal of third-party plugins.
