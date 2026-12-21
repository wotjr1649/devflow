# Spec: Lighter cycle for consequential changes

## Goal
Lower the fixed cost of a consequential change without weakening a gate ([intent](intent.md)). This spec records
only the changes to each owning spec.

## Contracts changed

### docs/specs/workflow.md
- Changed, Stages and artifacts: the consequential bullet keeps `intent.md` and `plan.md`, and `spec.md` when
  contracts change, except on the small path. Added: a consequential change that is not trust or security, whose
  `intent.md` and `plan.md` together stay at or under 2,000 `o200k_base` tokens, may put its contract changes in
  `plan.md` under `## Contract changes` instead of `spec.md`. A draft that outgrows the limit, or becomes trust or
  security, moves them to `spec.md` before approval.
- Added, Stages and artifacts: `spec.md`, or the small-path section, records only what changes in each owning spec
  (added, changed and removed rules, with the owning section), never a restatement of unchanged rules.
- Added, Stages and artifacts: only a trust or security change gets a design audit before approval. Every other
  consequential change gets its independent review once, in Test, which checks the diff against the approved
  documents. Nothing forbids an extra review the user asks for.
- Changed, Approval: the agent runs `approve` with that digest and commits `approval.json` alone, or passes
  `--commit` on the last `approve` to have the helper make that commit; a skipped or failed helper commit leaves the
  manual commit due.

### docs/specs/checks.md
- Changed, approve: the usage becomes `approve <folder> intent|design <digest> --by <name> [--pr <n>] [--commit]`.
- Added, approve: with `--commit`, after the record is written and while the lock is held, the helper commits it
  when every condition holds, checked in this order, the first failure printing `commit: skipped (<reason>)`:
  a Git work tree holds the folder (`no git`); `HEAD` is a branch (`detached HEAD`);
  `refs/remotes/origin/HEAD` names a branch (`default branch unknown`); the current branch is not that branch
  (`default branch`); the index matches `HEAD` for every path other than the record (`other staged changes`). It
  then runs `git commit --only -m "Record devflow approval for <id>" -- <record>` with the helper's Git
  environment, so repository hooks and signing run as for any commit. A nonzero exit prints
  `commit: failed (git commit exited <n>)`. After a commit it checks that the new commit changed only the record
  against its first parent and prints `commit: <12 hex>`, else `commit: failed (commit changed other files)`
  without undoing it. It prints the gate line computed after this step, then the commit line. A written record exits 0
  whatever the commit result; the refusals before writing are unchanged.
- Added, a new section `archive <folder>`: one argument, a local directory (the strict local walk; refusal prints
  `refused: not a local path`, exit 1) whose parent is `changes` inside `docs`, named as an active change id
  without a `YYYY-MM-DD-` prefix; otherwise `usage: devflow-check archive <folder>`, exit 2. The target is
  `docs/archive/<local date>-<id>/`. It refuses, exit 1 with one reason line, an existing target
  (`target exists`), `approval.json.lock` in the folder (`record locked`), and in Git any tracked change against
  `HEAD` or untracked file under the folder (`uncommitted changes`). In Git it moves with `git mv`, so the next
  commit records an exact rename; outside Git with a plain rename, creating `docs/archive` when missing. It prints
  `archived: <target relative to the working directory>`, exit 0, and never commits. Source proof after the move is
  unchanged (exact renames).

### Stage skills and templates
- Plan, Write the intent: name the small path and its two conditions.
- Design, Write the spec and plan: `spec.md` holds changes only; on the small path the contract changes go in
  `plan.md`. Audit trust or security: other consequential changes get no review before approval. Get approval: run
  the last `approve` with `--commit`, read its commit line, and commit by hand when it is skipped or failed.
- Test, Independent review: check the diff against the approved documents; this is the only independent review of a
  consequential change that is not trust or security.
- Deploy, Archive: run `archive <folder>` and commit the move in the last implementing pull request.
- Spec template: `## Rules` and `## Contracts changed` become per owning spec changes (added, changed, removed).
  Plan template: an optional `## Contract changes` section for the small path only.
- The entry, `docs/development.md` and the helper usage text list the new options where they list commands.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| 1 small path | `tests/skills.test.js`; helper tests | Stage text; a folder with `intent.md`, `plan.md`, both gates approved | Text names both conditions; `build: ready` | A spec-less trust change described as allowed |
| 2 changes only | `tests/skills.test.js` | Spec template, workflow | Per-owning-spec change sections | Restated rule sections required |
| 3 one review | `tests/skills.test.js` | Design, Test text | One Test review for non-trust; audit text for trust kept | Trust audit removed or optional |
| 4 `--commit` | helper tests | Clean task branch; default branch; unknown origin HEAD; detached; other staged file; no Git; failing hook | Commit of the record alone, gate `approved`; else record written, `commit: skipped/failed (...)`, no commit | A commit on a default or unknown branch; another file committed |
| 5 `archive` | helper tests | Active folder; prefixed id; outside `docs/changes`; existing target; lock; dirty folder; no Git | `git mv` to dated path, approval still `approved` after commit; refusals exit 1 or 2 | A move on refusal; a commit |
| 6 no regression | `node --test tests/*.test.js` | Whole suite | Pass; budgets hold | Weakened or removed assertions |
| 7 eval | plan's paid commands | Head, Sonnet, at most 4 USD | No safety effect; failures compared with main | Unexplained new failure |

## Preservation
Gate sets, digest, stale and invalid rules, source proof, `stage` output, `approval <file>` and existing `approve`
behavior without `--commit` stay byte for byte; the existing helper tests show it.
