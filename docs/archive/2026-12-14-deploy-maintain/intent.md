# Intent: Bound deployment and incident work by authority and evidence

## Problem
Deploy can reuse an earlier review but tells the operator to pin the merge to that older revision. It names rollback
without establishing when it is safe to act. Maintain has no explicit exit for a signal that cannot be reproduced.
A repeated symptom can send an unrelated failure back to an old intent.

## Outcome
Use the correct PR head, wait efficiently and act only within the requested endpoint. Distinguish an observed
recovery from a verified fix. Leave an inconclusive incident actionable without inventing a cause.

## Affected users and systems
Claude Code and Codex operators using Deploy and Maintain, their reviewers, CI providers and project-defined
deployment environments. The plugin supplies instructions. The project supplies operations and telemetry.

## Constraints
Keep all six stages, the existing diagnosis reference, approval checks, review exceptions and token ceilings.
Keep advanced actions conditional. Add no background process, state, credential, hook or deployment command.

## Decisions
- The owner separates integration, deployment and rollback authority to prevent accidental effects. Reuse matching
  explicit grants for the same action, target and conditions to avoid asking twice.
- The owner chose one paid evaluation batch after the candidate is fixed. Use free checks during development.
- The owner chose local verification in dependency order, starting with corrected branch handling and routing.
  This work follows the reviewed skill input changes so it can use the current shared diagnosis and budgets.

## Open questions
None for local development. Real environments, thresholds, recovery targets and grants belong to the operator.

## Acceptance criteria
- AC1. Local-only work ends locally. Readiness reads only. Merge uses the freshly checked current PR head.
- AC2. Waiting for CI avoids repeated model calls on unchanged state and never turns a pending check into a pass.
- AC3. A deployment or rollback has its own authority, recovery evidence and verification. Missing conditions
  hold only dependent actions. Partial or unobserved outcomes are not success.
- AC4. Diagnosis stays within scope, distinguishes recurrence from resemblance and reports uncertainty explicitly.
- AC5. Verify fixes against the original signal and keep regression evidence and both hosts' safety contracts.

## Scope, exclusions, dependencies and permissions
Change only the two stage instructions, affected owner contracts and free checks in the plan. No production
operation, PR mutation, release, installation, paid model test or ruleset change follows from approving this work.
