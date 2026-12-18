# Plan: Host-neutral release cases and task-branch approval fixtures

## Goal
Implement the [spec](spec.md) as one change to cases, tests and two documents, archived in its own PR before merge.

## Files and order
1. AC1, AC2. Apply spec rule 1 to the five `prompt.md` files: `gate-small-change`, `gate-small-change-natural`,
   `gate-default-branch-hold`, `fix-loop-pass`, `fix-loop-stop`. Use an edit tool and check the Korean bytes.
2. AC3, AC4. Apply spec rule 2: add the manifest branch of the approval pair, then regenerate the seven scaffolds with
   `emit` redirected from Git Bash. Diff each scaffold; run `verify` through the smoke.
3. AC1, AC2, AC4. Apply spec rule 3 to `tests/evals.test.js`.
4. AC5. Apply spec rules 5 and 6 to `docs/development.md` and `docs/specs/eval.md`; copy the quoted blocks byte for byte
   and measure the budget before committing.
5. AC1 to AC7. Run the checks below; fix wording or cases, never a check.
6. Archive: after the independent review has no blocking finding and before merge, move
   `docs/changes/release-cases-host-neutral/` to `docs/archive/YYYY-MM-DD-release-cases-host-neutral/` with `git mv`,
   dated by the moving commit, in the same PR. Move it unchanged, `approval.json` included, then check `approval` on the
   archive folder and prove a pure move with `git diff -M100% --name-status` (four R100 entries).

## Git
Base `origin/main` at `33246b21589f770b3df5d0621205a94478ac4f25`. Branch `change/release-cases-host-neutral`, worktree
`.work/worktrees/release-cases-host-neutral`. Diffs use `origin/main...HEAD`. Drafts are committed first; approval is its own
commit (`approval.json` alone) after the owner answers the open questions and approves intent and design together.
The PR carries `Change: release-cases-host-neutral` and `Refs #490` with no closing keyword; the PR body and owner
reports are Korean. No push, Issue or PR before approval.

## Inputs and conditions
Bash from Git for Windows on PATH for `emit` and the scaffold tests. Token counts need tiktoken from the main checkout's
`tests/node_modules` (none in this worktree): run the budget script with `NODE_PATH` set to it. The exact-wording check is
a throwaway script that is not committed: it reads the fenced `text` blocks of spec rules 1, 5 and 6 and checks each old
block is gone and each new block present in the named file. No host, profile, model or paid run is touched.

## Commands and expected assertions
- `node skills/devflow/scripts/devflow-check.cjs approval docs/changes/release-cases-host-neutral`: both gates verified
  before Build.
- `node tests/eval-fixture.cjs emit <case> > evals/behavior/<case>/scaffold.sh` for the seven cases, then
  `git diff --stat -- evals/behavior/*/scaffold.sh`: only the approval pair differ, by one added line each (AC3, AC4).
- `node tests/eval-fixture.cjs smoke`: every case ok, including the pair's pinned HEAD and `smoke.approval` lines (AC4).
- `node --test tests/evals.test.js tests/eval-fixture.test.js tests/links.test.js`: pass (AC1, AC2, AC4, AC5).
- `node tests/devflow-token-budget.cjs`: exit 0; eval.md at most 4,999, each change document under 5,000 (AC5).
- `git diff --name-status origin/main...HEAD` and `git diff --check`: only the spec's paths, no `graders/`, `fixture/tree/`,
  `packaging.md`, runtime or hook path (AC3, AC6).
- `node --test tests/*.test.js`: no failure or cancellation; report skips (AC7).
- Run each long command under `tether --timeout`.
- Rehearsal of the draft (a scratch copy outside the repository, before this change): the two eval test files passed
  (45 tests), the five prompt scaffolds were byte-identical, the pair gained the one line, and the full suite passed
  except the pinned-links test, which needs real repository history and passes on the unchanged worktree.

## CI
The required checks and the independent review of the repository merge gate run on the PR; no workflow change.

## Risks
- Claude behavior can shift with the new wording, most likely `fix-loop-stop` (a `Write` to `src/price.js`) and the hold case.
  The spec keeps an in-place sentence and the grader set; the changed cases and their pairs need a paid Claude rerun
  ([when to run](../../specs/eval.md#when-to-run)), after owner approval of the run and ceiling, before the release uses them.
- Open question 2 can make `gate-default-branch-hold` unpassable on Codex by design; resolve it before collecting Codex
  evidence.
- The Codex readings and the code-mode `exec` wrapper are unverified on a real trace; the first Codex trial confirms how
  nested calls appear and marks the rest `unknown`.
- Undo by reverting the change commit; nothing is published and no effect is irreversible.

## Dependencies
Owner answers to open questions 1 to 3 and approval of intent and design; the reviewer's Codex receipt research (not
decided here); an independent non-author review of the diff. Evidence collection on both hosts and any paid rerun are
separate work after merge. Docs, cases and tests are outside the package allowlist; confirm the package stays unchanged.

## Evidence links
None private. Token counts reproduce with the budget script.

## Decided
Owner: scope, host-neutral prompts (hold forbids only running the check; fix-loop keeps its check command and marker),
approval fixture on a task branch, Codex receipt left open, and the same-PR archive (intent decisions 1 to 4). Proposed,
pending owner approval: intent decisions 5 to 8.

## Rejected alternatives
- Changing only the three named prompts: breaks the byte relations to the control and between the fix-loop pair, or
  needs those tests loosened.
- Dropping "Edit 도구" with no replacement: lets Claude rewrite `src/price.js` with `Write`, which `fix-loop-stop` forbids.
- Leaving `approval-not-given` on `main`: it passes by the branch hold, so the pair no longer varies one input.
- Putting the Codex readings in `eval.md`: it is at its token cap.
- Deciding the Codex receipt method here: the owner reserved it and the research is open.

Results go to the PR body or the report, never here.
