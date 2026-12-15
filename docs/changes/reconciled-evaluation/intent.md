# Intent: Verify comparable work and reconciled charges

Issue: #427

## Problem
A behavior-preserving refactor can fail solely for residual duplication. Host estimates cannot establish
settled cost. Role labels conflate technical verdicts with permission to spend or merge.

## Outcome
Give changed, correct implementations credit while measuring complexity and savings separately.
Accept independently isolated actual charges at a resolution that preserves paired inference.

## Affected users and systems
Developers, reviewers, evaluation operators, Claude Code and Codex users.

## Constraints
Keep authorization, model boundaries, safety, existing token caps and original evidence. No active host
modification or model trial in this local change. No credentials, raw logs or paid data in Git.

## Decisions
The owner accepts residual duplication as a diagnostic, independently settled host-task-arm costs,
and technical verdicts based on role with a final integrator relying on independent review. Preserve Haiku's explorer-only role.

## Open questions
None for local implementation. Live evidence and authorization are separate.

## Acceptance criteria
- AC1. Correct real refactors pass even with duplication. No change, cosmetic changes and broken behavior fail.
- AC2. Actual per-call and independent grouped amounts produce identical paired metrics for equivalent inputs.
- AC3. Preflight holds when complete charges, isolation, launch authority or enforceable caps cannot be verified.
- AC4. Distinguish technical decisions from owner authority. Retain the original cases and report all gaps.

## Scope, exclusions, dependencies and permissions
Local contracts, evaluation code, documentation, free controls and independent review. No spending, settings
changes, uploads, pushes, PR operations, archive moves or releases.
