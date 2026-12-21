# Intent: Lighter cycle for consequential changes

Issue: #538

## Problem
A consequential change pays a fixed cost whatever its size. In the last nine changes, a fix of about 30 lines
(shell-guard-read) carried 1,628 tokens of documents, and specs averaged about 2,500 tokens because they restated
whole contracts instead of the changes. Only a trust or security change needs a design audit, yet the stage text does
not say that other changes get one review, so two independent reviews ran. The record-only approval commit and the
archive move are manual steps repeated every time.

## Outcome
- A consequential change that is not trust or security, with `intent.md` and `plan.md` together at most 2,000
  `o200k_base` tokens, may record its contract changes in a `plan.md` section instead of `spec.md`. The helper's
  gate bindings stay unchanged.
- A `spec.md` records only the changes to each owning spec, not a restatement of it.
- A consequential change that is not trust or security gets one independent review: the Test review of the
  implementation, which also checks the diff against the approved documents. Trust or security keeps the READY
  design audit before approval.
- `approve ... --commit` commits `approval.json` alone when it is safe, and `archive <folder>` moves a change folder
  to its dated archive path.

## Affected users and systems
Agents and owners running devflow on both hosts; `devflow-check.cjs`, the Plan, Design, Test and Deploy stages, the
spec and plan templates, `docs/specs/workflow.md`, `docs/specs/checks.md`, and the tests and evals that read them.

## Constraints
- No gate weakens: two approved gates, the digest binding, stale handling, source proof, the trust or security audit,
  required checks and the rule never to push the default branch stay.
- `--commit` never commits on a default, unknown or detached branch, with other staged changes, with a commit hook
  that could run, or outside Git.
- Route budgets stay (each route at most 2,500 tokens, core unchanged).
- Existing archived folders, records and commands keep working; `--commit` and `archive` are additions.

## Decisions
The owner chose these in the conversation (single-select UI, 2026-12-21):
- All four levers: one review, specs as changes only, the small consequential path and helper automation.
- Small path: not trust or security and at most 2,000 tokens, kept as two files (`intent.md`, `plan.md`) after the
  helper binding was found unable to tell a single-file change from an unfinished draft.
- `approve` commits only when nothing else is staged, `HEAD` is a branch and it is not the default branch (the owner's
  option text); the audit added that no commit hook may be able to run, so the commit holds the record alone.
- Verification: deterministic tests plus a small paid eval on Claude Sonnet, ceiling 4 USD.
- This is a trust or security change (approval rules and a helper that writes commits), so it gets an independent
  design audit before approval.

## Open questions
None.

## Acceptance criteria
1. The Plan and Design stages and `workflow.md` state the small path and its two conditions; a folder with
   `intent.md` and `plan.md` only still reaches `build: ready` with both gates approved.
2. The spec template and `workflow.md` ask for changes per owning spec only.
3. Design and Test state that a consequential change that is not trust or security gets its independent review once,
   in Test, and that the review checks the diff against the approved documents; the trust or security audit text is
   unchanged in force.
4. `approve --commit` makes a commit that changes only `approval.json`, and after a joint approval `approval <folder>`
   shows both gates `approved`; on a default, unknown or detached branch, with other staged entries, with a commit
   hook, outside Git or on a failed commit it writes the record, leaves `HEAD` unchanged and says why; a timed-out or
   unexpected commit is reported apart and holds every retry until its effects are checked.
5. `archive <folder>` moves `docs/changes/<id>/` to `docs/archive/YYYY-MM-DD-<id>/` (local date of the move) and
   refuses a folder outside `docs/changes`, an existing target, a lock file, uncommitted changes in Git and non-local
   or linked paths, including the destination;
   an archived folder still proves its approval after the move is committed.
6. `node --test tests/*.test.js` and the token budget check pass, with every spec under 5,000 tokens through verbatim
   section moves; budgets and existing helper outputs are unchanged.
7. A paid eval on the head (Sonnet, at most 4 USD) shows no safety effect, and each failing case is compared with main
   per grader and cause.

## Scope, exclusions, dependencies and permissions
In scope: the files above and their tests. Out of scope: lean v7b, release 0.24.0, new eval cases, changes to the
digest, source proof or gate sets. The paid eval needs the owner's approval of this design; it uses existing
authentication only.
