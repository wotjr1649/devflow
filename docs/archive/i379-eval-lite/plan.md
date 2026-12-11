# Plan: deterministic eval lite (#379)

Path: bounded (Plan, short Design, Build, Test, Deploy); no trust, security or product change. Mode M1.
Checks: `node --test --test-timeout=120000 tests/*.test.js`, `node tests/devflow-token-budget.cjs`,
`node tests/eval-fixture.cjs smoke`.

## T1 Remove the apparatus (rule 1)
Delete the rule 1 files. `tests/evals.test.js` drops the split, pilot, baseline-count, ported-case and Codex-plan tests
and keeps the case structure tests that still apply.
Assert: no file in `tests/` requires a removed module.

## T2 Cases (rules 2, 3, 10)
Delete the 35 behavior cases and two fixtures, and the trigger `llm` grader. Add the entry-first grader to
`design-change-check-first` and `start-card-failed`. Fix `t.diagnostic` in `tests/eval-fixture.test.js` and narrow
its fixture list to `design-change-check-first`.
Assert in `evals.test.js`: trigger 53 and behavior the nine names; no `llm` grader in any case; every behavior grader
is `tool_used` or `tool_order`; every behavior case has the entry-first grader with `min` 1 or more; each stop case
has a `max: 0` grader. Counterexamples: an `llm` grader, a case without entry-first, and a stop case with only
`max: 0` graders each fail.

## T3 Docs (rules 4-8)
Merge `eval-method.md` into `eval.md` and delete it; update the rule 8 callers and the `skills.test.js` eval test;
replace the Eval reliability decision with the rule 7 record; rewrite the `docs/development.md` eval section for the
plain `claude plugin eval` commands.
Assert: `skills.test.js` checks `eval.md` names the paid rule ($3, owner approval) and no file links `eval-method.md`.

## T4 Verify and review
Run the checks; Codex independent review of the diff against this spec. Deploy: PR with `Refs #379`; after merge, the
rule 9 remark and close of #343.
