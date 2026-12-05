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
| SessionStart (`startup`, `resume`, `clear`, `compact`) | For configured work, injects a resume card and shares the session id. The recorded stage is data. A card failure shows a reason and grants no Tool. For local assignments, `startup` routes documents, implementation, status and independent review to the skill. Other sources remind the session to recheck its stage and reference |
| UserPromptSubmit | Records an explicit pause by the owning unattended session. During an operator-assigned single-document revision, a revision request gets that document, its stage check and the assignment root. Supplies no other guidance |
| PreToolUse | For an operator-assigned single-document revision, limits writes to that document and blocks delegation. Without one it returns before any subprocess. The host controls permissions |
| Stop | For the session's own unattended Issue, asks to continue at most twice per open task with nothing waiting. A recorded pause ends that continuation |
| SessionEnd | Releases only the input session from the session records of every Issue. It does not wait for the lock and preserves other sessions' records |

The hooks do not choose skills, stages or references from prompt text, in configured or unconfigured projects; the
devflow skill owns that choice and the order of review and readiness. No hook keeps review state or handles PostToolUse.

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
their ledger lock wait ends before the event's time budget.

Assignment lookup starts from the canonical local session directory. In Git, only the nearest worktree or repository
boundary can supply the assignment. In Git-free directories, the nearest valid root-bound record applies. Child-folder
markers cannot replace a Git worktree's assignment. The standalone check verifies Git at that root. Native relative
tool paths resolve from the session directory and must match the assigned file at the root.

## Input and safe file reads

The hook reads at most 4 MiB of standard input on the event loop and allows one second for EOF. Incomplete,
failed, oversized or invalid input ends without output. The time budget starts before input and is shared with
subsequent repository calls within the host's event limit. SessionEnd does not subprocess.

On Windows, a Git spawn that fails with `EPERM` before starting a process may retry with regular-file standard
streams when the sandbox cannot create pipes. The retry retains the original deadline, arguments, environment
and working directory. Its exclusive temporary files stay outside the checkout in the local OS temporary
directory and are removed on completion or failure. Returned stdout and stderr share a 1 MiB limit; exceeding it
is a failure. Disk growth is bounded by process lifetime rather than that return limit. Other programs and errors,
or a Git process that already started, are not retried. This changes no sandbox or host permissions.

SessionEnd proves the main work tree through local metadata and back links without a git process
([repository](repository.md#issue-folder)). It reads metadata only from regular files of at most 4 KiB and does not read
links, special files or large files. It checks the file type, file identity and read size before and after opening to
limit replacement and growth as well. It does not open a file given as a shared path, and checks a folder link by the
text of that link. It follows link chains up to 8 links and treats a longer chain as a shared path. On Windows, a long
path prefix before a drive letter is treated as local. When a path that looks local, such as a drive mapped to a share
or a junction, does not respond, it may be delayed until the host's time limit.

SessionEnd handles only real `.work` and Issue folders, and reads and releases session records with `devflow-state`'s
safe reader and lock. It does not release another repository's sessions through a forged worktree link. Whether
SessionEnd actually fires on real hosts, and the session id it is given, are verified separately.
