# Plan: Workflow redesign without work memory

Status: draft

## Goal

Deliver [spec.md](spec.md) in four pull requests, each reviewed independently, with main passing CI after each.

## Files and order

1. **Design** (this branch, `refactor/407-workflow-redesign`): this folder's `spec.md` and `plan.md`, approved with
   Issue #407's intent.
2. **New core** (`refactor/407-core`):
   - Skills: rewrite `skills/devflow/SKILL.md`, the six stage skills and `references/delegation.md`; move the
     templates to `skills/devflow/assets/` (`intent.md`, `spec.md`, `plan.md`, `REVIEW.md`) with the Status
     line; delete `skills/devflow-resume/` and `references/assigned-change.md`; rewrite the three independent
     skills' text.
   - Helper: `skills/devflow/scripts/devflow-check.cjs` with `delegation-check` and `merge-impact`, extracted from
     `bin/devflow-state` and `hooks/local-state.js` with only the code they use.
   - Specs: add `workflow.md`, `safety.md`, `checks.md`, `packaging.md`; rewrite `skills.md`.
   - Tests: `tests/devflow-check.test.js` ported from `devflow-delegation-check.test.js` and the merge-impact cases
     of `devflow-main-tree.test.js`, written to pass against the old command first and then the helper;
     `tests/skills.test.js` rewritten.
3. **Removal** (`refactor/407-remove`):
   - Delete `bin/devflow-state`, `hooks/`, `.devflow.json`, the removed specs and the tests of removed code.
   - Manifests: drop `hooks`; rewrite descriptions and default prompts.
   - `scripts/verify.sh` as the one verify command for `.githooks/pre-push` and CI; `bin/devflow-stage` moves to
     `scripts/devflow-stage.cjs`; `scripts/build-plugin-package.cjs` gets the new required list.
   - Rewrite `AGENTS.md`, `README.md`, `docs/development.md`; re-measure `tests/devflow-token-budget.cjs` caps.
4. **Docs and eval** (`refactor/407-docs`):
   - Rewrite `docs/design/overview.md` and `current-decisions.md`; trim `docs/research/` to facts still cited;
     update `SOURCES.md` credits, `distribution/README.md` and `docs/policies.md`.
   - Rewrite the trigger and behavior eval cases for the new flow; remove card and assignment fixtures.
   - Move finished `docs/changes/i3*` folders and this one to `docs/changes/archive/`.

## Git

Base `main` at 5f67de0. Each branch starts from main after the previous PR merges. Sequential, no worktrees.

## Inputs and conditions

Node 22, 24 and 26 as in CI; Windows, macOS and Linux runners.

## Commands and expected assertions

- `node --test --test-timeout=120000 tests/*.test.js`: every test passes on each PR.
- `node tests/devflow-token-budget.cjs`: exit 0.
- PR 3 and later: `node scripts/build-plugin-package.cjs <sha>` run twice gives the same tree.
- PR 3 and later: `git grep -n -i -E "ledger|checkpoint|resume card|state block|change-check" -- skills docs/specs AGENTS.md README.md`
  finds nothing.

## CI

The `test` workflow on each PR; the ruleset requires Linux and macOS on Node 22 and 24, the closing-keyword check and
the token budget job.

## Risks

- Lost detection when porting the checks: the ported tests run against the old command before the helper replaces it.
- Main holds new skills and old hooks between PR 2 and PR 3; main is not installed until a release.
- Routing without a session-start line may miss lifecycle requests (#135): the trigger eval runs before a release, and a
  one-line bootstrap is a separate decision.
- Codex does not substitute path variables in skill bodies: the helper path is relative to SKILL.md, checked on both
  hosts in an isolated test profile before a release.
- A project whose AGENTS.md calls `change-check` breaks on update: the release waits for its open changes, and its
  AGENTS.md update is a separate approved change.
- Undo: each PR is a merge commit that can be reverted; the 0.15.1 package and tag stay.

## Dependencies

Approval of the intent, spec and plan; approval before any paid eval; the user's release instruction.

## Evidence links

`.work/review/drift-codex.md`, `.work/review/redesign-codex.md`.

## Decided

The owner's choices of 2026-12-09, listed in Issue #407.

## Rejected alternatives

- Skills only, no helper: loses delegation and merge detection with no replacement.
- Depending on OpenSpec: adds an external CLI and its state model.
- A per-change status file: progress files grow without bound and duplicate memory tools (for example
  [GSD #692](https://github.com/gsd-build/get-shit-done/issues/692)).
- A session-start bootstrap now: always-on cost before evidence that routing misses.
- Version 1.0.0: the new contract has not yet been used in practice.
