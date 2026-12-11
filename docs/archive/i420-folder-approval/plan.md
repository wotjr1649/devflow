# Plan: Approve a change folder with one helper-written record

Status: approved 2026-12-11 by owner (chat); sha256 00523d4d25af53296c1f73edf4a88ba35984da814ba14acbbc8f4c4394775ceb

## Goal

Implement [the spec](spec.md): the `approve` command, `approval <folder>`, and the documents, tests and evals that use
them.

## Files and order

1. Helper `skills/devflow/scripts/devflow-check.cjs`: record reader and writer (rules 1, 5), digest (rule 3), folder
   mode of `approval` (rules 4, 6), reusing `boundedRead`, `strictLocalPath`, the UTF-8 decode of `approvalOf`, the
   origin slug parsing and the `gh` runner of the delegation check; remove `--hash`; update USAGE. Tests in
   `tests/devflow-check.test.js` first, each failing before the code.
2. `docs/specs/checks.md` Approval section; `docs/specs/workflow.md` Approval and Stage; `docs/specs/safety.md` where
   it names Status lines.
3. Skills: entry Approval and Stage table (replacing the Status text), Plan exit, Design Approval and Trust
   sections, Build reads, Test and Deploy where they name approval; templates drop Status lines; `tests/skills.test.js`.
4. Evals: behavior fixtures drop Status lines; approved commits gain an `approval.json` written by the helper;
   scaffolds regenerated with `node tests/eval-fixture.cjs emit <case>`; `smoke.approval` holds folder verdicts;
   approval-given grades the record and the helper run (env-shell keeps Bash), approval-not-given forbids creating
   `approval.json` (`target: files`); routing fixture documents; `docs/specs/eval.md`; `tests/evals.test.js`,
   `tests/eval-fixture.test.js`.
5. README, `docs/development.md` and `docs/design/current-decisions.md` (decision record).

## Git

Base `main`; branch `change/folder-approval` in a separate worktree; one PR. This folder's own intent, spec and plan
keep Status lines and are approved with `approval <file>`; the folder is archived as `YYYY-MM-DD-folder-approval`
when #422's rule lands first, else by the current practice.

## Inputs and conditions

Node 22 or later; Git 2.45 or later; tests use a fake `gh` and no network.

## Commands and expected assertions

- `node --test --test-timeout=120000 tests/*.test.js`: exit 0, no test skipped that ran before.
- `node tests/devflow-token-budget.cjs`: exit 0.
- `node tests/eval-fixture.cjs smoke`: every case ok with folder verdicts.
- Paid, after the owner approves the ceiling: `claude plugin eval` with `--model claude-sonnet-5-5`, 3 runs, the
  `env-files` cases on Windows and the `env-shell` cases under WSL2 when available, else reported unrun; every run
  case passes.

## CI

The four required checks of `.github/workflows/test.yml` on the PR head; Windows and Node 26 advisory.

## Risks

- A wrong digest or source rule lets Build start on unapproved content: tests cover each state; a READY audit of this
  design precedes Build, and an independent review precedes merge.
- Agents keep writing Status lines from habit: templates and stage files drop them, and a skills test rejects them in
  templates.
- Projects with active folders that carry Status lines lose their approval state: rule 10; the PR body and README
  say to re-approve active folders once; archived folders keep working.
- Proof by a record-only commit is weaker after squash or copy: the gate falls to `unverified`, never to `approved`,
  and is approved again with a record-only commit after the user confirms.
- Undo: revert the merge commit; no data outside the repository changes.

## Dependencies

The owner's approval of this spec and plan; a READY audit; the ceiling for the paid behavior run.

## Evidence links

None.

## Decided

- Owner, 2026-12-11: one helper-written record per folder; approved intent of this change.
- Owner, 2026-12-11: archive names `YYYY-MM-DD-<id>` (#422, separate change).

## Rejected alternatives

- Upstream hashes in document bodies: rejected by the owner (hand-maintained, token cost).
- Approval as a merged documents PR only: breaks Git-free work and adds a PR round trip per gate.
- A read-only `build-ready` over the current Status lines: leaves #420 open.
- Git commit ordering of approvals: fails Git-free and on squash or cherry-pick.
