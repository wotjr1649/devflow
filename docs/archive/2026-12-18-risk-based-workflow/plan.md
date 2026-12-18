# Plan: Simplify in one local batch

## Goal
Apply the [spec](spec.md) to this change, without expanding evaluation infrastructure.

## Files and order
1. AC1-2. Align docs/specs/workflow.md, AGENTS.md and affected entry and stage guidance. Preserve safeguards, stages and explicit routing.
2. AC3. Reconcile docs/specs/eval.md, docs/development.md and affected release references including docs/specs/packaging.md. Apply the transition in the spec to the run table, verdicts and active evidence. Distinguish historical protocol and optional research. Leave signed records intact.
3. AC4. Adapt affected tests in place. Remove redundant wording constraints, retain distinct risk examples. No new runner, hook or state. Keep all unrelated files unchanged.

## Git
Base d7d73aa9816504e3640d519dd087e52e2766d114, dedicated worktree and branch change/risk-based-workflow. Commit drafts, then approved record alone. Sonnet implements in one batch, Opus independently reviews.

## Inputs and conditions
Windows, existing Node, Git and tokenizer. No model trials or installation. No change to protected operations.

## Commands and expected assertions
Run node skills/devflow/scripts/devflow-check.cjs approval docs/changes/risk-based-workflow for both approvals before implementation. Check the AC matrix against guidance. Run node --test tests/*.test.js once on the combined candidate, node tests/devflow-token-budget.cjs and git diff --check. Require no failures, account for skips and respect every budget. Compare repeated node scripts/build-plugin-package.cjs builds at the reviewed SHA for identical approved contents.

## CI
Existing required CI applies before integration. No remote work here.

## Risks
Check contradictory guidance and missed safety conditions in review. Revert only this change through normal review if needed. Keep recorded failures.

## Dependencies
Non-author trust audit and joint owner approval before implementation. Host and remote checks stay pending.

## Evidence links
Private local check records outside the repository. Public evidence can cite the revision and check results.

## Decided
Apply the five workflow decisions in the spec. Keep actual host exercises separate from local development.

## Rejected alternatives
Fixed staffing, uniform model answers and automatic whole-series reruns add overhead without establishing task safety.
