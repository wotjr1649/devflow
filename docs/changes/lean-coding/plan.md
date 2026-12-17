# Plan: Lean coding and practical comparison

## Goal
Implement the [spec](spec.md) in one reviewed batch.

## Files and order
1. AC1-2. Update skills/devflow/references/lean.md, docs/specs/skills.md, tests/devflow-token-budget.cjs and tests/skills.test.js. Keep Git policy exclusion, hook checks and counterexamples. Check the agent-instruction-design/SKILL.md description against existing trigger cases before removing only the subagent path example. Leave all other skills and workflow behavior unchanged.
2. AC3. Update docs/specs/packaging.md, docs/specs/eval.md and docs/development.md together. Preserve both hosts and all non-comparative release gates. Compare the two missing-evidence cases in the spec. Keep tools, fixtures, prior signed history and all runtime files unchanged for this revision.

## Git
Base ce958cf523b8fcf9e498fa807d551d021d2c2bb1, change/lean-coding in its own worktree. Separate approval commit. Sonnet implements, Opus independently reviews.

## Inputs and conditions
Existing private evidence only. No new model trials, generated code execution, installation or publication. Keep prior spending, stops and exclusions.

## Commands and expected assertions
Use node skills/devflow/scripts/devflow-check.cjs approval docs/changes/lean-coding before implementation. Run node --test tests/*.test.js, node tests/devflow-token-budget.cjs and git diff --check. Require no errors and disclose skips. Rebuild with node scripts/build-plugin-package.cjs twice at the reviewed revision and compare. Require an unchanged runtime compared with the prior reviewed package, ignoring source provenance.

## CI
Existing checks apply before integration. No remote work here.

## Risks
Tiny fixtures often tie. Do not tune against results. Report missing comparison evidence as unknown. Hold release for missing required host evidence. Revert locally through normal review if needed. Spent calls cannot be recovered.

## Dependencies
Owner approval and independent review.

## Evidence links
Keep experiment records private outside the repository. Use source and result hashes.

## Decided
Separate comparison and release. Keep any installation, removal and release decisions separate.

## Rejected alternatives
A second plugin implementation, fixed model trajectories and billing claims from estimates.
