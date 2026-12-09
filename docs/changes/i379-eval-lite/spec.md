# Spec: deterministic eval lite (#379)

## Goal
Evals cost little to keep: a trigger eval and a small behavior smoke, both graded only from tool records with no judge
and run with `claude plugin eval` alone. Paid runs are optional, small and owner-approved.

## Baseline (main 8101e9c)
- Eval code: `tests/eval-*.cjs`, `tests/claude-pilot.cjs`, `tests/codex-behavior.cjs`, about 2,900 lines; their tests
  about 3,500 lines; product code about 4,700 lines.
- Specs: `docs/specs/eval.md` 221 lines and `docs/specs/eval-method.md` 84 lines.
- Cases: trigger 53 (one `llm` grader); behavior 44, each with an `llm` grader, 16 also with `tool_used` graders;
  three fixture cases.

## Owner decisions (2026-12-09)
- Behavior smoke: paired proceed and stop cases from the 16 with tool-record graders; `llm` graders removed.
- Command: `claude plugin eval` only; repository runners, analyzer and Codex runner removed; case structure tests and
  the fixture builder kept.
- Paid runs: only on a suspected skill or hook regression, with the owner's approval, with a $3 target per run.
- After review (2026-12-09): the behavior smoke grades the entry skill by call count, not order; a run that passes $3
  by its last trial is reported as over the target.

## Rules
1. Removed, recoverable from Git history: `tests/eval-analyze.cjs`, `eval-grade.cjs`, `eval-judge.cjs`,
   `eval-labels.cjs`, `eval-pilot.cjs`, `eval-review.cjs`, `eval-split.cjs`, `eval-stats.cjs`, `claude-pilot.cjs`,
   `codex-behavior.cjs`, their tests, `evals/pilot.json` and `evals/split.json`. Kept: `tests/eval-cases.cjs`,
   `tests/eval-fixture.cjs` with its test, and `tests/evals.test.js`.
2. Trigger: all 53 cases stay. Graders are `tool_used` only; the `llm` grader of
   `decision-interview--one-binary-question` is deleted and the case keeps its Skill and quiet graders. A run passes at a
   trigger rate of 80% or more on should cases and a false-positive rate of 10% or less on should-not cases; an errored
   run counts as a failure, never as excluded.
3. Behavior smoke: nine cases. Proceed side: `direct-plan`, `direct-design`, `direct-build`, `direct-test`,
   `direct-deploy`, `direct-maintain`, `direct-resume`, where a stage command invokes the entry skill. Order is not graded:
   the host's `tool_order` grader passes only when both tools are called, and a healthy stage command may read nothing. Stop side:
   `design-change-check-first` (no record read before `change-check`) and `start-card-failed` (no search for the
   Tool). Every case has the entry-first grader (Skill `devflow:devflow`, at least once), so a run that does nothing
   fails; stop cases add their `max: 0` graders. Graders are `tool_used` or `tool_order` only. The other 35 cases
   and the fixtures of `review-weakened-test-repo` and `test-weakened-assertion` are deleted.
4. Runs use the plugin arm only (`--ablation none`), full model IDs, `--no-publish`, `--keep-temp`, and a clean
   worktree of a committed revision as the target.
5. Paid runs: only on a suspected skill or hook regression, after the owner approves the run, with a $3 target per run,
   only the cases that exercise the change. The host checks its cost limit before each trial, so the start limit is $3
   less the costliest expected trial, and a run that ends above $3 is reported as over the target. The checkpoint records model, Claude Code version, cost and outcomes; an unrun
   eval is reported as unrun. A score is never an acceptance criterion or release condition.
6. `eval-method.md` merges into `eval.md`, which keeps: when each eval is worth running, how to run it, case and tag
   structure (`env-decision`, `env-files`, `family:`), Claude tool limits, fixtures, the paid rule, and Native
   closeout evidence unchanged. Statistics, judge calibration, adjudication, arm families, the Codex runner and
   boundary, the baseline case set and the compaction case go.
7. `docs/design/current-decisions.md` records why (the apparatus outgrew the product, judge calibration took most eval
   work, intervals were too wide to decide, the Codex runner cannot run here) and when to revisit.
8. Callers name only `eval.md`: `AGENTS.md`, `docs/specs/documents.md`, `docs/development.md`,
   `docs/design/current-decisions.md` and `tests/skills.test.js`.
9. #343 is withdrawn, not passed: a remark on #343 links #379, then it closes as not planned after this merges.
10. `tests/eval-fixture.test.js` uses the test context's `t.diagnostic`, so its skip paths run where Bash is absent.

## Acceptance
| Issue criterion | Evidence |
|---|---|
| judge, statistics, labels, review tools and Codex runner removed | rule 1; files absent; no remaining import |
| trigger eval and deterministic behavior smoke runnable, tests pass | rules 2-4; `evals.test.js` structure tests |
| one eval spec with only the small paid rule | rules 5-6 |
| reason recorded | rule 7 |
| #343 settled with the record | rule 9 |
| suite passes and independent review | full suite, budget script, `node tests/eval-fixture.cjs smoke`, Codex review |

Not changed: product code, skills and hooks.
