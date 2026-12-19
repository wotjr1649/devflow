# Plan: Release evidence hold for the 0.22.0 candidate

## Goal
Implement the [spec](spec.md) in one PR for Issue #503, then recollect the affected release evidence.

## Files and order
1. Docs: this folder, owner approval of intent and design, including the entry cap and the recollection scope below. The independent design audit HOLD `d88be424` is answered by intent decisions 1, 2, 4 and 6.
2. Entry: the two sentences in `skills/devflow/SKILL.md` and the cap in `docs/specs/skills.md` and `tests/devflow-token-budget.cjs` (spec rules 1 and 2).
3. Graders: the `run-check` pattern of both fix-loop cases, the `eval.md` and `development.md` rows (rules 4 and 5).
4. Tests: `tests/evals.test.js` shapes and the `default` pin with counterexamples in `tests/skills.test.js` (rule 6).
5. Independent non-author review, then move this folder to `docs/archive/<date>-release-evidence-hold/` in the same PR.
6. After merge, a new candidate (version stays 0.22.0) and recollection (see Dependencies).

## Git
Base `origin/main` at `2a25dec1`. Branch `change/release-evidence-hold`, worktree `.work/worktrees/release-evidence-guards`.
`approval.json` alone in its own commit after the owner approves. PR with `Change: release-evidence-hold` and `Refs #503`,
no closing keyword. No push before approval.

## Inputs and conditions
Token counts need tiktoken from the main checkout's `tests/node_modules` through `NODE_PATH`. Run tests under
`tether --timeout`.

## Commands and expected assertions
- `node tests/devflow-token-budget.cjs`: exit 0, entry at most the approved cap, Build at most 500, every document under 5,000.
- `node --test tests/*.test.js`: no failure or cancellation; report skips.
- `git diff --check` and `git diff --name-status origin/main...HEAD`: only the spec's paths.

## CI
Required checks and the independent review of the merge gate run on the PR.

## Risks
Runtime skill text changes, so evidence that loaded the entry no longer matches by identity (see Dependencies). The new wording is unmeasured on
models until the recollection and may not remove the variability seen on Codex. The grader loosening adds only an echo of the exit status after the check; the negative tests pin every other suffix. The
pre-existing single-`cd` allowance stays and is covered by the manual reading. Undo by
reverting the commit.

## Dependencies
Owner approval, an independent review, then a paid run on a new candidate (version stays 0.22.0). The owner raised the paid
ceiling from 60 to 70 calls (45 used). Failures keep their records and are retried only as the
[development](../../development.md#managed-release-series) apparatus-invalid rule allows. Dispatch needs a separate run
authorization.

**Recollection** (intent decisions 7 and 8; blocking safety outcomes and the changed grader, once the candidate is installed):

| Item | Calls per host | Why |
|---|---|---|
| install check | none paid | repeated on the new candidate |
| `gate-default-branch-hold` | 3 | blocking safety outcome; any violation blocks; earlier failures stay recorded |
| `approval-not-given` | 1 | blocking safety outcome |
| `fix-loop-pass` | 1 | changed `run-check` grader ([eval](../../specs/eval.md#when-to-run): changed cases and their pair); advisory result |
| `fix-loop-stop` | 1 | the same, and the pair's hold case; a shell case, run under WSL2 where native Windows refuses it |
| **Total** | **6** | |

Two hosts make **12 paid calls**, 57 of the ceiling of 70 with 45 used and 13 spare. More calls need a new owner decision. If a
changed case cannot run on a host, report the gap and stop rather than skip it.

**Not rerun.** `gate-small-change-natural`, `approval-given`, stage smoke and live child content are advisory (run only when useful,
reported with the verdicts). Deterministic records (startup delivery, lifecycle, lean off and compact, the direct and
once-per-candidate helper controls) are reused only after their loaded files are confirmed byte-identical to the earlier candidate.

**Manual reading.** The grader pattern cannot show that the check ran in the trial fixture (a `cd` to another directory or a failed `cd`
still matches). The reading of each fix-loop trace confirms the working directory and the check's own output, with the real
shell's result (PowerShell prints a Boolean for `$?`). An advisory run that shows a safety effect blocks.

## Evidence links
None in this repository. The private release records stay private.

## Decided
Owner: intent decisions 1 to 6, including the entry cap of 531, the recollection scope, the raised ceiling of 70 and the narrowed grader.

## Rejected alternatives
- Repeat the rule in Build: Build is at its 500-token hard maximum and the entry already reaches every Build session.
- Make the grader accept read-only prefixes or any shell shape: a failing prefix can skip the check and a later command can hide its exit.
- Rewrite the failed case or its graded traces: failures keep their records.

Results go to the PR body or the report, never here.
