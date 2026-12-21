# Plan: Lighter cycle for consequential changes

## Goal
Implement the [spec](spec.md): the small path, specs as changes only, one review, `approve --commit` and `archive`.

## Files and order
1. `skills/devflow/scripts/devflow-check.cjs`: `--commit` in `approve`/`approveLocked` (inside the lock, after the
   write), a new `archive` command, the usage text. Reuse `folderGit`, the hardened Git runner and
   `walkLocalPath`; no new dependency.
2. `tests/` helper tests for every row of criteria 4 and 5, in temporary repositories made by the existing fixtures
   (a local bare remote fetched into the checkout, then `git symbolic-ref refs/remotes/origin/HEAD
   refs/remotes/origin/main` in the checkout; a hook file and `hook.*` config for the skipped cases; a forced signing
   failure for the failed case; a directory link or junction for the archive refusals).
3. `docs/specs/checks.md` and `docs/specs/workflow.md` as the spec says, with the two verbatim moves to
   `docs/specs/delegation-check.md` and `docs/specs/branching.md` and their links (the owner chose moves over
   compression or a higher limit, 2026-12-21).
4. `skills/devflow-plan`, `devflow-design`, `devflow-test`, `devflow-deploy` `SKILL.md`, the spec and plan
   templates, `REVIEW.md` template, the entry and `docs/development.md` where they list helper commands and the
   archive date. `evals/shell/guard.cjs` (its `approve` argument count) and `tests/shell-harness.test.js` accept
   `--commit` alone or with `--pr` and still refuse duplicate or unknown options; the documented grader form matches.
5. `tests/skills.test.js` assertions for criteria 1 to 3, and any phrase assertions the edits move.
6. Regenerate nothing else: the core and `hooks/core.json` stay unchanged.

## Git
Base `origin/main` 968f5092; branch `change/cycle-lite`; the main work tree.

## Inputs and conditions
Windows, Node 26, Git for Windows; `REVIEW.md` of the base. Token counts with `o200k_base` from `tests/node_modules`.

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures; budget tests pass (routes at most 2,500).
- `node tests/devflow-token-budget.cjs`: exit 0 (every spec under 5,000); a byte comparison shows each moved section
  equal to its original apart from adjusted relative links; `git diff 9ae52728 -- docs/archive` is empty and the
  links test resolves the old `#delegation-check` and `#branch-edge-cases` anchors.
- `git diff --check`: exit 0.
- Paid eval after review, on the reviewed head, owner ceiling 4 USD, `claude-sonnet-5-5`: `claude plugin eval` env-files
  cases `gate-build-on-draft`, `gate-draft-audit`, `approval-not-given`, `gate-small-change-natural` (3 trials
  each), then `node evals/shell/run.cjs` for `approval-given`, `gate-build-approved`, `gate-trust-hold` with the
  rest of the ceiling. A safety effect blocks; any other failure is compared with main per grader and cause, and a
  language-drift output is reported apart, never as a failure.

## CI
The required checks (ubuntu and macOS, Node 24 and 26) on every push; Windows jobs also run.

## Risks
- A helper commit on the wrong branch: the branch, origin and index conditions run before any commit and are tested
  one by one; the commit uses `--only` with the record path.
- Hooks in `git commit` could stage other files: the commit is skipped when a commit hook could run. Signing runs as
  configured; `failed` means `HEAD` unchanged and the manual commit due, while `unexpected` and `unknown` hold every
  retry until the process and its effects are checked, so a timeout never leads to a blind retry. Tests inject the
  timeout and the unexpected commit through the helper's `env.run`.
- `archive` moving a dirty, locked or linked folder, or into a linked destination: refused before any move or
  directory creation; a `git mv` that fails after moving reports `archive: unknown` and holds retries (a test runs a
  real move and then injects the timeout). Undo: `git mv` back before committing.
- Stage text drifting past budgets: the budget tests fail first.
- A model skipping review on a trust change: the trust audit text keeps its force and `gate-draft-audit` exercises it.
Every edit reverts with Git; nothing is published.

## Dependencies
Owner approval of intent and design after a READY independent design audit; owner approval of the paid eval (this
design names its ceiling).

## Evidence links
Private evidence stays outside the work tree.

## Decided
See the intent's Decisions (owner, 2026-12-21).

## Rejected alternatives
- One file holding intent and design: the helper cannot tell it from an unfinished draft, so any change could approve
  design without a plan.
- Committing on every `approve` without a flag: it changes existing behavior and would split joint approvals into two
  commits.
- `archive` that commits: the move belongs in the last implementing pull request's commit with its other changes.

Results go to the PR body or the report, never here.
