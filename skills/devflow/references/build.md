# Build

Done when approved edits are proven and committed.
## Execution modes
M0: Simple; no trust/contract changes.
M1: Default lead build/check/review.
M2: Large/unattended: 1 worker.
M3: Fixed contracts/disjoint writes; Claude `isolation: "worktree"` or serial.
Set runMode; M2/M3 review→integrate→joint check.
## Build and verify
After proof+commit, update ledger `task`/`base`/`lastCommit`. Leaving build/verify moves `task` current past total. Failed verify keeps the task open; return from review/ship reopens the last task, clears `counts`.
Repro/read-only trace/test cause first. 2 failed fixes/finding across sessions: no edits; replan/design or HOLD. Rerun intact; rereview.
