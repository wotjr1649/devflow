# Plan: Schedule Codex live evidence

## Goal
Implement the [spec](spec.md) in one documentation change.

## Files and order
1. AC1. Define the exception once in docs/specs/packaging.md. Align docs/specs/eval.md on applicable evidence and timing.
2. AC2. Align docs/development.md including the smoke checklist, deferred record and release note requirement.

## Git
Base 5106f31c, branch change/codex-release-timing. Commit approval alone before implementation.

## Inputs and conditions
Use current contracts and synthetic missing-evidence examples. Preserve historical approvals.

## Commands and expected assertions
Run git diff --check and node --test tests/*.test.js. Require no failures. Trace both criteria manually through the three documents including every negative assertion. Compare package contents to base for unchanged runtime.

## CI
Required checks and independent review before merge.

## Risks
Avoid broadening the exception. Revert through review if the limitation cannot be disclosed.

## Dependencies
Opus design audit, owner approval, Sonnet implementation and independent Opus review.

## Evidence links
Record revisions, scope, checks and limitations in review evidence. Keep private traces out of the repository.

## Decided
Use the existing release record. No additional harness.

## Rejected alternatives
Counting an unknown command as safe or dropping Codex checks permanently hides risk.
