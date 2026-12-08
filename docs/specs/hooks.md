# Common hook contract

Shared events, input and release. See [issues](issues.md) for Issue I/O and [ledger](ledger.md) for continuation and release.

## Common contract of both hosts

Claude Code and Codex share one definition in `hooks/hooks.json` and one entry point and policy in
`hooks/devflow-hook.js`.
Keep event registrations and policy shared. Normalize equivalent inputs through common checks. The session identity
exception and supported tool boundaries are documented below. Per-host packaging metadata is separate.

- When changing session attribution, confirm on both real hosts that the hook input and the CLI point to the same
  session, and that nested runs and concurrent writers do not write to another session or release its records. Do not
  infer the session from the most recent writer, a PID difference or the last card.
- On receiving an event, handle only that input's session. Do not hide differences in when hosts fire events behind
  host-specific virtual events. Both hosts finish an [explicit release](ledger.md#concurrent-sessions) before a handoff or clear,
  and SessionEnd cleanup is a secondary path.
- Tie evidence to the candidate SHA, actual loading, host version, scenario and scope of observation. Source tests,
  comparison against installed files, the card output, continue counts, attribution and release of real tool calls, and
  workflow and delivery are judged separately. Sharing a single file or an installation list is not evidence of runtime
  effect.
  Record a hook that did not fire or errored as a failure, and keep it distinct from unsupported, not run and loading
  mismatch.

SessionStart's `shareSessionId()` supplies a Claude session ID to later commands when it receives a safe ID in a
configured repository, `CLAUDE_ENV_FILE` exists and `CODEX_THREAD_ID` is absent. The CLI uses it for writer
records, release and delegation attribution ([ledger](ledger.md#concurrent-sessions)). The public v0.5.0
Windows installation verified normal SessionStart and SessionEnd on both hosts.
When an inherited `CODEX_THREAD_ID` remains, the CLI prefers it, so the inner session's hook input and attribution may
diverge.
This is a conditional risk in the code; whether inheritance and misattribution actually happen is verified separately in
the target host's nested scenario.

## Registered events

| Event | Action |
|---|---|
| SessionStart (`startup`, `resume`, `clear`, `compact`) | For configured work, injects a resume card and shares the session id. The recorded stage is data. A card failure shows a reason and grants no Tool. For local assignments, `startup` routes documents, implementation, status and independent review to the skill. Other sources remind the session to recheck its stage, load the devflow skill if needed and reread the stage skill's SKILL.md, on the local card and on the Issue card for a stage other than `done`. Without `.devflow.json`, `startup` adds a one-line [hint](profile.md#sessionstart-hint) to `init` where `.work/devflow/` exists |
| UserPromptSubmit | Records an explicit pause by the owning unattended session. During an operator-assigned single-document revision, a revision request gets that document, its stage check and the assignment root. Supplies no other guidance |
| PreToolUse | For an operator-assigned single-document revision, limits writes to that document and blocks delegation. Without one it returns before any subprocess. The host controls permissions |
| Stop | For the session's own unattended Issue, asks to continue at most twice per open task with nothing waiting. A recorded pause ends that continuation |
| SessionEnd | Releases only the input session from the session records of every Issue. It does not wait for the lock and preserves other sessions' records |

The hooks do not choose skills, stages or references from prompt text, in configured or unconfigured projects; the
devflow skill owns that choice and the order of review and readiness. No hook keeps review state or handles PostToolUse.

Stop does not read `stop_hook_active`: the ledger's per-task continue count bounds the continuation whatever the host sends, so a host that sets or omits the flag cannot extend it; reopening a task clears the count ([ledger](ledger.md#ledger-keys)).

PreToolUse matches `Edit`, `Write`, `MultiEdit`, `NotebookEdit`, `apply_patch`, `Bash`, `PowerShell`, `Agent`,
`Task` and `mcp__` tools. Read-only tools such as Read, Glob and Grep do not start the hook. The tool hook supplies no
permission grants. During a revision, Claude's shell may run only the exact standalone stage command with the packaged
CLI from the root or a subdirectory. At the root, the hook also recognizes the existing project-relative invocations.
The operator supplies the trusted command and host permissions govern execution.
On Windows, Bash may wrap the exact installed PowerShell command in
`pwsh -NoProfile -Command "..."`. Only that literal wrapper is recognized: expansion characters, control
characters, extra flags, redirection and other shell commands are rejected.
The Issue public filter and the refusal of writes in autonomous mode through `devflow-state` are that CLI's behavior, not
enforcement by the hooks.

The revision cue grants no permissions. It is not given when a request limits analysis to supplied text or prohibits
tool or file access, or when it starts with a read-only pre-approval plan audit.
When the owning unattended session is explicitly asked to pause, or to wait for the owner's answer to a question-only
decision request, the prompt hook records the pause. Pause and Stop bind to the input checkout even when the host
inherits Git location overrides from another repository. Another session's autonomous ledger starts no Git for them, and
their ledger lock wait ends before the event's time budget. When local Git metadata names the checkout's branch, they
read only that branch's Issue ledger; otherwise they scan the Issue folders while the budget lasts. A scan the budget
cuts short is unknown: the pause is reported as not recorded, so the owner retries, and Stop lets the session stop.

Assignment lookup starts from the canonical local session directory. In Git, only the nearest worktree or repository
boundary can supply the assignment. In Git-free directories, the nearest valid root-bound record applies. Child-folder
markers cannot replace a Git worktree's assignment. The standalone check verifies Git at that root. Native relative
tool paths resolve from the session directory and must match the assigned file at the root. Before it reads `change.json`,
the lookup checks `.work` and then `.work/devflow` one component at a time with lstat, as the
[hint](profile.md#sessionstart-hint) does: each must be a plain local directory, and the first unsafe or absent
component ends the lookup with nothing below it accessed. An unsafe `.work` yields no assignment for that folder, and
the walk continues to outer folders.

Hooks write no repository content and never the profile. Their runtime writes (the `CLAUDE_ENV_FILE` append, ledger
continuation and pause updates, session records) are unchanged.

## Input and safe file reads

The hook reads bounded standard input within a short deadline; incomplete, failed, oversized or invalid input ends
without output. One time budget covers the input and later repository calls within the host's event limit, and
SessionEnd starts no subprocess. On Windows, a Git spawn that fails with `EPERM` before a process starts may retry once
with file-backed streams under the same deadline, arguments and output limit; this changes no sandbox or host
permissions. The code and its tests own the exact limits.

SessionEnd proves the main work tree through local metadata and back links without a git process
([repository](repository.md#issue-folder)). It reads metadata only from small local regular files that do not change while read, never through a shared path;
the code and its tests own the link-chain and size limits. A path that looks local but is not (a mapped drive or a
junction to a share) can delay it up to the host's time limit.

SessionEnd handles only real `.work` and Issue folders, and reads and releases session records with `devflow-state`'s
safe reader and lock. It does not release another repository's sessions through a forged worktree link. Whether
SessionEnd actually fires on real hosts, and the session id it is given, are verified separately.
