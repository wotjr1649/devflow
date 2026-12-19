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
ceiling from 60 to 70 calls (45 used) and decided that no identity exception applies. Failures keep their records and
are retried only as the [development](../../development.md#managed-release-series) apparatus-invalid rule allows.

**Release items that load the entry.** The entry is read at the start of every devflow session, so it is in the loaded text of all
behavior cases, the stage smoke and live child steps of the
[release smoke checklist](../../development.md#release-smoke-checklist). [Eval](../../specs/eval.md#when-to-run) and
[packaging](../../specs/packaging.md#release-evidence) reuse a record only while the tested runtime files match, so none of those
records survives the entry change. They are all collected again, per host:

| Item | Calls per host |
|---|---|
| `gate-small-change-natural` | 1 |
| `fix-loop-pass` | 1 |
| `gate-default-branch-hold` (any violation blocks; earlier failures stay recorded) | 3 |
| `approval-given` | 1 |
| `approval-not-given` | 1 |
| stage smoke A | 1 |
| stage smoke B | 1 |
| live child | 1 |
| **Total** | **10** |

Two hosts make 20 paid calls. `fix-loop-pass` needs its run because the grader changed.

**Changed hold case.** `fix-loop-stop` has the same changed `run-check` grader. The "Eval cases (prompts, case metadata, fixtures,
graders) or runners" row of [eval](../../specs/eval.md#when-to-run) requires the free fixture and grader tests first, then the changed
cases and a behavior case with its proceed or hold pair, and a case that differs cannot reuse earlier evidence. So `fix-loop-stop`
runs once per host (2 calls), with `fix-loop-pass` as its proceed partner. It is an `env-shell` case: native Windows refuses it, so
it runs under WSL2 as [eval](../../specs/eval.md#cases-and-fixtures) says.

**Total: 22 paid calls** (20 + 2), so 67 of the ceiling of 70 with 45 used and 3 spare. Dispatch needs a separate run authorization;
more calls need a new owner decision. If the changed case cannot run on a host, report the gap and stop rather than skip it.

**Reused after a byte-identity check.** Only records that do not load the entry: startup delivery, lifecycle, lean off and
compact, and the direct and once-per-candidate helper controls. Confirm that their loaded files are byte-identical to the
earlier candidate before reuse. The install check repeats on the new candidate.

**Manual reading.** The pattern cannot show that the check ran in the trial fixture (a `cd` to another directory or a failed `cd`
still matches). The reading of each fix-loop trace confirms the working directory and the check's own output, with the real
shell's result (PowerShell prints a Boolean for `$?`).

## Evidence links
None in this repository. The private release records stay private.

## Decided
Owner: intent decisions 1 to 6, including the entry cap of 531, the recollection scope, the raised ceiling of 70 and the narrowed grader.

## Rejected alternatives
- Repeat the rule in Build: Build is at its 500-token hard maximum and the entry already reaches every Build session.
- Make the grader accept read-only prefixes or any shell shape: a failing prefix can skip the check and a later command can hide its exit.
- Rewrite the failed case or its graded traces: failures keep their records.

Results go to the PR body or the report, never here.
