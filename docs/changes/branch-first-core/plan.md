# Plan: branch-first-core

Implements [the spec](spec.md).

## Files and order
1. Core (Rules 1-3), then `node scripts/build-core-hook.cjs`.
2. Build skill (Rule 4) and workflow.md (Rule 5).
3. Eval rubric and case (Rule 6).
4. Tests (Rule 7); run the suite and the budget.

## Git
Branch `change/branch-first-core` from `d2d51aee`. Local commits only until the owner authorizes publishing.

## Delegation and review
This session orchestrates. The Claude Sonnet implementer pane builds and commits locally. The Codex reviewer pane audits this design before approval and reviews the full diff after Build.

## Checks
`node --test tests/*.test.js`, `node tests/devflow-token-budget.cjs`, generator diff on `hooks/core.json`; CI on all three OSes before merge.

## Risks
- Branch-first moves a main-only user onto task branches until they state a lift; the lift is documented.
- Carrying uncommitted changes onto the task branch could surprise a user; the files stay in place and nothing is committed.
- Undo: revert the merge.

## Rejected alternatives
- PreToolUse edit guard: leaky, uncommon, over-design.
- A git config or environment-variable lift: adds a mechanism the instructions already cover.
- Broader relief now: split into later changes.
