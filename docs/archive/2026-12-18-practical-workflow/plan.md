# Plan: Practical development

## Goal
Implement the [spec](spec.md) using the existing workflow.

## Files and order
1. AC1 update docs/specs/workflow.md and tests/common-evidence.test.js then evals/common-evidence.cjs. Keep the verdict signature.
2. AC2 update docs/specs/eval.md and docs/development.md. Check related guidance and existing comparison tests.

## Git
Base c5579e2, branch change/practical-workflow in the integration worktree.

## Inputs and conditions
Use local Node, approved drafts and a fresh read-only audit. No model trials.

## Commands and expected assertions
Run node --test tests/common-evidence.test.js then node --test tests/*.test.js. Expect reviewed author leads to pass,
invalid roles and incomplete comparisons to fail. Inspect both directions of AC2, including missing mandatory checks despite settlement and blocked spending despite technical completion. Run git diff --check.

## CI
Required repository checks and independent head review before merge.

## Risks
Mistaking readiness for authority or proof of savings. Keep grants and claims explicit. Revert only this change if necessary.

## Dependencies
User approval of both digests after independent design audit.

## Evidence links
Report checks and review against the exact revision.

## Decided
Owner chose a shared workflow with optional delegation and separate performance research.

## Rejected alternatives
Extra modes and a new evaluator increase maintenance without improving review independence.
