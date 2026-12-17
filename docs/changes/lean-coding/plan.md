# Plan: Lean coding and practical comparison

## Goal
Implement the [spec](spec.md) in one reviewed batch.

## Files and order
1. AC1-2. Update skills/devflow/references/lean.md, docs/specs/skills.md, tests/devflow-token-budget.cjs and tests/skills.test.js. Keep Git policy exclusion, hook checks and counterexamples. Check the agent-instruction-design/SKILL.md description against existing trigger cases before removing only the subagent path example. Leave all other skills and workflow behavior unchanged.
2. AC3. Align docs/specs/packaging.md, docs/specs/eval.md and docs/development.md. Keep evaluation code and signed folders unchanged.
3. Pin the reviewed candidate, original comparison sources and operator inputs. Check VM isolation, submission controls, host identity, charge eligibility and usage accounting first. Only after explicit authorization run the bounded comparison and preserve private evidence.

The guidance follow-up is local only. No new model trials, submission execution, installation or remote action. AC3 stays on hold. Historical comparison limits below grant no fresh authority.

## Git
Base ce958cf523b8fcf9e498fa807d551d021d2c2bb1, change/lean-coding in its own worktree. Separate approval commit. Sonnet implements, Opus independently reviews.

## Inputs and conditions
Windows, Node, existing tokenizer, existing synthetic cases and fixed text arms. One Sonnet 5.5 and one Sol model configuration. Up to 12 Claude calls on subscription with usage credits off and 12 Codex calls on existing credits with positive verified eligibility before and after each. Count prior 65 toward 300. No weekly reads, purchases, resets, automatic retries or external publication. Budget limits calls, not dollars. No transfer of prior authority.

## Commands and expected assertions
Use node skills/devflow/scripts/devflow-check.cjs approval docs/changes/lean-coding before implementation. Run node --test tests/*.test.js, node tests/devflow-token-budget.cjs and git diff --check. Require no errors and disclose skips. Rebuild with node scripts/build-plugin-package.cjs twice at the reviewed revision and compare. Use the spec for the separate live decision.

## CI
Existing checks apply before integration. No remote work here.

## Risks
Tiny fixtures often tie. Do not tune against results. Block on missing isolation or incomplete evidence. Revert locally through normal review if needed. Spent calls cannot be recovered.

## Dependencies
Owner approval, independent audit, isolated VM and eligible host access.

## Evidence links
Keep experiment records private outside the repository. Use source and result hashes.

## Decided
One bounded trial of 24 submissions. Keep the release on hold until evidence qualifies and the owner decides next steps.

## Rejected alternatives
A second plugin implementation, fixed model trajectories and billing claims from estimates.
