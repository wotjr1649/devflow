# Intent: Prove lean coding on bounded tasks

## Problem
Smaller instructions alone do not show that a developer can replace Ponytail full for ordinary coding.

## Outcome
Guide minimal complete work and qualify practical substitution on four fixed tasks before 0.20.0.

## Affected users and systems
Developers using Claude Code or Codex on Windows.

## Constraints
Keep every mandatory safety and quality check independent of mode. No new runtime mechanism or evaluation system.

## Decisions
Put implementation economy in lean. Scope decisions and verification belong in the existing phases. Require less production code and fewer tokens separately on both hosts.

## Open questions
None.

## Acceptance criteria
- AC1. Shared lean guidance conveys complete, clear minimal implementation, reuse and no speculative extras in at most 100 tokens. Target 79 with four implicit descriptions totaling 156, preserving routing and the current 261-token startup-plus-description baseline where possible.
- AC2. Keep material questions in Plan, root-cause and affected scope in Build and risk-based checks in Test. Reuse existing guidance.
- AC3. Before release, demonstrate practical replacement under the paired controls and limits in the spec. Hold release without passing evidence.

## Scope, exclusions, dependencies and permissions
Local guidance, related checks and release documentation. Only the separately authorized private comparison may run. No installation, settings change, publication, merge or release. No cost, statistical superiority, hook parity or general replacement claim.
