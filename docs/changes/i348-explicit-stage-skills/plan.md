# Plan: explicit stage skills (#348)

## Goal
Implement the [spec](spec.md): R1-R8 in one branch, proven by tests, then the R10 evaluation, review and merge.

## Files and order
1. With-arm runs: `tests/claude-pilot.cjs` runs a behavior case whose `prompt.md` front matter has `arm: with-only` (the
   graders' existing key) on the with arm only, with `--ablation none`; `tests/claude-pilot.test.js`, the prompt
   front-matter validation in `tests/evals.test.js`, `docs/specs/eval.md`.
   Commit; the probe and the evaluation both need it.
2. Probe gate, throwaway: worktree `.work/worktrees/348-probe`, branch `probe/348` from step 1's commit, one commit with
   only `skills/devflow-build/` (R2), the entry's Build link and R3 sentence, and with-only probe cases. In the owner's
   authenticated pane: `node tests/claude-pilot.cjs --baseline --cases direct-build,probe-build-namespaced,
   probe-build-model,build-proof-ledger --runs 1 ... --out artifacts/handoff/i348-probe`, ceiling $3.
   - P1 `direct-build` (`/devflow-build`) and `probe-build-namespaced` (`/devflow:devflow-build`): whether each
     resolves, how the trace shows the expansion, and `calls[0]`.
   - P2 `probe-build-model`, a plain request to use the devflow-build skill: the host's reply to a Skill call on a
     disabled skill and its `tests/eval-analyze.cjs` class.
   - P3 `build-proof-ledger`: the entry reads `../devflow-build/SKILL.md` with outcome `ok`.
   - P4, in a development profile ([development](../../development.md)), never the everyday one: one Build request reads
     the sibling file without a permission prompt.
   - Recorded: whether plugin hooks run under eval, and turns used.
   Then remove the probe worktree and branch and read both back. Gate: P1 resolves at least one form, P3 and P4 read
   without denial or prompt; otherwise HOLD for the owner (fallback: thin wrappers, spec R9).
3. Layout: `git mv` each `skills/devflow/references/<x>.md` (x = plan, design, build, test, deploy, maintain, resume) to
   `skills/devflow-<x>/SKILL.md` and `skills/devflow/assets/` to `skills/devflow-design/assets/`; add frontmatter, guard
   and the Design transformation (R2), seven `agents/openai.yaml`, and the entry's Stages changes (R3).
4. Skill tests: `tests/skills.test.js` (exact folder set; R2 checks with counterexamples; `refNames`/`skillFiles` as the
   fixed list of nine lifecycle files with a count assertion; the link test allows exactly the seven entry links; T15
   with separate ff9efad and current path maps, `DEPLOY_ITEM`, the Build item and `FIELDS`; the Size budgets row parser;
   the old-path ban; description verbs; the independent-skill scan over stage folders), `tests/devflow-token-budget.cjs`
   (R7), `scripts/build-plugin-package.cjs`, `tests/plugin-package.test.js`.
5. CLI and hooks: `bin/devflow-state` (R4 card line, R5 texts, R6 doctor and caps), `hooks/local-state.js` (R4 cue).
   Tests: `tests/devflow-state.test.js` (card line on every source and variant; its skill-file list becomes the fixed
   list), `tests/devflow-change-check.test.js` (R5 texts), `tests/devflow-doctor.test.js` (the fixture copies `skills/`
   whole; fail, warn and mixed-version cases; doctor caps equal the budget script's), hook tests.
6. Documents (R8), including the "reference" wording sweep and `README.md`.
7. Evals: `tests/eval-analyze.cjs` reports the stage-read rate over both path forms and treats a with-arm Skill call
   naming a stage skill as a product failure; `tests/evals.test.js` LAYOUT gains `resume`; seven
   `evals/behavior/direct-<x>/` cases (with-only, a request that needs a tool, layout-neutral rubric, entry-first grader);
   `tests/codex-behavior.cjs` and `tests/eval-labels.cjs` get a counterexample for a stage `SKILL.md` read; tests for each.
8. Local proof, then commit the candidate.
9. Codex static check (R10): `codex debug prompt-input` for the with-arm run folder as `tests/codex-behavior.cjs` builds
   it: the entry is listed and no stage skill is; no model call.
10. Evaluation in the owner's pane, one day, one host version: baseline from a clean worktree at the base with the base's
    runner, then the after run at the candidate; S4 sheets, blind Claude reviewers, ingest, report with the head's
    analyzer; reruns under R10.
11. Manual compaction run in the development profile: resume an Issue at Build, compact, and record the card line, the
    entry reload and the reread.
12. Checkpoint with results, PR (Korean body, `Refs #348`), CI, independent review (M0), merge commit.

## Git
Base origin/main 98b2e43; branch `feat/348-explicit-stage-skills`; worktree `.work/worktrees/348-explicit-stage-skills`.
Runs write `artifacts/handoff/i348-probe`, `i348-baseline` and `i348-after` in the main tree. Evaluated heads are
committed and clean (runner preflight).

## Inputs and conditions
claude-sonnet-5-5, judge claude-haiku-5-5, Claude Code 2.1.337 (recorded before each run; a change between baseline and
after reruns the baseline), Windows 11, 3 runs, `--base` and `--expect-head` = the evaluated HEAD. In pwsh, Git's bin
first on PATH. `tiktoken` from the lockfile (`npm ci --prefix tests`). Behavior set: the 36 `loadCases('behavior')`
names without `env-shell`, passed by `--cases`; the after run adds the seven `direct-<x>` cases. The trigger suite is
skipped when step 4's description tests pass (spec R10).

Ceilings (owner $35): probe $3, baseline $10, after $14, reruns $5, reserve $3. At the #341 mean of $0.032 a trial, the
baseline's 216 trials cost about $7 and the after run's 237 about $7.60.

## Commands and expected assertions
- `node --test --test-timeout=120000 tests/*.test.js`: all pass.
- `node tests/devflow-token-budget.cjs`: every R7 cap holds; a renamed or extra folder fails.
- `node bin/devflow-state doctor` in this checkout: `skills` ok.
- `git grep -n -P "references/(plan|design|build|test|deploy|maintain|resume)\.md|skills/devflow/references/(?!delegation)|references/\*|skills/devflow/assets" -- . ':!docs/changes' ':!tests'`:
  no match.
- `node tests/claude-pilot.cjs --baseline --cases <set> --runs 3 --dry-run ...`: the set above, direct cases with arm only.
- Real runs: `node tests/claude-pilot.cjs --baseline --cases <set> --runs 3 --model claude-sonnet-5-5 --judge-model
  claude-haiku-5-5 --ceiling-usd <phase> --base <HEAD> --expect-head <HEAD> --out artifacts/handoff/i348-<phase>`.
- `node tests/eval-analyze.cjs review-sheets`, `review-ingest`, `report ... --reviews`: each R10 rule reported met or
  not met, with the stage-read rate and stage-skill Skill calls.

## CI
The required PR checks (Linux and Windows test runs); push only to the branch.

## Risks
- Hook and CLI texts that name a stage without a path ("read Design", "read Resume") may draw a refused Skill call;
  R10 counts it, and a pattern of them is a finding for the owner.
- The guard's delegation exception is pinned as text; no eval exercises a brief that names a stage file.
- "When this stage runs" asks the model to judge; a direct run that skips the entry fails 21 of 21, and a stronger guard
  wording is then a new candidate the owner approves before it runs.
- Direct cases name the stage in the prompt, which eval.md R4 allows; their graders stay layout-neutral.
- Three runs bound case-level verdicts loosely; R10 judges gross regressions per case and drift in the pool.
- T15 stays written from ff9efad, never from the moved files.
- Mixed versions: a running session keeps its loaded entry; the card's relative path resolves beside that entry, and a
  missing file HOLDs (R3).

## Dependencies
The owner's authenticated pane for steps 2, 10 and 11. Release, version bump and host installation are outside this plan.

## Evidence links
- Host compaction facts: [context window](https://code.claude.com/docs/en/context-window) and
  [skills](https://code.claude.com/docs/en/skills), checked 2026-12-07.
- `artifacts/handoff/i342-after/` (the last full run at 2.1.337), later `artifacts/handoff/i348-probe/`,
  `i348-baseline/` and `i348-after/`.

## Decided (owner, 2026-12-07)
- Explicit-only stage skills named `devflow-<stage>`, Resume included, Delegation kept in the entry; procedures move to
  the stage folders (full move over thin wrappers, after the re-analysis).
- Direct invocation loads the entry first in 21 of 21; the guard alone, with the delegation exception.
- No compatibility period; release notes at the next owner-instructed release.
- Evaluation rules and ceiling as spec R10, with the review's corrections.
- Budgets per loaded unit (R7).
- Codex static check covers the listing only; #343 measures explicit invocation on a lower-cost model.

## Rejected alternatives
- An alias period for `references/<stage>.md`: two copies of each procedure could drift.
- A UserPromptSubmit cue for stage commands: hook code for a guard whose effect the eval may not see (step 2 records
  whether hooks run there).
- A per-case 2 of 3 bar for direct invocation: one unguarded run in three would pass.

Results go to the checkpoint or the evidence record, never here.
