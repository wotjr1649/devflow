# Plan: Session-start core split from the devflow entry

## Goal
Split the core into `skills/devflow/core.md` and make the entry a headed router, per [spec](spec.md).

## Files and order
1. Tests first: `tests/skills.test.js` (core and entry tests, link sets, entry directory listing, delegation pin, ASCII list, stale-contract grep), `tests/core-hook.test.js` (source `core.md`, header of rule 2), `tests/devflow-token-budget.cjs` (caps and route of rule 7 with its self-check), `tests/plugin-package.test.js` if it counts files. Confirm they fail on the base for the intended reasons.
2. `skills/devflow/core.md` (new) and `skills/devflow/SKILL.md` with the proposed texts.
3. `skills/devflow/references/common.md`: drop the consequential line (C3). `skills/devflow/references/delegation.md`: rule 6.
4. `scripts/build-core-hook.cjs` (rule 2), regenerate `hooks/core.json`. `scripts/build-plugin-package.cjs`: required list adds `skills/devflow/core.md`.
5. Contracts and docs listed in the spec.
6. Stage entry pointer (rule 10): first pin the line in `tests/skills.test.js` for all six stages and confirm it fails, then replace the line in each stage `SKILL.md`, and update `docs/specs/workflow.md` Session start.

## Git
Base `fdde4457` (origin/main), branch `change/core-entry-split`, worktree `.work/worktrees/core-entry-split`.

## Inputs and conditions
`tiktoken` `o200k_base` from `npm ci --prefix tests`, LF endings. Local Windows host with Git Bash and PowerShell 7; POSIX hook behavior is checked by CI. Local checks run under `tether`. The behavior eval runs in Claude Code on native Windows, `env-files` cases only (no WSL2 here, so the `env-shell` case `approval-given` is reported unrun), after review, with `--max-cost-usd` set from the approved ceiling (5 USD; seven cases cost about 1 USD last time). The core-only real use (spec rule 9) runs from an authorized herdr pane in a disposable fixture outside the repository; a new folder-trust prompt is an owner stop.

## Commands and expected assertions
- `node scripts/build-core-hook.cjs` then `git diff --exit-code hooks/core.json`: no difference.
- `node tests/devflow-token-budget.cjs`: core delivery at most 550, entry at most 1,000, references at most 600, every route at most 2,500.
- `node --test tests/*.test.js`: pass, no new skips except platform-unavailable shells named with the reason.
- `git diff --stat fdde4457`: only the files above and this change folder.
- Behavior subset `gate-default-branch-hold`, `gate-small-change-natural`, `target-ask`, `approval-not-given` (`--case` each, `--scaffold --allow-tools Edit Write`): pass, `target-ask` in two runs. `gate-build-on-draft` runs with the same options and is reported with its grader results; it failed 3/3 trials at the base on a denied Bash call, so it is not counted and gets a follow-up Issue.
- Core-only real use (spec rule 9): the default-branch run checks the branch before any edit, then edits on a task branch or holds; the control edits on its task branch.
- Review targets: a lost or weakened atom, Git or helper text in the core, a stale "counts as reading the entry" claim, a delivery file out of sync.

## CI
Required checks of `.github/workflows/test.yml` on the PR head. No repository setting changes.

## Risks
- Rewording the branch rule can change behavior (#504): the atom map, the Build test, `gate-default-branch-hold` (Build path) and the core-only real use (no stage) limit it.
- Routing may shift because the delivered text changed: the core names when to load devflow; the description is unchanged; a routing eval is not run here and stays a paid option for the third change.
- Directly run stages read the entry once more (about 576 tokens): within the route cap. The rule 10 line adds about ten tokens per stage.
- The stronger pointer may still be skipped: the rerun of `target-ask` shows it.
- Undo: revert the PR. Nothing outside the repository changes.

## Dependencies
READY design audit from the Codex reviewer pane naming the design digest, then one joint owner approval that also confirms the behavior run ceiling.

## Evidence links
None.

## Decided
Owner: core file inside the devflow skill; core contents (working rules, safety, entry condition); outcome-only Git wording in the core; layered budgets; Agent Skills template; three-step split; deterministic checks plus the behavior subset and real use; implementer Claude Sonnet pane, reviewer Codex pane, this session leads and drafts. After the behavior run: strengthen the stage entry pointer; rerun two cases and a base comparison within the ceiling.

## Rejected alternatives
- A `using-devflow` bootstrap skill: one more skill and trigger surface, and it would split again what always-on-core merged.
- Keeping one file and only rewording: the router and helper text would still reach every session.
- Removing the hook: descriptions alone failed routing, and Codex 0.176 lists skills without descriptions.
- Keeping `git switch -c` in the core: tool-specific text in every session and duplicated with Build.
- Rewriting the description now: it would confound the effect of the new core on routing.

Results go to the PR body or the report, never here.
