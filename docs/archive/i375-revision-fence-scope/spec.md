# Spec: remove the revision write fence (#375)

## Goal
No hook refuses a tool during an assigned single-document revision. The cue requests that scope; approval hashes detect
document and declared-contract drift, and the operator reviews other changed files before approval. Intent: Issue #375.

## Rules
1. Remove PreToolUse registration, dispatch and budget, `revisionWrite` and `windowsBashCheck`. Keep `installedCheck`
   for the revision cue; unregistered events return `''`.
2. The UserPromptSubmit revision cue and the Stop task number keep their fields.
3. [Assigned changes](https://github.com/wotjr1649/devflow/blob/e71528802e1fba11a68a6993a647cc536ccef0eb/docs/specs/assigned-changes.md): before approving a revision, the operator reviews its diff and
   other changed files with `git status`.
4. [Hooks](https://github.com/wotjr1649/devflow/blob/e71528802e1fba11a68a6993a647cc536ccef0eb/docs/specs/hooks.md): no PreToolUse row or paragraph; "handles PostToolUse" becomes "handles tool calls".
   Added line: "Hooks use undated guidance templates and change no host setting; changing resume state belongs in the
   card."
5. [Current decisions](../../design/current-decisions.md): the hooks grant, ask for and deny no permission. Reason:
   tool-name and shell parsers missed host paths, blocked other plugins and spawned a process per matched call.
6. [Documents](https://github.com/wotjr1649/devflow/blob/e71528802e1fba11a68a6993a647cc536ccef0eb/docs/specs/documents.md): memory tools are named generically ("such as a host's auto memory or an MCP
   memory server"), and rule 10 reads "The assignment gate and CLI write rules enforce their documented boundaries;
   host permissions govern other surfaces." [Overview](../../design/overview.md), [host facts](../../research/host-facts.md)
   and `README.md` stop describing a PreToolUse fence.
7. `tests/devflow-independence.test.js` reads every text file under `hooks/`, `bin/` and `skills/` and fails on
   `mcp__` or `/(?:localhost|127\.0\.0\.1):\d{2,5}/`.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| No PreToolUse | `tests/devflow-hook.test.js` shared hooks | `hooks/hooks.json` | SessionEnd, SessionStart, Stop, UserPromptSubmit | a PreToolUse key |
| Silent during a revision | `tests/devflow-hook.test.js` | PreToolUse for Edit, Write, apply_patch, Bash, Agent, `mcp__x__y` with an open revision and `run: assert.fail` | `''` | a deny or a subprocess |
| Cue kept | existing revision cue tests, deny parts removed | a revision request | file, stage check and root | change |
| Status review | `tests/skills.test.js` | assigned-changes.md | the review names `git status` | none |
| Decision and docs | `tests/skills.test.js` T8 and two new assertions | current-decisions.md, hooks.md, documents.md | new decision sentence; injection line; generic memory examples; no "scoped revision hook" | the old pinned sentence |
| Independence lint | `tests/devflow-independence.test.js` | hooks/, bin/, skills/ | no match | none |
| Loaded hooks | host check in [plan](plan.md) | staged candidate; real sessions at the release candidate | four events; synthetic PreToolUse gives no output | tool refusal |

## Contracts changed
hooks.md, assigned-changes.md, documents.md, current-decisions.md.

## Preservation
Open-revision build HOLD and approval hashes (`tests/devflow-change-check.test.js`), Stop continuation, the pause-record
block, the SessionStart card and the revision cue keep their tests passing.
