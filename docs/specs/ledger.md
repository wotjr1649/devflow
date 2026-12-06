# Ledger contract

Sets the ledger's keys, unattended runs, and what happens when several sessions write to the same Issue. Where the ledger
lives is set by [repository](repository.md#issue-folder).

Contents: [Ledger keys](#ledger-keys) · [Unattended runs](#unattended-runs) · [task worktree](#task-worktree) ·
[Concurrent sessions](#concurrent-sessions)

## Ledger keys

Written with `devflow-state ledger-update` and the per-key commands, and read by the resume card and the Stop hook.
An existing ledger must be a bounded regular JSON object file. Arrays, scalar values, `null` and unreadable or unsafe
paths are refused without replacing their contents; only a genuinely absent ledger is treated as missing.
`ledger-update` checks the values of `stage`, `path`, `runMode`, `mode` and `task` against the definitions below and
refuses wrong ones. The ledger is read only when it is a regular file of at most 1MiB, and a write that would make it
larger is refused, leaving the ledger as it is. These keys cannot be cleared with `null` or an empty value. `stage` is
one of `plan`, `design`, `build`, `test`, `deploy`, `maintain` and `done`; an old name is refused naming its stage
([stage values](issues.md#stage-values)). A ledger that still holds an old or unknown stage stays readable, its other
keys still update, and a new `stage` repairs it. Execution-mode names are the devflow skill's, so only their shape is
checked: `runMode` starts with `M` and a digit.

| Key | Holds |
|---|---|
| `stage`, `path` | The lifecycle stage and path (spike, bounded, architectural). Stage records follow the exception after the ship step in [lifecycle](lifecycle.md#stages) and the [task loop](lifecycle.md#loops) |
| `mode` | `interactive` or `autonomous`. Start a new ledger with `ledger-update`, switch with `devflow-state mode <n> autonomous\|interactive < reason`, or record the owner's explicit pause with the prompt hook ([unattended runs](#unattended-runs)) |
| `modeChanged` | `{to, at, session}` of the last mode switch. The switch records the ISO time and the id hash of the owning session. Reattribution changes only `session`. The resume card shows it as `Mode: <to> since <at>` |
| `runMode` | Starts with `M` and the mode number of the skill's Execution modes (a description may follow) |
| `task` | `{current, total}`, integers of 1 or more. Build opens it at the first task; a task that passes its verification moves current on; a failed verification keeps it open; leaving Build moves current past total; a return to Build from Test or Deploy reopens `{current: total, total: total}` and clears `counts`, so the fix gets its own continues. The Stop hook continues only while current is at most total |
| `base`, `lastCommit` | The BASE before delegation, the last commit the ledger recorded |
| `counts` | The Stop hook's per-task continue count `{continue}` |
| `notes` | Reasons for fixes, promotions and path changes, check evidence, and content not posted during unattended runs, one line each (appended with `note`) |
| `decisions` | Open decisions only. Task decisions already made go in checkpoints; lasting choices and their reasons go in [current design decisions](../design/current-decisions.md) |
| `blocked` | Blockers or reasons for waiting on a person (including confirming a remote write). When it is not empty, there is no unattended continuation |
| `running` | Names of background delegations that are running. Added with `running <n> add <name>` and removed with `done` once the result is recovered and the exit confirmed. For failure, timeout or interruption, confirm the exit of child processes and partial effects too. If they cannot be confirmed, leave a record, continue only independent work and do not run it again. The duty to confirm the exit is not permission to terminate. Remaining entries block Stop's unattended continuation. `ledger-update` does not replace the running list |
| `followups` | Follow-up candidates to propose at the ship step |

`sessions.json` and `ledger.lock` in the same folder are used for [concurrent sessions](#concurrent-sessions).
At cleanup after an Issue closes, its main-tree folder moves to `.work/devflow/archive/` when no session record,
`ledger.lock`, running entry or post reservation (`.work/devflow/posts/i<n>-*.reserve`) holds it and no archived folder
has that name, so the session hooks stop scanning it
([SessionEnd](hooks.md)). The records are kept, not deleted; a reopened Issue moves its folder back.
Keys not in this table, including those older versions wrote, are ignored and left as they are; a `ledger-update`
that sends `pendingPosts` is refused. Post candidates an
old ledger still holds are posted only after the user reads and approves them.
When the working Issue's ledger cannot be read (an Issue folder that is a link or a file, a ledger that does not parse),
it may be in autonomous mode, so nothing is written to the Issue.

## Unattended runs

An unattended stretch exists only when the ledger's `mode` is `autonomous` (a user decision). When the user steps away or
orders an unattended run, or when a prompt launched non-interactively says so, the router switches it with
`devflow-state mode <n> autonomous < reason`.
When the owner explicitly pauses the work or requests a separate interview, the prompt hook switches the owning Issue
to interactive under its ledger lock. It preserves the task and evidence, appends a fixed pause note when the ledger stays under its size limit, and records the
current session in `modeChanged`. If it cannot record the pause, the hook asks the owner to retry; if even the pause
without its note would pass the 1 MiB limit, the ledger is left unchanged and the owner must trim its notes by hand first. On requested resume,
recheck approval and evidence. Unattended work needs fresh authorization and the `mode` command.
When the person otherwise returns, switch with `devflow-state mode <n> interactive < reason` and show any post candidates
in the notes. The command takes the reason on the first line of stdin and records the switch under the lock.
Posts and switches to autonomous share one lock, `.work/devflow/posts/post.lock` in the main tree's store. Under it a
guarded post (a write to the branch's Issue, a remark from an Issue branch, a create from an [independent
worktree](#task-worktree)) repeats its check, its Issue's mode or for an independent create the unattended checks below,
and publishes a reservation by one rename: `i<n>-<hex>.reserve` for Issue n or `create-<hex>.reserve`, naming its
process. It removes the reservation when gh returns. A switch to autonomous, by `mode` or by a new ledger's
`ledger-update`, and another session's claim of an unattended run write the ledger under the same lock and are refused
while a reservation for its Issue or a create reservation exists. The tests show both orders: a switch during a post is
refused, and a post after a switch, or whose recheck follows it, is refused before gh runs. Devflow never removes a
reservation it did not publish in that run: its process may have died while gh still runs. A run retries a transient
failure to remove its own reservation, and names one it still cannot remove in its output. Session records are not
ordered with posts: a write that registers a session on an unattended Issue while that session's own independent create
is posting counts as later than the create. The refusal names each file and PID; the user waits for the post or, if the
file stays, confirms no gh process that PID started is still running, reconciles the Issue's comments and new Issues
with what was being posted, and removes the file. A post killed while publishing leaves at most a temporary file, which
no switch reads as a reservation.
A switch to the same value is refused. But when `mode <n> autonomous` is run on a task another session already made
autonomous, it is not refused and only `modeChanged.session` changes to this session (reattribution, with the reason in
the notes). When a new session takes over an autonomous task, switch it to interactive if the user is present, and
reattribute first if it continues unattended. Approval settings such as bypass (Claude) or yolo (Codex) do not say
whether a person is present, so they are not used as the criterion. Only then does the Stop hook ask to continue, and it
adds to the continue count under the ledger lock.

- Condition: the run is this session's, there is an open task (`task` current at most total), and `blocked`, open
  `decisions` and `running` are empty ([ledger keys](#ledger-keys)). The hook does not read stage names, which are the
  skill's; the skill opens the task in Build and closes it on leaving Build. Its message names the task and repeats
  that nothing is pushed, integrated or written to the Issue, since only Issue writes are refused by the tool. Waiting to confirm a remote write is also recorded
  in `blocked`.
- The run is this session's when `modeChanged.session` names the Stop event's session, the one that switched or
  reattributed it. A session whose id is unknown, or a switch recorded without one, does not continue, and neither does
  a child started from the owner, though its environment carries the owner's id. Known limit: in a nested run the CLI
  records the outer host's id ([concurrent sessions](#concurrent-sessions)), so Claude started inside Codex gets no
  continuation; it works task by task until its own session records it.
- At most 2 times for the same task (the ledger's continue count). After that, stop and get a review.
- When a task ends, check, commit and update the ledger. An unattended run uses a fresh context per task through
  an implementer (M2), and the main session carries on through the ledger and commits.
- In an unattended stretch, nothing is posted to Issues and there is no push or integration. They are recorded in the
  ledger and done in the next interactive turn ([Issue I/O](issues.md#issue-io)). This is devflow's current
  unattended run policy.
  `devflow-state` refuses every Issue write in autonomous mode and directs the caller to leave the content to show the
  user in the ledger notes.
  It does not create pending posts or post automatically.

For execution, see [Unattended work in Resume](../../skills/devflow/references/resume.md#unattended-work) and
[Ship in Deploy](../../skills/devflow/references/deploy.md#ship). Stop continuation applies to unattended work.

## task worktree

A worktree's Issue is only the Issue of that worktree's branch. A linked worktree that is not on an Issue branch is
independent and does not write another Issue's ledger.

A ledger an older devflow left inside a linked worktree (`.work/devflow/i<n>` there, none in the main work tree) stops
that Issue's Issue and ledger writes, `release`, and the hook's pause and Stop records, and the card warns, until the
owner moves it: two copies would part, and Issue-write mode would come from the wrong one. The check stays because
nothing moves such a ledger automatically and it costs two file-existence checks per command.

- When a Claude isolation marker (a `.claude/worktrees/agent-*` folder or a `worktree-agent-*` branch) is present, the
  worktree is not bound to an Issue.
  `devflow-state` refuses ledger writes, Issue writes, create, remark and release, and the main session records them. The
  resume card shows only a notice that the main session handles the state and writes.
- A worktree without a marker is judged as being on its own Issue branch or as an independent worktree. The limit that
  isolation cannot be determined when both the folder and the branch markers are changed remains. Stop reads the ledger
  only on its own Issue branch.
- create: a linked worktree that is not on an Issue branch has no working Issue ledger, so create refuses there while
  any autonomous run may be active: the main work tree branch's Issue is autonomous; an autonomous ledger was switched
  on, taken over or written by this session within 30 minutes, or names no known switching session; the main work tree
  is in a detached HEAD (it may be mid-rebase) while a ledger is autonomous; or an Issue folder, ledger or
  `sessions.json` it must read is unreadable or ambiguous (links, non-folders, names that collide by case, short name
  or file id). A refusal names the Issue, or the entry when its name has only letters, digits, `_`, `.` and `-`, and leaves confirmation and recovery
  to the session that owns that run or to the user. create in a detached HEAD is refused anywhere. The code and its tests
  own the exact entry checks. The limit that create in the main work tree without a working Issue is treated as
  interactive remains ([Issue I/O](issues.md#issue-io)).
- `release <n>` removes an entry only when this session has one; otherwise it creates no folder, lock or file.

## Concurrent sessions

This is when two sessions on the same machine (Claude and Claude, or Codex) take over one Issue through a handoff or a
message.

- Ledger writes read, modify and replace through a temporary file under a short lock (`ledger.lock`). No network is used
  inside the lock. Locks carry a process ID and a random token; only a confirmed exited owner can be recovered. Age alone
  cannot retire a paused writer's lock. Unknown or legacy ownerless locks are preserved for operator reconciliation.
  A write that cannot take the lock within 2 seconds is refused; the refusal names the lock file and its recorded owner
  PID, to be removed by hand only after confirming that PID is not devflow; a lock with no readable owner is kept. The hooks wait at most what their time
  budget leaves.
  Concurrent writers must all use this owner-verified protocol. Older loaded plugins can still discard locks by age;
  finish and confirm the end of their writers before using an updated CLI on the same store. An ownerless legacy lock
  does not establish that its writer stopped. Preserve it until the operator reconciles that execution.
- `ledger-update` changes the top-level keys it is sent, and appended records use `note` (to prevent losing concurrent
  records).
  `ledger` and `ledger-update` accept at most one optional canonical positive safe decimal Issue number. Only omission uses the
  current branch's Issue; malformed or extra arguments are usage errors and do not read stdin or change any store.
  On an Issue branch both write only their own ledger; on a branch with another name (such as main) they write the
  ledger of the number, but `note` needs the ledger to exist. A detached HEAD (it may be in the middle of a rebase) and a
  linked worktree not on an Issue branch are refused.
- Writes (to the Issue and the ledger) leave the session in `sessions.json` (id hash and time). When another session
  wrote within 30 minutes and did not release, the resume card and the write output warn. This does not refuse, and reads
  are not counted. The warnings end with one line for the warned session: hold the Issue's state and ledger key writes
  (`ledger-update`, `mode`, `running`) until the owner or that session confirms a handoff, since each replaces what the
  other session may still write and a re-read only shows what it has written so far, while `note` appends under the
  lock and may go on; hold other writes their work may touch until a re-read rules that out;
  after a write, re-read the current state; keep independent work; and never release or end another session by
  guessing, because the record is a recent unreleased write, not proof that the other session is running or has ended.
- [Current session id passing](hooks.md#common-contract-of-both-hosts): the CLI uses the first non-empty value of
  `CODEX_THREAD_ID` → `DEVFLOW_SESSION_ID` → `CLAUDE_CODE_SESSION_ID`. Nested hosts follow the same order. A subagent has
  the parent's id; without an id, nothing is recorded or warned.
- At a handoff, after finishing checks, commits, state records and delegated work, run `release <n>` as the last ledger
  action, then report the next action. Writing again after the release registers the session again. Follow
  [host session recovery](../development.md#host-session-recovery) when switching threads. Never remove another
  session by guessing. When the host emits SessionEnd, the hook removes its session from every Issue.
  When the hook does not run (a Codex hook before it is trusted, an abnormal exit), the record
  is left to the 30-minute expiry. So a brief handed to another session (another host, a headless run) has that session
  run `release <n>` at the end, unless it runs nested (Claude started inside Codex; see the last item). If that is missed and the hook does not run either, warnings about the ended session
  continue for 30 minutes.
- SessionEnd confirms the main work tree through the local back link without an external `git`, so lookup delays or
  failures do not make it miss the release.
  It does not release another repository through an unconfirmed link. It removes only that id from the JSON object it
  read and preserves other values and locked ledgers.
  A lock, read or rewrite failure of an explicit release is reported as a release failure, not assumed to be a lock
  conflict.
- Issue writes are not locked. Sessions on other machines are unknown, and another host launched inside a host (Claude
  inside Codex) can inherit the outer session identity. Explicit release refuses conflicting Codex and Claude markers.
  A nested or uncertain caller leaves the registration in place. The owner releases at its own handoff or through its SessionEnd hook.
