# Plan: remove the revision write fence (#375)

## Goal
Remove the PreToolUse fence as [the spec](spec.md) sets out.

## Files and order
1. Tests first: `tests/devflow-hook.test.js` expects no PreToolUse key and `''` for tool events during a revision; the
   deny and Windows-wrapper cases go. New `tests/devflow-independence.test.js`. `tests/skills.test.js` T8 pins the new
   decision sentence and the assigned-changes review sentence.
2. `hooks/hooks.json`, `hooks/devflow-hook.js`, `hooks/check-command.js`.
3. Docs: hooks.md, assigned-changes.md, documents.md, current-decisions.md, overview.md, host-facts.md, README.md.

## Git
Base `6c1f3f7` (main after PR #374). Branch `fix/375-revision-fence-scope` in the primary checkout; no worktree.

## Inputs and conditions
None beyond the repository.

## Commands and expected assertions
- `node --test tests/devflow-hook.test.js tests/devflow-independence.test.js tests/skills.test.js`: the new cases fail
  before step 2 and pass after.
- `node --test --test-timeout=120000 tests/*.test.js`: no failures.
- `node tests/devflow-token-budget.cjs`: exit 0.

## CI
The required checks of `test.yml` on the PR; the main push run after merge.

## Risks
- A Claude session can write outside the revised file during a revision. Limit: the cue asks it not to, approval hashes
  catch changes to the three documents and contracts, and the operator checks `git status` before approving.
- Codex asks users to re-trust the hooks after an update. Limit: released together with #378 when the user asks.
- Undo: revert the merge commit.

## Dependencies
None.

## Evidence links
`.work/devflow/i375/` ledger notes; `.work/review/` adversarial review.

## Decided
- 2026-12-09, the owner: remove the whole fence and keep guidance; no principle sentence; no MCP sentence in the
  delegation reference; replace #376 with the status check; keep the injection line and the independence lint; a
  pre-build audit by the Codex pane.

## Rejected alternatives
- Removing only Agent, Task and `mcp__`: keeps a shell-parsing fence that Codex bypasses and a process per tool call.
- A principle sentence about other tools: hooks and skills that never name them already leave them alone.
- A CLI report of changed files (#376): without stored state it cannot tell earlier changes from revision edits.

Results go to the checkpoint or the evidence record, never here.
