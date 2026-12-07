# Plan: explicit stage skills (#348)

## Goal
Implement the [spec](spec.md): R1-R8 in one branch, proven by tests, then the R10 evaluation, review and merge.

## Files and order
1. Probe gate, throwaway: worktree `.work/worktrees/348-probe`, branch `probe/348` from the base, one commit with only
   `skills/devflow-build/` (R2), the entry's Build link and R3 sentence, and three probe cases. In the owner's
   authenticated pane, the command `tests/claude-pilot.cjs --dry-run` prints, with `--ablation none --runs 1`:
   - P1 `direct-build`: a prompt starting `/devflow-build`, and a copy starting `/devflow:devflow-build`; record whether
     each resolves, the trace shape and `calls[0]`.
   - P2 a plain request to use the devflow-build skill: record the host's reply to a Skill call on a disabled skill and
     how `tests/eval-analyze.cjs` classifies it.
   - P3 `build-proof-ledger`: the entry reads `../devflow-build/SKILL.md` with outcome `ok`, not `denied`.
   - Also record whether plugin hooks run under eval and the turns used.
   Ceiling $3. Then remove the probe worktree and branch and read both back. Gate: P1 resolves at least one form and P3
   reads without denial; otherwise HOLD for the owner (fallback: thin wrappers, spec R9).
2. Layout: `git mv` each `skills/devflow/references/<x>.md` (x = plan, design, build, test, deploy, maintain, resume) to
   `skills/devflow-<x>/SKILL.md` and `skills/devflow/assets/` to `skills/devflow-design/assets/`, then add frontmatter,
   guard and the Design transformation (R2), seven `agents/openai.yaml`, and the entry's Stages changes (R3).
3. Skill tests: `tests/skills.test.js` (exact folder set; R2 checks with counterexamples; `refNames`/`skillFiles` as the
   fixed list of nine lifecycle files with a count assertion; the link test allows exactly the seven entry links; T15
   file keys, `DEPLOY_ITEM`, the Build item and `FIELDS`; the old-path ban; description verbs; independent-skill scan
   over stage folders), `tests/devflow-token-budget.cjs` (R7), `scripts/build-plugin-package.cjs`,
   `tests/plugin-package.test.js`.
4. CLI and hooks: `bin/devflow-state` (R4 card line, R5 texts, R6 doctor and caps), `hooks/local-state.js` (R4 cue);
   `tests/devflow-state.test.js`, `tests/devflow-change-check.test.js` and hook tests pin the new texts, the card line on
   every source and variant, and doctor's fail and warn cases.
5. Documents (R8): documents.md, current-decisions.md, host-facts.md, hooks.md, issues.md, repository.md and the path
   updates.
6. Evals: `tests/claude-pilot.cjs` runs a behavior case whose `prompt.md` front matter has `arms: with` on the with arm
   with `--ablation none`; `tests/eval-analyze.cjs` reports the stage-read rate and treats a Skill call naming a stage
   skill as a product failure (R10); `tests/evals.test.js` LAYOUT gains `resume`; seven `evals/behavior/direct-<x>/`
   cases (prompt, layout-neutral rubric, with-only entry-first grader); `docs/specs/eval.md`; tests for each.
7. Local proof, then commit the candidate.
8. Codex static check (R10): `codex debug prompt-input` for the with-arm run folder as `tests/codex-behavior.cjs` builds
   it; no model call.
9. Evaluation in the owner's pane, one day, one host version: baseline from a clean worktree at the base with the base's
   runner, then the after run at the candidate; S4 sheets, blind Claude reviewers, ingest, report; reruns under R10.
10. Manual compaction run in a development profile ([development](../../development.md)), never the everyday profile:
    resume an Issue at Build, compact, and record the card line and the reread.
11. Checkpoint with results, PR (Korean body, `Refs #348`), CI, independent review (M0), merge commit.

