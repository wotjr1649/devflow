# Build

Done when proven.
## Execution modes
M0: simple work with no trust or contract change.
M1: the default; the lead builds, checks and reviews.
M2: large or unattended work; one worker.
M3: fixed contracts and disjoint writes; Claude `isolation: "worktree"`, or serial.
Set runMode. In M2 and M3, review, integrate, then check jointly.
## Build and verify
After proof and a commit, update ledger `task`/`base`/`lastCommit`. Leaving both build and verify moves `task` current past total. A failed verify keeps the task open; a return from review or ship reopens the last task and clears `counts`.
Direct runs or targeted tests prove criteria; other criteria stay open. Log the command, revision, scope, exit status, hashes and conditions. Edit an assigned revision only with approval.
Reproduce, trace read-only or test the cause first. After two failed fixes for one finding, counted across sessions, stop editing: return to Design to redesign or replan, or HOLD. Rerun checks intact and review again.
Read the whole approved plan before build; report material conflicts together. Approved artifact edits hold dependent work until reapproved; renew affected audits. New regression assertions must detect the original defect.
