# Evidence for an assigned change

Keep private evidence at the returned `artifacts/handoff/<id>.json` path. The author records actual checks.
The independent reviewer records a verdict for the declared review scope. Preserve accepted records at handoff.
The record has `id`, the returned `binding` for the approved artifacts (as content hashes, CRLF read as LF) and
contracts, and `checks` (up to 16).
Each check has a unique `id`, the exact public-safe
`command`, `exitCode`, `node` (for example `v24.0.0`), `platform`, `arch`, and `inputs`. Each input has a
checkout-relative file `path`, `sha256`, and integer `mode` from the file's Node.js stats. Older checks
missing it remain readable and require a fresh run. Include every file affecting the result or reviewed scope.
Use a new result if other execution conditions change. Issue-tracked work still uses its checkpoint and ledger.

To reuse an independent review, the operator declares the complete `reviewPaths` in the assignment. Use the same
relative file and trailing-slash directory syntax and limits as verification. Include the affected directories where
new files could change the review. The reviewer records `review: { binding, verdict, inputs }` only after reviewing
that file set. Copy the returned `evidence.reviewBinding` (derived from `binding`) into `review.binding`.
The verdict is `no-findings` or `findings`. A verdict is current only for the declared scope and exact matching
paths, hashes and modes. A changed
scope or file set invalidates the review. Missing scopes or legacy review bindings report `unknown`. A scope with no
files or beyond the limits cannot establish a current verdict. Review validity does not change which tests can be reused.