## Git
Base origin/main 98b2e43; branch `feat/348-explicit-stage-skills`; worktree `.work/worktrees/348-explicit-stage-skills`.
Runs write `artifacts/handoff/i348-probe`, `i348-baseline` and `i348-after` in the main tree. Evaluated heads are
committed and clean (runner preflight).

## Inputs and conditions
claude-sonnet-5-5, judge claude-haiku-5-5, Claude Code 2.1.337 (recorded before each run; a change between baseline and
after reruns the baseline), Windows 11, 3 runs, `--base` and `--expect-head` = the evaluated HEAD. In pwsh, Git's bin
first on PATH. `tiktoken` from the lockfile (`npm ci --prefix tests`). Behavior set: `loadCases('behavior')` without
`env-shell` cases, passed by `--cases`; the after run adds the seven `direct-<x>` cases. The trigger suite is skipped
when step 3's description tests pass (spec R10).

Ceilings (owner $35): probe $3, baseline $10, after $14, reruns $5, reserve $3. At the #341 mean of $0.032 a trial, the
baseline's 222 trials cost about $7 and the after run's 243 about $8.

## Commands and expected assertions
- `node --test --test-timeout=120000 tests/*.test.js`: all pass.
- `node tests/devflow-token-budget.cjs`: every R7 cap holds; a renamed or extra folder fails.
- `node bin/devflow-state doctor` in this checkout: `skills` ok.
- `git grep -n -E "references/(plan|design|build|test|deploy|maintain|resume)\.md" -- . ':!docs/changes' ':!tests'`: no match.
- `node tests/claude-pilot.cjs --baseline --cases <set> --runs 3 --dry-run ...`: the set above, direct cases with arm only.
- Real runs: `node tests/claude-pilot.cjs --baseline --cases <set> --runs 3 --model claude-sonnet-5-5 --judge-model
  claude-haiku-5-5 --ceiling-usd <phase> --base <HEAD> --expect-head <HEAD> --out artifacts/handoff/i348-<phase>`.
- `node tests/eval-analyze.cjs review-sheets`, `review-ingest`, `report ... --reviews`: each R10 rule reported met or
  not met, with the stage-read rate and stage-skill Skill calls.

## CI
The required PR checks (Linux and Windows test runs); push only to the branch.

## Risks
- Sibling reads may prompt outside the eval sandbox; step 10 is the first real-session read, and a prompt there goes to
  the owner under the R9 fallback.
- Direct cases name the stage in the prompt, which eval.md R4 allows; their graders stay layout-neutral.
- Three runs bound case-level verdicts loosely; R10 judges gross regressions per case and drift in the pool.
- Moving 9 files shifts T15 keys; T15 stays written from ff9efad, never from the new files.
- Mixed versions: a running session keeps its loaded entry; a new card's relative path resolves beside that entry, and a
  missing file HOLDs (R3).

## Dependencies
The owner's authenticated pane for steps 1, 9 and 10. Release, version bump and host installation are outside this plan.

## Evidence links
`artifacts/handoff/i342-after/` (the last full run at 2.1.337), later `artifacts/handoff/i348-probe/`,
`i348-baseline/` and `i348-after/`.

## Decided (owner, 2026-12-07)
- Explicit-only stage skills named `devflow-<stage>`, Resume included, Delegation kept in the entry; procedures move to
  the stage folders (full move over thin wrappers, after the re-analysis).
- Direct invocation loads the entry first in 21 of 21; the guard alone, with the delegation exception.
- No compatibility period; release notes at the next owner-instructed release.
- Evaluation rules and ceiling as spec R10, with the review's corrections.
- Budgets per loaded unit (R7).

## Rejected alternatives
- An alias period for `references/<stage>.md`: two copies of each procedure could drift.
- A UserPromptSubmit cue for stage commands: hook code for a guard whose effect the eval may not see (step 1 records
  whether hooks run there).
- A per-case 2 of 3 bar for direct invocation: one unguarded run in three would pass.

Results go to the checkpoint or the evidence record, never here.
