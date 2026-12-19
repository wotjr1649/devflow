# Plan: Lightweight patch process

## Goal
Implement the [spec](spec.md) in one PR for Issue #510.

## Files and order
Files to edit (adjusted after reading the sources):
- `docs/specs/packaging.md`, `docs/specs/eval.md`, `docs/specs/workflow.md`, `docs/specs/skills.md`, `docs/development.md` (release smoke checklist and release series only).
- `docs/design/current-decisions.md` (Evals: "Behavior cases run per release" and "model compliance stays open until the release run" distinguish a minor release from a patch).
- `skills/devflow/SKILL.md` (resume sentence, joint approval wording). `skills/devflow-plan/SKILL.md` and `skills/devflow-design/SKILL.md` only if the joint approval wording needs it. The entry stays at most 544 tokens.
- `tests/skills.test.js`, `tests/devflow-token-budget.cjs`.
- `tests/evals.test.js`: the release-policy test "behavior evals run per release, not per PR or per model change" (about lines 533 to 551) pins the `A release` row of `eval.md` and the decision text above, so it is updated with them: a patch needs no paid evals, a minor release keeps its requirements. Other tests only where they pin skill wording (`tests/routing-eval.test.js` is read first).

Order:
1. Docs: this folder, owner approval of intent and design.
2. Specs and development text (rules 1 to 4 and 6).
3. Skill text (rules 3 and 4).
4. Tests: delete the wording pins, keep the rule 5 list; adjust the token budget script.
5. Independent non-author review, then move this folder to `docs/archive/<date>-lightweight-patch-process/` in the same PR.

## Git
Base `origin/main` at `d6ee8fbd`. Branch `change/lightweight-patch-process`, worktree `.work/worktrees/lightweight-patch-process`. `approval.json` alone in its own commit after the owner approves. PR with `Change: lightweight-patch-process` and `Refs #510`, no closing keyword. No build edits before approval; no push of the default branch.

## Inputs and conditions
Token counts need tiktoken from the main checkout's `tests/node_modules` through `NODE_PATH`. Run tests under `tether --timeout`.

## Commands and expected assertions
- `node tests/devflow-token-budget.cjs`: exit 0; entry at most 544, route total at most 1,300, no per-file line for a stage or independent skill.
- `node --test tests/*.test.js`: no failure or cancellation; report skips.
- `node skills/devflow/scripts/devflow-check.cjs approval docs/changes/lightweight-patch-process`: the digests of the approved documents.
- `git diff --check` and `git diff --name-status origin/main...HEAD`: only the files above and this folder.

## CI
The required checks and the independent review of the merge gate run on the PR.

## Risks
Deleting wording pins lowers regression detection for skill text; the kept structure, gate and byte-freeze checks and the one independent review limit it. The entry text changes, so earlier behavior evidence no longer matches by identity; the patch rule accepts this and relies on the short real-use sessions. Undo by reverting the commit; nothing irreversible.

## Dependencies
Owner approval of intent and design. Release 0.22.1 itself is a separate request and follows rule 1 of the spec.

## Evidence links
None.

## Decided
Owner, 2026-12-19: intent decisions 1 to 5. Defaults chosen by the drafter, open to the owner at approval: the entry, reference and `devflow-lean` caps stay (decision 5 names only stage and independent skills). Owner-directed follow-up: the entry cap is 544 for 0.22.1 (the resume sentence needs 11 tokens; 0.22.2 lowers it), and `eval.md` and `workflow.md` are trimmed to stay under the 5,000-token document limit as spec rule 7 names, with no rule changed.

## Rejected alternatives
- Keep paid eval runs for patches: costs a minor release's effort for a wording fix.
- Keep a separate intent-only approval stop: repeats a question Design answers anyway.
- Keep exact-wording pins as a safety net: they fail on harmless rewording and say nothing about model behavior.

Results go to the PR body or the report, never here.
