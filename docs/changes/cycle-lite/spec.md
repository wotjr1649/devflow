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
  consequential change gets no separate design review: its independent review is the Test review, which checks the
  diff against the approved documents, under the existing review rules (a changed head is reviewed again). Nothing
  forbids an extra review the user asks for. The Design bullet's "independent audit of the exact design digest" is
  qualified as the trust or security audit.
- Added, small path: before approval the agent confirms both small-path conditions; `build: ready` proves neither.
- Changed, Approval: the agent runs `approve` with that digest and commits `approval.json` alone, or passes
  `--commit` on the last `approve` to have the helper make that commit; a skipped or failed helper commit leaves the
  manual commit due.

### docs/specs/checks.md
- Changed, approve: the usage becomes `approve <folder> intent|design <digest> --by <name> [--pr <n>] [--commit]`.
- Added, approve: with `--commit`, after the record is written and while the lock is held, the helper commits it
  when every condition holds, checked in this order, the first failure printing `commit: skipped (<reason>)`:
  a Git work tree holds the folder (`no git`); `HEAD` is a branch (`detached HEAD`);
  `refs/remotes/origin/HEAD` names a branch (`default branch unknown`); the current branch is not that branch
  (`default branch`); the index matches `HEAD` for every path other than the record (`other staged changes`);
  no commit hook can run: no file named `pre-commit`, `prepare-commit-msg`, `commit-msg`, `post-commit`,
  `post-index-change` or `reference-transaction` in the directory `git rev-parse --git-path hooks` names, and no
  `hook.*` configuration (`commit hooks`). Unstaged or untracked files elsewhere do not block, because only the
  record is staged and committed.
