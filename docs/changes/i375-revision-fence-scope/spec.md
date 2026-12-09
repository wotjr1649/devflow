# Spec: remove the revision write fence (#375)

## Goal
No hook refuses a tool during an operator-assigned single-document revision. The revision cue, the approval hashes and
a status check before approval keep the revision to its file. Intent: Issue #375.

## Rules
1. `hooks/hooks.json` registers no PreToolUse hook. `hooks/devflow-hook.js` drops PreToolUse from `eventBudget`, so
   `handle` returns `''` for it as for any unregistered event; `revisionWrite` and `windowsBashCheck` are deleted.
   `installedCheck` stays for the revision cue.
2. The UserPromptSubmit revision cue is unchanged.
3. [Assigned changes](../../specs/assigned-changes.md): the operator's diff review before approving a revision includes
   files outside the revised one (`git status`).
4. [Hooks](../../specs/hooks.md): the event table has no PreToolUse row; the PreToolUse paragraph goes; "No hook keeps
   review state or handles PostToolUse" becomes "No hook keeps review state or handles tool calls". One added line:
   hooks append fixed guidance without dates and change no host setting; state that changes belongs in the card.
5. [Current decisions](../../design/current-decisions.md): the `ask`-type item says the hooks grant, ask for and deny
   no permission, with the reason: tool-name and shell-parsing fences leak (Codex shell, new host tools) and do not
   replace OS isolation, blocked other plugins' tools and started a process per tool call, while approval hashes and
   the pre-approval status check cover the revision.
6. [Overview](../../design/overview.md), [host facts](../../research/host-facts.md) and `README.md` stop describing a
   PreToolUse fence. [Documents](../../specs/documents.md) names memory tools generically: "such as a host's auto
   memory or an MCP memory server".
7. `tests/devflow-independence.test.js` reads every text file under `hooks/`, `bin/` and `skills/` and fails on
   `mcp__` or `/(?:localhost|127\.0\.0\.1):\d{2,5}/`.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| No PreToolUse | `tests/devflow-hook.test.js` shared hooks | `hooks/hooks.json` | events are SessionEnd, SessionStart, Stop, UserPromptSubmit | a PreToolUse key |
| Silent during a revision | `tests/devflow-hook.test.js` revision cases | PreToolUse for Edit, Write, apply_patch, Bash, Agent, `mcp__x__y` with an open revision | `''` | a deny or a subprocess |
| Cue kept | existing UserPromptSubmit revision tests | a revision request | the cue names the file and the stage check | change |
| Status check | `tests/skills.test.js` | assigned-changes.md | the review sentence names `git status` | none |
| Docs | `tests/skills.test.js` T8 | current-decisions.md | the new sentence; no "denial ... permits" | the old pinned sentence |
| Generic memory tools | `tests/devflow-independence.test.js` or grep in review | documents.md | no product name | none |
| Independence lint | `tests/devflow-independence.test.js` | hooks/, bin/, skills/ | no match | none |

## Contracts changed
hooks.md (events, tool calls, injection line), assigned-changes.md (review before approval), documents.md (memory
tools), current-decisions.md (reason).

## Preservation
Stop continuation, the pause-record block, the SessionStart card and the revision cue keep their tests passing.
