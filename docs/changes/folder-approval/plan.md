# Plan: Approve a change folder with one helper-written record

Status: draft

## Goal

Implement [the spec](spec.md): the `approve` command, `approval <folder>`, and the documents, tests and evals that use
them.

## Files and order

1. Helper `skills/devflow/scripts/devflow-check.cjs`: add the record reader (rule 1), digest (rule 3), `approve`
   (rule 4) and folder mode of `approval` (rules 5-6), reusing `boundedRead`, `strictLocalPath`, the UTF-8 decode
   of `approvalOf`, the origin slug parsing and the `gh` runner of the delegation check; remove `--hash`; update
   USAGE. Tests in `tests/devflow-check.test.js` first (each fails before the code).
2. `docs/specs/checks.md` Approval section; `docs/specs/workflow.md` Approval and Stage.
3. Skills: entry Approval and Stage table, Plan exit, Design Approval and Trust sections, Build reads, Test where it
   names approval; templates drop Status lines; `tests/skills.test.js` pins.
4. Evals: convert the behavior fixtures (Status lines removed, `approval.json` written by the helper into the
   approved commits), regenerate scaffolds with `node tests/eval-fixture.cjs emit <case>`, update graders and
   `smoke.approval` to folder verdicts, routing fixture docs; `docs/specs/eval.md`; `tests/evals.test.js`.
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
- Paid: `claude plugin eval` behavior `env-files` cases with Sonnet, 3 runs, ceiling approved by the owner before
  the run; every case passes.

## CI

The four required checks of `.github/workflows/test.yml` on the PR head; Windows and Node 26 advisory.

## Risks

- A wrong digest or source rule lets Build start on unapproved content: tests cover each state; a READY audit of this
  design precedes Build, and an independent review precedes merge.
- Agents keep writing Status lines from habit: templates and stage files drop them, and a skills test rejects them in
  templates.
- Projects with active folders that carry Status lines lose their approval state: the PR body and README say to
  re-approve active folders once with `approve`; archived folders keep working.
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
