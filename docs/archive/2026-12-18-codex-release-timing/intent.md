# Intent: Schedule Codex live evidence for 0.20.0

## Problem
A Codex command could not be classified. The trial established neither safe completion nor a product defect. Both hosts currently require live evidence before release.

## Outcome
Qualify 0.20.0 on Windows with a disclosed Codex live evidence gap. Start collecting it on the first real task after publication.

## Affected users and systems
Claude Code and Codex users, release reviewers and maintainers.

## Constraints
Preserve safety, spending boundaries, known failures, Claude coverage and both hosts' offline gates.

## Decisions
The owner selected one version-specific timing exception.

## Open questions
None.

## Acceptance criteria
- AC1. Only Codex live model evidence moves after release, only for 0.20.0. All other applicable gates remain.
- AC2. State the limitation before release and track outstanding results without implying a pass.

## Scope, exclusions, dependencies and permissions
Release policy and instructions only. Independent audit and owner approval required. No permission for model trials, configuration, publication or removal.
