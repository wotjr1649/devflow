# Build

Done when proven.
## Execution modes
M0: simple work with no trust or contract change.
M1: the default; the lead builds, checks and reviews.
M2: large or unattended work; one worker.
M3: fixed contracts and disjoint writes; Claude `isolation: "worktree"`, or serial.
Set runMode. In M2 and M3, review, integrate, then check jointly.
## Build and verify
After proof and a commit, update ledger `task`/`base`/`lastCommit`. Leaving Build moves `task` current past total. A failed verification keeps the task open; a return from Test or Deploy reopens the last task and clears `counts`.
Direct runs or targeted tests prove criteria; other criteria stay open. Log the command, revision, scope, exit status, hashes and conditions. Edit an assigned revision only with approval.
Reproduce, trace read-only or test the cause first. After two failed fixes for one finding, counted across sessions, stop editing: return to Design to redesign or replan, or HOLD. Rerun checks intact and review again.
Read the whole approved plan before build; report material conflicts together. Approved artifact edits hold dependent work until reapproved; renew affected audits. New regression assertions must detect the original defect.
## Going back
A self-made defect, failed check or review finding returns to Build. A wrong plan under a valid design is fixed in Design; a broken design assumption returns to Design, and the user decides when only they can. Changed intent or criteria return to Plan, and the user is asked.