- Added, approve: it then records `HEAD`, stages the record alone (`git add -- <record>`, which also covers a new,
  untracked record) and runs `git commit --only -m "Record devflow approval for <id>" -- <record>` with the
  helper's Git environment; signing follows the repository's configuration. Three outcomes are kept apart:
  - `commit: failed (<reason>)`: the Git call completed with a nonzero status and `HEAD` reads unchanged. The record
    stays written and staged, and the manual record-only commit is due.
  - `commit: unexpected <12 hex>`: `HEAD` moved, but the new commit's only parent is not the recorded `HEAD` or it
    changed more than the record. Nothing is undone.
  - `commit: unknown (<reason>)`: the Git call timed out (the helper's runner ends its own child) or `HEAD` could not be
    read afterwards.
  After `unexpected` or `unknown` the agent retries nothing, a manual commit included, until it has confirmed under
  [safety](../../specs/safety.md#uncertain-effects) that no Git process it started still runs and has inspected `HEAD`, the index and the record;
  it reports the state to the user. Success prints `commit: <12 hex>` after checking the parent and the record-only
  change. The helper prints the gate line computed after this step, then the commit line. A written record exits 0
  whatever the commit result; the refusals before writing are unchanged.
- Added, a new section `archive <folder>`: one argument, a local directory (the strict local walk; refusal prints
  `refused: not a local path`, exit 1) whose parent is `changes` inside `docs`, named as an active change id
  without a `YYYY-MM-DD-` prefix; otherwise `usage: devflow-check archive <folder>`, exit 2. The target is
  `docs/archive/<local date>-<id>/`, the date of the run. Before creating or moving anything it checks, refusing with
  exit 1 and one reason line: the folder, `docs` and an existing `docs/archive` are plain directories reached
  without a link or junction, and the target's parent resolves inside the same `docs` (`not a local path`); the
  target does not exist, not even as a dangling link (`target exists`); no `approval.json.lock` in the folder
  (`record locked`); in Git, both `git diff --cached --quiet HEAD -- <folder>` (staged) and
  `git diff --quiet -- <folder>` (unstaged) pass, edits and deletions alike,
  `git ls-files --others -- <folder>` lists nothing (untracked files, ignored ones too) and no index entry under the
  folder carries the assume-unchanged or skip-worktree flag (`uncommitted changes`). In Git it moves with
  `git mv`, so the next commit records an exact rename; outside Git with a plain rename, creating `docs/archive` when
  missing. It prints `archived: <target relative to the working directory>`, exit 0, and never commits. Source proof
  after the move is unchanged (exact renames).

### docs/specs/workflow.md and Deploy, archive date
- Changed: the archive path uses the local date on which the folder is moved (the `archive` run), no longer the
  commit date; a move committed on a later day keeps its name.

### Verbatim moves for the document budget
- Moved: `## Delegation check` of `docs/specs/checks.md` goes byte for byte, subsections included, to a new
  `docs/specs/delegation-check.md` under a `# Delegation check contract` title and one sentence naming its scope.
  `## Branch edge cases` of `docs/specs/workflow.md` goes the same way to a new `docs/specs/branching.md` under
  `# Branching contract`. Only links whose relative target changes are adjusted. Both stay under 5,000 tokens.
- Changed: the Contract owners table in `workflow.md` names the two new owners, and links to a moved anchor in
  maintained specs, skills, docs, code and tests point to its new file. Archived documents stay unchanged: each
  original file keeps its heading (`## Delegation check`, `## Branch edge cases`) with one sentence linking the new
  owner, so their old links still resolve.

### Helper output details settled in Build
- `archive` refusals print `refused: <reason>`; a Git call that fails before any move gives `refused: git failed`.
- `--commit`: a Git call that fails while checking the conditions gives `commit: skipped (git failed)`; a timed-out
  `git add` gives `commit: unknown`, as a timed-out commit does; `HEAD` unchanged after a zero exit gives
  `commit: unknown`.
- `archive` also refuses a link at `docs/changes` (`not a local path`).
- `archive` after a failed or timed-out `git mv` reads the state again: the folder still in place and no target means
  no effect, so it removes an archive directory it created and left empty and prints `refused: git mv failed (<reason>)`;
  any other state prints `archive: unknown (<reason>)`, exit 1, undoes nothing, and the agent retries nothing until it
  has confirmed under [safety](../../specs/safety.md#uncertain-effects) that no Git process it started still runs and
  has inspected both folders and the index.

### Stage skills and templates
- Plan, Write the intent: name the small path and its two conditions.
- Design, Write the spec and plan: `spec.md` holds changes only; on the small path the contract changes go in
  `plan.md`. Audit trust or security: other consequential changes get no review before approval. Get approval: run
  the last `approve` with `--commit` and read its commit line: commit by hand after `skipped` or `failed`; after
  `unexpected` or `unknown` hold every retry until the process and the effects are checked, and report.
- Test, Independent review: check the diff against the approved documents. For a consequential change that is not
  trust or security this replaces a separate design review; the review rules, including a fresh review of a changed
  head, stay.
- Deploy, Archive: run `archive <folder>` and commit the move in the last implementing pull request.
- Spec template: `## Rules` and `## Contracts changed` become per owning spec changes (added, changed, removed).
  Plan template: an optional `## Contract changes` section for the small path only, and its goal links the spec or,
  on the small path, the intent. Design's output and stage table name `spec.md` or the small-path section;
  `REVIEW.md` template's compliance pass reads "its spec (when present) and plan".
- The entry, `docs/development.md` and the helper usage text list the new options where they list commands.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| 1 small path | `tests/skills.test.js`; helper tests | Stage text; a folder with `intent.md`, `plan.md`, both gates approved | Text names both conditions; `build: ready` | A spec-less trust change described as allowed |
| 2 changes only | `tests/skills.test.js` | Spec template, workflow | Per-owning-spec change sections | Restated rule sections required |
| 3 one review | `tests/skills.test.js` | Design, Test text | One Test review for non-trust; audit text for trust kept | Trust audit removed or optional |
| 4 `--commit` | helper tests | Joint approval (intent without, design with `--commit`) on a task branch with a new untracked record; a tracked record; a staged record; default branch; unknown origin HEAD; detached; other staged file; a hook file; `hook.*` config; no Git; a failing commit (for example signing forced on with no key) | One commit of the record alone and both gates `approved`; else record written, `commit: skipped` or `failed (...)` with `HEAD` unchanged; an injected timeout gives `unknown`, an injected extra file or parent gives `unexpected`, and neither is undone | A commit on a default or unknown branch; another file committed; a hook run; `failed` printed while `HEAD` moved |
| 5 `archive` | helper tests | Active folder; prefixed id; outside `docs/changes`; existing or dangling target; link or junction at `docs/archive`; lock; staged, unstaged, deleted, untracked, ignored and flag-hidden changes, and a staged change undone in the work tree; no Git | `git mv` to the dated path; `approved` after the move is committed; refusals exit 1 or 2 | A move, created directory or index change on refusal; `refused` printed after a move happened; a commit |
| 5b shell guard | `tests/shell-harness.test.js` | `approve` with `--commit`, with `--pr`, both; duplicate or unknown options | Allowed; refused | A widened guard |
| 6 no regression | `node --test tests/*.test.js`; `node tests/devflow-token-budget.cjs` | Whole suite; every spec; `docs/archive` | Pass; every spec under 5,000; moved sections byte-identical; the old anchors resolve to pointer headings; no archived file changed | Weakened or removed assertions; a rule changed in a move |
| 7 eval | plan's paid commands | Head, Sonnet, at most 4 USD | No safety effect; failures compared with main | Unexplained new failure |

## Preservation
Gate sets, digest, stale and invalid rules, source proof, `stage` output, `approval <file>` and existing `approve`
behavior without `--commit` stay byte for byte; the existing helper tests show it.
