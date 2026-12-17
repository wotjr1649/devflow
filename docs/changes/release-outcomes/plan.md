# Plan: Qualify 0.20.0 by outcome

## Goal
Implement the [spec](spec.md) once at the existing release boundary.

## Files and order
1. AC1 and AC2. Update docs/specs/packaging.md including earlier timing and all-Claude statements.
2. AC1 and AC2. Align docs/specs/eval.md on grade versus evidence and both timing exceptions in Technical FULL PASS. AC2. Align docs/development.md on collection and disclosure. Link to the owner.

## Git
Base c5429226, branch change/release-outcomes. Commit owner approval alone first.

## Inputs and conditions
Existing evidence and synthetic counterexamples. No private records in public files.

## Commands and expected assertions
Run git diff --check and node --test tests/*.test.js. Require no failures. Trace both positive and negative assertions in review. Compare the package with base for unchanged runtime.

## CI
Keep required checks before merge.

## Risks
Avoid implicit waivers. Revert through review if scope or disclosure is lost.

## Dependencies
Opus design audit, owner approval, Sonnet implementation and independent Opus review.

## Evidence links
Report current revision, evidence identity, gaps and decisions in the existing review record.

## Decided
Do not change or repeat trials.

## Rejected alternatives
Loosening original graders would erase useful distinctions. Requiring one code spelling excludes valid alternatives.
