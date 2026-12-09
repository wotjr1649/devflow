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

Contents: [Repeated findings on an assignment](#repeated-findings-on-an-assignment)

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

For an explicit verification-only handoff, run `node bin/devflow-state change-check test <id> --verification-only`
with the trusted tool. A current receipt covering every declared check returns `status: "reported"`, the `reused` IDs
and an empty `executed` list. Use that result as the report. An open document revision, audit HOLD, or missing or stale
required document audit holds the direct report.
Ordinary review exposes the same reason in `verificationHold` and preserves the evidence for inspection.
A retired shared finding holds the direct report the same way ([retired shared history](#retired-shared-history)).
A pending finding attempt does not itself invalidate check evidence.
Before completing a review query, recheck the published assignment and receipt after inspecting inputs. A replacement
holds verification and discards the stale evidence for that query. A new query reads the current records.
Other nonterminal results follow the existing review or hold path.
Use the regular review invocation for independent review, drift outside the declared scope, or an explicit rerun.
For assigned independent review, read Test after the trusted stage query and before opening work records or the diff.
Reused test results leave the independent review separate.
When the verification-only query reaches a pending ordinary check with readable inputs, `evidence.receiptDraft`
provides its command and captured input identities. Follow `next` to load Devflow and read Resume before running
checks. The draft has no exit code and is not a receipt. Run only approved commands alone at the assignment root.
Keep the pre-check identities only for the same inputs and execution conditions. Add observed exit codes and merge
accepted entries when writing `evidence.path`. The query has no
execution or write authority.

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
Keep the reproduction and result details in the existing private evidence. An attempt is a fix reproduction that
reached its intended assertion. Record an environment failure separately, never as a row with a failing exit code;
an interrupted, unverified or unknown execution stays pending. Reconcile its process and file effects before recording a terminal result or removing
the pending row of an attempt that never ran. A passed reproduction does not approve a change or close a review finding.

For inline history the operator or its authorized coordinator publishes the records in attempt order with an atomic
replacement of the assignment file. Serialize writers. Workers report results and do not edit operator approvals.
Only the first occurrence of an attempt ID establishes its order. A terminal result supersedes a pending row with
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

One coordinator, the main session (operator or lead), writes attempts. Workers report results and never write the
assignment record. One worker at a time works a finding; parallel workers never share one. The coordinator owns the
complete ordered history of a finding (rows, pending state and `reopen`) and carries all of it into every later
assignment for that finding before work resumes. Earlier assignment copies stay inactive. Two assignments that each
hold one failure would each pass, while their combined history holds.

### Retired shared history

The tool no longer runs reproductions, reserves attempts across worktrees or reads a shared history file, and
`finding-attempt` is an unknown command. An absent or `false` `finding.shared` uses the inline history above. `true`
or any other value holds `build` and `review --verification-only` with the reason `shared finding history is retired;
migrate it into finding.attempts` and a link to the migration below. Ordinary review reports the same reason in
`verificationHold` and still shows the evidence, never a pass. Leftover `reproduction` and `recovery` fields are
ignored once `shared` is gone.

A receipt check with a `reproduction` property, whatever its value, is not evidence. Build, resume and review treat
it as missing, so the check needs fresh ordinary proof. Other entries in the same receipt and a current independent
review stay usable.

### Migrating shared finding history

The operator performs these steps; the tool performs none of them.

1. Freeze: stop work on every assignment that used the shared file, on every host and worktree, and confirm their
   processes have exited. Do not run an older devflow against these records again.
2. Reconcile: a pending shared row with an `execution` may have left a snapshot. Remove it only when it is the exact
   `devflow-reproduction-<execution>` directory in the canonical local temporary directory and its `owner.json`
   matches the change, finding, attempt, source worktree digest and execution. Keep any mismatched or unverifiable
   artifact for operator reconciliation and record it.
3. Copy the shared rows in order as `{ id, exitCode, planSha256 }` into `finding.attempts`. Keep pending rows pending
   (`exitCode: null`) unless the attempt never ran; then drop the row and note it in the ledger. Keep `reopen`. Drop
   rows whose last recovery was `abandon` and note them in the ledger.
4. Remove `shared`, `reproduction` and `recovery` from the assignment. Ordinary evidence binds only a check's declared
   `paths`, so add the inputs the old reproduction scope added implicitly, such as ancestor `package.json` files, to
   that check's `paths` before collecting fresh proof. Replace the record atomically and read it back. It must stay
   within 16,384 bytes; the tool refuses larger records.
5. Keep `.work/devflow/findings/*.json` as preserved history. Nothing reads them.
