# Plan: remove the revision write fence (#375)

## Goal
Remove the PreToolUse fence under [the spec](spec.md).

## Files and order
1. Tests first: four events and silent revision tool calls in `tests/devflow-hook.test.js` (cue assertions kept, deny
   and Windows-wrapper cases removed); the independence lint; T8 and the docs assertions in `tests/skills.test.js`.
2. `hooks/hooks.json`, `hooks/devflow-hook.js`, `hooks/check-command.js`.
3. Docs: hooks.md, assigned-changes.md, documents.md, current-decisions.md, overview.md, host-facts.md, README.md.

## Git
Base `6c1f3f7` (main after PR #374). Branch `fix/375-revision-fence-scope` in the primary checkout; no worktree.

## Inputs and conditions
Repository checks need only the checkout; host checks follow
[checks that fit the change](../../development.md#checks-that-fit-the-change).

## Commands and expected assertions
- `node --test tests/devflow-hook.test.js tests/devflow-independence.test.js tests/skills.test.js`: new cases fail
  before step 2 and pass after.
- `node --test --test-timeout=120000 tests/*.test.js`: no failures.
- `node tests/devflow-token-budget.cjs`: exit 0.
- Before the PR, on the staged candidate package: synthetic PreToolUse input to the hook entry point gives no output,
  and its `hooks/hooks.json` holds the four events.
- New Claude Code and Codex sessions in the isolated profiles load the four events, show the card and the revision
  cue, and release the session. Owner decision (2026-12-09): run once on the release candidate batched with #378, which
  needs one Codex re-trust; until then this path is recorded as unrun.

## CI
The required checks of `test.yml` on the PR; the main push run after merge.

## Risks
- Revision writes are unrestricted. The cue requests scope, hashes check approved documents and declared contracts, and
  the operator reviews other changes with `git status`; ignored files remain outside that view.
- Codex asks users to re-trust the hooks after an update; the release is batched with #378 when the user asks.
- Undo: revert the merge commit.

## Evidence links
Evidence: `.work/devflow/i375/`; audit: `.work/review/i375-audit.md`.

## Decided
- 2026-12-09, the owner: remove the whole fence and keep guidance; no principle sentence; no MCP sentence in the
  delegation reference; replace #376 with the status review; keep the injection line and the independence lint; a
  pre-build audit by the Codex pane.

## Rejected alternatives
- Removing only Agent, Task and `mcp__`: keeps a shell-parsing fence that Codex bypasses and a process per tool call.
- A principle sentence about other tools: hooks and skills that never name them already leave them alone.
- A CLI report of changed files (#376): without stored state it cannot tell earlier changes from revision edits.

Results go to the checkpoint or the evidence record, never here.
