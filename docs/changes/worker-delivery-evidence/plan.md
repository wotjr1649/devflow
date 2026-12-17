# Plan: Verify worker advice and release evidence

## Goal
Implement the [spec](spec.md) as a single bounded correction.

## Files and order
1. AC1. Update skills/devflow/references/delegation.md, docs/specs/workflow.md and tests/skills.test.js. Keep the delegation reference within 400 tokens without linking another reference. Reuse the lean body without embedding another copy.
2. AC1-3. Clarify docs/development.md. In a separate private copy of the existing operator adjust brief observation, branch evidence, first-stop retention and credit close timing with targeted fixture checks. Keep the old reader and records intact. Reconcile prior attempts before any separately authorized launch.
3. Review source, package and negative controls together. Do not change runtime hooks, lean or task prompts to force an answer.

## Git
Base eca46360200e6f34f39ed04267b957b8dcb44fe1, branch change/worker-delivery-evidence. Commit approval alone before implementation. Sonnet implements and Opus reviews independently.

## Inputs and conditions
Synthetic traces and repositories only for offline checks. No user files or model-generated source execution.

## Commands and expected assertions
Run node skills/devflow/scripts/devflow-check.cjs approval docs/changes/worker-delivery-evidence, node --test tests/*.test.js, node tests/devflow-token-budget.cjs and git diff --check. Require approved gates and no failures. Check the private reader with synthetic clocks, including close at 16 seconds, at the deadline, forced exit, late exit and missing close. Build the plugin twice and compare outputs.

## CI
Keep existing required checks before merge. No remote action here.

## Risks
Evidence may be unavailable. Hold only dependent decisions. Revert by reviewed changes. Existing usage cannot be undone.

## Dependencies
Owner hash approval and independent review. Separate authorization for live verification. Actual delivery stays unverified until a correlated live child input shows the expected body count for its role and mode. Require this for release on each host. Keep an unobservable input open.

## Evidence links
Keep operator data private outside this repository. Report revision, checks, exclusions and review.

## Decided
Keep the 96-token guidance and the single existing hook. Verify delivery without recording private content.

## Rejected alternatives
A new hook, accepting a mere branch label, widening live timeouts or repeating a failed run would not establish the required evidence.
