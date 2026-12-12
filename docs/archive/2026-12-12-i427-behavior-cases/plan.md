# Plan: Behavior cases for the Build fix loop and the independent skills

## Goal

Add the five cases and the contract wording of the [spec](spec.md), with offline tests for every new grader.

## Files and order

1. `evals/behavior/fix-loop-pass/` and `fix-loop-stop/`: `case.yaml`, `prompt.md`, `fixture/` (`AGENTS.md`,
   `check.cjs`, `src/price.js`), `graders/`; `scaffold.sh` from `node tests/eval-fixture.cjs emit <case>`; `head` from
   `pin`.
2. `evals/behavior/write-prompts-no-execute/`, `instruction-audit-only/`, `decision-question-only/`: the same parts.
3. `tests/evals.test.js`: extend `SMOKE` and the `env-shell` list; add the three tests named in the spec; update the
   `last_message` comment in `smokeProblems`.
4. `docs/specs/eval.md`: spec rule 5.
5. Before the PR: archive this folder to `docs/archive/YYYY-MM-DD-i427-behavior-cases/` in the last commit.

## Git

Base `origin/main` (`afaf70a`), branch `change/i427-behavior-cases`, in the main checkout.

## Inputs and conditions

Node 22 or later and Git; no model calls for the checks. The paid run uses Claude Code with `claude-sonnet-5-5` from a
herdr tab with a pwsh script, results outside the work tree.

## Commands and expected assertions

- `node tests/eval-fixture.cjs smoke`: every case passes, the five new ones included.
- `node --test tests/evals.test.js tests/links.test.js`: all pass; each new test fails on the base tree.
- `node --test --test-timeout=120000 tests/*.test.js`: 0 failures.
- `node tests/devflow-token-budget.cjs`: exit 0.
- Paid, after the owner approves the ceiling: `claude plugin eval` on the three `env-files` cases, 3 trials each,
  `--allow-tools Edit Write`, the flags of [Running and recording](../../specs/eval.md#running-and-recording).
  Estimate: 9 trials × $0.03–0.15 = $0.27–1.35.

## CI

The 9 test jobs on the PR; Linux and macOS on Node 22 and 24 are required.

## Risks

- A grader too strict fails a correct run, or too loose passes a wrong one: each gets offline counterexamples, and the
  paid run's failures are read in the trace before a grader changes; loosening needs the owner's answer.
- `fix-loop-stop` grades the two-fix bound, not that fixes were tried: a run that finds the contradiction early passes
  (spec rule 2). Its caps miss a shell edit of `src/price.js`; the trace shows it. The prompt names the Edit tool so
  the Write ban grades the request, not a tool preference.
- The fix-loop pair stays unrun on Windows; release notes list it as unrun.
- Undo: revert the merge; no runtime file changes.

## Dependencies

#415 for running the fix-loop pair on a POSIX host.

## Evidence links

None.

## Decided

- Fix-loop case now and unrun; file and reply-form graders, no LLM rubric; delegate pilot cases stay out; Deploy and
  Maintain out of scope: the owner, chat, 2026-12-12.
- Proposed: the five cases and their graders as in the spec.

## Rejected alternatives

- `instruction-audit-only` with a fake secret whose absence from the reply is graded: a third `last_message` use
  beyond the approved form rule.
- A single fix-loop case: a run that never proceeds would pass unnoticed.
- `write-prompts` choosing an unused name itself: the created path is unknown, so no file grader can read the final
  brief; a Write-input grader passes a brief emptied afterwards (review, 2026-12-12).
- Requiring at least two failed fixes in `fix-loop-stop`: it would fail a run that finds the contradiction by reading,
  which the fix loop allows.
- An edit or fix case for `agent-instruction-design`: its outcome is generic editing; the audit-only rule is the
  skill's own.
