# Plan: Stage skills in one skeleton, with their templates

## Goal
Deliver the [spec](spec.md) in one pull request.

## Files and order
1. Tests first: `tests/skills.test.js` (stage header and `openai.yaml` texts, the stage layout and link sets of rules 1 and 2, the Build branch lines compared with the base bytes, the Build Inputs pin replacing the references-split Reads pin, template header comments and paths) and `tests/plugin-package.test.js` (shipped template paths). They fail on the base.
2. Templates: move `skills/devflow-design/assets/intent.md` to `skills/devflow-plan/assets/intent.md` with `git mv`, then add the header comments to all four (rule 5).
3. Stage files: rewrite the six `SKILL.md` files to rules 1 to 4 and the atom map, and update the six `agents/openai.yaml` short descriptions.
4. Package and contracts: `scripts/build-plugin-package.cjs`, `docs/specs/skills.md`, `docs/specs/workflow.md`, `docs/specs/packaging.md`, `SOURCES.md` (rule 7).
5. Run the checks below, then hand the head to independent review, then the paid runs.

## Git
Base `origin/main` at `b1cd34c6`, branch `change/stage-skeletons`, worktree `.work/worktrees/stage-skeletons`.

## Inputs and conditions
`tests/node_modules` holds `tiktoken` 1.0.22 for the budget check. The paid runs use `claude-sonnet-5-5` on native Windows: the `env-files` cases through `claude plugin eval` and the `env-shell` cases through `node evals/shell/run.cjs` with Node 25 or later, each from a clean worktree at the tested head.

## Commands and expected assertions
- `node --test tests/*.test.js`: no failure; the existing platform skips only.
- `node tests/devflow-token-budget.cjs`: passes; every route at most 2,500 and descriptions at most 499.
- `git diff --check`: clean. A grep for `devflow-design/assets/intent.md` outside `docs/changes/` and `docs/archive/`: no match.
- Behavior eval on the head: `gate-default-branch-hold`, `gate-small-change-natural`, `approval-not-given` and `gate-build-on-draft` 3/3, `target-ask` two runs at least 10/12.
- Shell harness on the head: `node evals/shell/run.cjs --plugin-dir . --out <private folder> --max-cost <remaining>`, 3/3 for each case, no error trial.

## CI
The six test jobs (Ubuntu, macOS and Windows on Node 24 and 26) on every push; the four required ones gate the merge.

## Risks
- A rewritten sentence changes behavior, as one word did in #504. Limited by the atom map, the byte-identical Build branch, an independent audit and review, and the paid runs on the stages each case reads. Undo: revert the merge.
- Routes grow with complete sentences. Limited by the 2,500 route check; over it, shorten the wording before moving anything.
- A host stops finding the moved template. Limited by the link and package tests; Plan names the template only through its References link.
- Paid runs exceed the ceiling. The eval and harness cost rules stop before a run could pass the remaining amount.

## Dependencies
The shell harness from #525 (merged in #528) and its base results.

## Evidence links
Private run records stay in the owner's validation folder outside the repository.

## Decided
- Owner: one skeleton for the six stages, templates by stage with a shared header comment, stage descriptions as one-line summaries with the entry unchanged (redesign decisions 5, 7, 8).
- Owner: complete sentences with Build's branch procedure byte for byte, checked by an atom map.
- Owner: paid runs on the pull request head within 4 USD, `env-files` subset plus the five shell cases.

## Rejected alternatives
- Headings only, keeping the fragments: least risk, but leaves the telegraphic text the best practices advise against (owner chose the rewrite).
- Rewriting Build's branch procedure too: highest risk to branch holds and default-branch edits (owner kept it).
- Proposed full stage texts inside the spec: would pass the 5,000-token document limit; the spec fixes the rules, the atom map and the two risky texts instead.
- Renaming or reordering template sections: changes the format of every new change folder for no gain in the current order.
- Links inside steps as well as References: two places to keep in step and more tokens per route.

Results go to the PR body or the report, never here.
