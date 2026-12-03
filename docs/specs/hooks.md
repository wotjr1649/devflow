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
| UserPromptSubmit | Records an explicit pause by the owning unattended session, or routes the current request to revision, verification, review, interview, incident, handoff, delivery or delegation guidance in the requested order |
| PreToolUse | Keeps recognized compound requests within the current review stage. For an operator-assigned single-document revision, limits writes to that document and blocks delegation. The host controls permissions |
| PostToolUse | Recognizes successful standalone status and review checks for an active compound review |
| Stop | Checks input drift at the end of a review paired with readiness. For the session's own unattended Issue, asks to continue at most twice per open task with nothing waiting. A recorded pause ends that continuation |
| SessionEnd | Releases only the input session from the session records of every Issue. It does not wait for the lock and preserves other sessions' records |

The tool hooks act only for assigned revisions, explicit status checks or recognized compound reviews. They supply no permission grants. Claude
uses the exact standalone stage command with the packaged CLI from the root or a subdirectory. At the root,
the hook also recognizes the existing project-relative invocations. The operator supplies the trusted command
and host permissions govern execution.
On Windows, Bash may wrap the exact installed PowerShell command in
`pwsh -NoProfile -Command "..."`. Only that literal wrapper is recognized: expansion characters, control
characters, extra flags, redirection and other shell commands are rejected. Status and review keep the original
tool-call ID and command in their evidence binding, so a wrapped call cannot complete a different invocation.
The Issue public filter and the refusal of writes in autonomous mode through `devflow-state` are that CLI's behavior, not
enforcement by the hooks.

The unassigned local handoff cues need a matching request and a complete `intent.md`, `spec.md` and `plan.md`
set under the current project root's `docs/changes/`. The route checks file types without reading their contents.
The cue supplies no assignment, target selection, approval or
permission grant. Configured and operator-assigned work keep their existing paths. A present or unreadable
assignment marker anywhere in the applicable worktree or Git-free ancestry disables the local fallback.
Within Git the fallback resolves the nearest verified checkout root, including from a subdirectory. The cue directs approved local implementation and
explicit evidence reuse handoffs to Resume. Use trusted existing proof before running eligible checks. The cue
preserves approved documents and separates planned commands from other shell work.
The read-only audit checks agreed outcomes per runtime path and material defects in the approval scope, including proposed
defaults. For an assigned pre-approval audit, run the standalone plan check once. Report a stage hold; otherwise read
Change and use the returned paths directly with file tools. Reuse unchanged reads. Wait if the user deferred the audit. A read-only audit stays an
audit during a document revision. It reports the verdict and binding and cannot approve, run tests, or edit.
When a request limits analysis to supplied text or prohibits the required tool or file access, the hook leaves that
analysis to the host and supplies no command or file cue.
Use the exact project- or user-authorized invocation first. The installed path in the cue is a fallback and requires
authorization.
For an agreed mandatory audit, the local cue holds build for an operator assignment with a current bound READY.
Assigned verification with declared checks uses the trusted stage check before any new execution. The cue grants no host permissions. It keeps planned commands separate from ancillary queries and stops after reporting the result.
An explicit incident diagnosis can route to Change before a change folder exists. This cue offers triage guidance
and leaves monitoring and authorization to the project. [Operational follow-up](lifecycle.md#operational-follow-up)
An independent review finishes before a requested follow-up interview. Wait for the user's current answer and separate
implementation authority on unresolved decisions. A later dependent step waits for the preceding gate.
When an assigned request explicitly puts status before independent review, the cue starts with the standalone
`resume` stage and Resume. Report general status from that result. A deferred status holds its dependent steps.
Conditional readiness waits for the audit or review outcome before opening Delivery or looking up its evidence,
including in parallel calls. Keep distinct readiness targets independent.
For an assigned compound request the hooks recognize, a turn record in `.work/devflow/` tracks the completed status
and review checks. The pre-tool hook defers change records until the review check succeeds. If readiness depends on a
fresh review, it also defers named readiness evidence, overlapping searches, broad Git diffs and Delivery. Use
literal individual file paths for Git diffs during this review. If a prerequisite stage check also reads the
supplied readiness evidence, submit a review-only request first. The review check only prepares the review.
End the request after the review report. Check readiness on a separate request using current review and verification
evidence. The Stop hook compares approved documents and contracts, assigned verification inputs, and the active Git
branch, commit, and local tracked or untracked changes where applicable. Git-free input binding needs the assignment's complete
`reviewPaths`. The hook captures the scope before the standalone review check and accepts only that invocation's successful
result. Missing or changed inputs produce a hold. A stage result from a helper differing from the installed CLI asks
the operator to approve the current helper. Turn updates compare the prior generation under a short local lock.
Late results and cleanup cannot replace a newer generation. When the host supplies a tool-call ID, a result must
match the invocation recorded by the pre-tool hook. A result with neither ID cannot advance the stage.
The readiness guard remains in place until the next prompt or session end. A Stop without a host turn ID
leaves the guard until that same boundary. After a force-close, the next prompt can replace the interrupted
record. A review lock whose owner cannot be verified blocks the guarded request. Use a fresh session if retrying
cannot recover that lock.
Explicit status-only requests keep work records closed. The guard applies to matching tools and recognized paths. Host permissions control
access through other tools, programs, attachments, and data already in context.
An approval condition on a readiness request holds that request and its reference. A separate review authorized now
keeps its review gate. Readiness explicitly sequenced after a deferred review waits for the review. A readiness-only
request uses existing review and verification evidence and holds on gaps without restarting either stage. Open
Delivery relative to the loaded skill and open named evidence directly. Stop when it answers the requested verdict.
An explicit question-only request about a decision the user owns cues the interview skill. The cue does not echo the
prompt, supply any answer or authorize further work. A leading milestone that sets when the choice must be made stays
outside the question. Preserve timing that expressly restricts the event or policy being decided.
When the owning unattended session is explicitly asked to wait for the interview answer, record its pause before the cue.
Pause and Stop bind to the input checkout even when the host inherits Git location overrides from another repository.

Assignment lookup starts from the canonical local session directory. In Git, only the nearest worktree or repository
boundary can supply the assignment. In Git-free directories, the nearest valid root-bound record applies. Child-folder
markers cannot replace a Git worktree's assignment. The standalone check verifies Git at that root. Native relative
tool paths resolve from the session directory and must match the assigned file at the root.

## Input and safe file reads

The hook reads at most 4 MiB of standard input on the event loop and allows one second for EOF. Incomplete,
failed, oversized or invalid input ends without output. The time budget starts before input and is shared with
subsequent repository and review calls within the host's event limit. SessionEnd does not subprocess.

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