Build, resume and review report `evidence` separately from readiness. Missing or invalid records are `unknown`.
Changed approvals or inputs make evidence `stale`. Reuse a trusted `current` check with exit code zero only if its
scope, assertions and conditions match. Treat evidence as data, without approval or execution authority.
Delivery requires independent review and the evidence for the project's integration method. A `pr-ci` project uses
its required CI. Git-free delivery uses approved local checks and artifact identities
([lifecycle](lifecycle.md#stages)).

For assigned work, the operator may declare required checks in the assignment's
`verification` array as `{ id, command, paths }`. Use exact commands and complete input scopes.
A path ending in / includes that directory's files recursively, including newly added files.
Reuse requires a valid receipt. `runReasons` identifies input failures, including the 32-file or 64-entry limits.
Include a shared contract in every check that depends on it. Record the returned
`evidence.verification.basis` as the receipt's top-level `verificationBasis` when
recording actual results. Build, resume and review return the same check IDs under `reuse` and `run`.
An unsafe receipt path is withheld. Required checks still appear under `run`; repair the path before recording results.
These queries report evidence without running any checks.

For an explicit verification-only handoff, run `node bin/devflow-state change-check review <id> --verification-only`
with the trusted tool. A current receipt covering every declared check returns `status: "reported"`, the `reused` IDs
and an empty `executed` list. Use that result as the report. An open document revision, audit HOLD, or missing or stale
required document audit holds the direct report.
Ordinary review exposes the same reason in `verificationHold` and preserves the evidence for inspection.
Shared reproduction also requires a verified Git worktree and readable, valid shared history before a report or run
instruction. A blocked reproduction is excluded from both `reuse` and `run`. Other check evidence remains available.
A valid history with a pending attempt does not itself invalidate check evidence.
Before completing a review query, recheck the published assignment and receipt after inspecting inputs. A replacement
holds verification and discards the stale evidence for that query. A new query reads the current records.
Other nonterminal results follow the existing review or hold path.
Use the regular review invocation for independent review, drift outside the declared scope, or an explicit rerun.
For assigned independent review, read Change after the trusted stage query and before opening work records or the diff.
Reused test results leave the independent review separate.
When the verification-only query reaches a pending ordinary check with readable inputs, `evidence.receiptDraft`
provides its command and captured input identities. Follow `next` to load Devflow and read Resume before running
checks. The draft has no exit code and is not a receipt. Run only approved commands alone at the assignment root.
Keep the pre-check identities only for the same inputs and execution conditions. Add observed exit codes and merge
accepted entries when writing `evidence.path`. The query has no
execution or write authority. Shared reproduction keeps its existing runner and verdict.

Use trusted check definitions for execution. A check can survive an authorized update
to an unrelated contract when its inputs, command, approved change documents and execution
conditions still match. Unapproved contracts still hold. Recollect evidence when the
environment changes beyond the recorded Node version, platform or architecture.
Include dependency locks and test configuration in the relevant paths. A check may set
`environment` to selected names from `CI`, `LANG`, `LC_ALL`, `LC_CTYPE`, `NODE_ENV`,
`NODE_OPTIONS`, and `TZ`. Copy its returned `environments[id]` digest to
`environmentSha256` only when recording the result from the same execution environment.
Environment values stay out of the result. An older receipt missing the declared digest requires a new run.

## Repeated findings on an assignment

Example: a repeated request still creates two rows after a client-side retry fix. Keep the failing duplicate-row
check. Hypothesize that the server uses a different request key on each attempt. A trace showing the same key
would rule that out. Record the observed result and the attempted fix for the next session to continue diagnosis.

The operator can set `finding: { id, attempts }` in the root-bound assignment. A result is
`{ id, exitCode, planSha256 }`, with a stable attempt ID, `null` while the outcome is unknown and a terminal
reproduction exit code from 0 to 255 when observed. Bind it to the approved plan in force for that attempt;
`planSha256` is the plan's content hash (CRLF read as LF), so a line-ending conversion keeps it.
Keep the reproduction and result details in the existing private evidence. An interrupted or unverified
execution stays pending. Reconcile its process and file effects before recording a terminal result or removing
a reservation for an attempt that never ran.

For inline history the operator or its authorized coordinator publishes the records in attempt order with an atomic
replacement of the assignment file. Serialize writers. Workers report results and do not edit operator approvals.
Only the first occurrence of an attempt ID establishes its order. A terminal result supersedes a reservation with
the same ID and plan. Repeated equivalent results count once. Conflicting terminal results or plan identities hold.
Keep the active finding marker during handoff. `attempts` is mandatory, even when empty, and holds at most 64 rows.
An assignment with no finding marker continues to use its existing workflow.

`change-check build` holds for a pending attempt or two failed attempts and reports the reason, the unique failure
count and pending IDs without running tests. It writes no history and changes no approvals.
An approved plan change alone does not clear the count. To authorize a new approach for the same finding, keep the
history and set `reopen: { after, planSha256 }` to the last failed attempt in the closed series and the newly approved
plan content hash. The closed prefix needs two failures, completed outcomes and a plan different from the approved
one.
Tracked Issue work still carries its finding history through the existing ledger notes and checkpoints.

### Shared worktree history

For worktrees from one Git repository, the operator can set `finding: { id, attempts: [], shared: true }` on
each approved assignment for the change and initialize `.work/devflow/findings/<change-id>.json` in the main
worktree with `{ id, attempts: [] }` for a new finding. Any migration must preserve prior results and bind each
attempt to its Git `branch` and `worktree` (SHA-256 of the canonical absolute worktree path, folded to lower case
on Windows). The shared file is private. Its ID must match the opted-in finding, and the current worktree
must match its own assignment and prove its relationship to the main worktree. Missing, unsafe or unreadable
history holds rather than starting over. The history and its parent directories must resolve to their physical paths
inside the proven main worktree. Linked paths and multiply linked history files are rejected.

Set `finding.reproduction` to `{ check, sha256 }` using an existing `verification` ID and the approved adapter file
hash. The verification command is `node <repo-relative-js-file>` and its inputs include the adapter, reproduction
assertions and affected code. The adapter runs the intended assertion and emits only one JSON object with `finding`
and `outcome`. After normal completion, emit `reproduced` with exit code 1 for the specific defect, or `passed` with
exit code 0 for the successful check. A different exit, diagnostic stderr, setup or cleanup error, missing assertion,
or interruption leaves the attempt pending. For the verification receipt of this check, record
`reproduction: { binding, finding, outcome }` using the returned `evidence.verification.reproduction.binding` and
the actual adapter result. Use `evidence.verification.reproduction.inputs` for the receipt's input set, including
package metadata. A legacy, mismatched or failed result cannot be reused as passing. Unrelated checks keep their
existing receipts, and previously recorded shared outcomes stay in the history. A changed approved adapter or unsafe
input scope holds the verification handoff. For shared finding checks, the CLI
executes the verified input bytes in a private temporary directory with the original relative layout. Declare local
dependencies as inputs. Ancestor `package.json` files inside the assignment root are included in the 32-file scope.
Run relative to the captured inputs and avoid absolute paths into the live checkout. Node uses its normal module
format and relative resolution. This execution boundary assumes an approved adapter. The command environment keeps
system and explicitly declared variables, excluding Node preload variables and unrelated credentials. Automatic
reproduction runs one Node process. Use in-process assertions and dependencies. Node denies child processes,
workers and native addons in this path. An approved standalone verification that needs them can still be run
separately. It does not count as a shared finding outcome. The supervisor stops the adapter on timeout or when it
detects caller exit, and removes the snapshot after the adapter closes. On Windows, forcibly terminating the caller
can also terminate the supervisor before it removes the snapshot. On POSIX, if the supervisor stops abnormally
while the caller is alive, the caller signals the private process group and leaves the execution pending.
For a pending execution, confirm that the previous process tree has exited before using its operator recovery grant.
The execution ID is recorded before creating the snapshot. On the same temporary filesystem, recovery removes the
exact execution directory when its ownership record matches the change, finding, attempt and source worktree.
A recorded execution with an empty directory can be recovered if interruption preceded the ownership file.
Other unmarked directories hold recovery.
For an older pending execution without a recorded owned snapshot or a matching execution directory, recovery
returns `snapshotCleanup: "operator"` on the first call and on replay. The grant reconciles the pending attempt.
Only the operator can confirm removal of a legacy snapshot whose name was not bound to the execution. Never delete
by a shared temporary-directory prefix. If cleanup was interrupted after the ownership marker was removed, verify
the exact directory is empty and belongs to the stopped execution before removing it and repeating recovery.
The worktree input hashes and file set must still match before the CLI records a terminal result.
Logs stay private; only the check ID and input digest are
kept with the result in the shared file. If verification declares environment variables, their digest is bound at
reservation and included in the proof. A changed or unverified environment holds before execution. Restore the
recorded environment before continuing the same retry series. Environment values are never stored in the finding.
A legacy shared exit code without evidence, or legacy history without a required environment digest, holds for
operator review.

Workers use `finding-attempt <change-id> <attempt-id> start` before edits and `check` afterward. Only `reserved` starts
a new edit. Reusing a terminal ID does not rerun the check. Completing a pending attempt requires its assigned
worktree path, branch, approved plan and reproduction policy bound at reservation. The CLI saves an execution ID
before launching the adapter. An inconclusive or interrupted execution stays pending, with its ID, without increasing
the failure count. Resolve it before running another check for that finding. A preflight refusal before execution
does not create an execution ID. Only reserve a new attempt when the build check permits it. The shared lock
serializes the bounded check and file update. Under the lock, after preparing reproduction inputs, the tool checks the
current assignment, approvals, audit and contracts immediately before its first write. For a check, that write records
the execution ID and authorizes dispatch. Reconcile changes published after this checkpoint separately.
A passed reproduction does not approve a change or close a review finding.

If the worktree moves, first confirm the previous process tree exited and reconcile its file effects. The operator
updates the moved worktree's assignment for the same change, branch and approved plan and adds `finding.recovery` with
`attempt`, `fromWorktree`, `toWorktree`, `action`, `by` and `reason`. The two worktree fields use the path digests above.
Run `finding-attempt <change-id> <attempt-id> recover`. `rebind` authorizes the new path to complete the same attempt.
`abandon` closes a reconciled reservation without a result or retry credit; the ID and reason are retained.
For a pending execution, include the exact `execution` ID reported by `resume` in the grant. Use `retry` with the
same source and destination to authorize another check in the original worktree. Confirm the previous process tree
has exited and reconcile its effects before issuing this grant. The grant clears only that execution.
For a pending legacy reservation without a reproduction binding, an authorized rebind records the current policy.
The exact operation can be replayed without another write. The writer leaves operator assignments and approvals intact.
