---
name: devflow-build
description: "Builds approved changes: execution modes, proof, debugging, going back and unattended runs. Use when the user runs this command."
disable-model-invocation: true
---

When this stage runs and the devflow skill is not loaded in this session, invoke it before any other tool call, unless a delegation brief named this file; its safety rules govern this stage.

# Build

Done when proven.
## Execution modes
Set runMode (M0-M3); M3 uses Claude `isolation: "worktree"` or runs serially. M3 workers keep the ledger read-only, fast-forward only from BASE and return a commit. In M2 and M3, review and integrate results one at a time (authority, base, interface, proof), then check jointly.
## Build and verify
After proof, commit in authorized Git work. Then, in Issue-tracked work, update ledger `task`, `base` and `lastCommit`; otherwise keep the proof in the task's local evidence (hashes without Git). Leaving Build moves `task` current past total. A failed verification keeps the task open; a return from Test or Deploy reopens the last task and clears `counts`.
Direct runs or targeted tests prove criteria; other criteria stay open. Log the command, revision, scope, exit status, hashes and conditions. Edit an assigned revision only with approval.
Reproduce, trace read-only or test the cause first. After two failed fixes for one finding, counted across sessions, stop editing: return to Design to redesign or replan, or HOLD. Rerun checks intact and review again.
Read the whole approved plan before build; report material conflicts together. New regression assertions must detect the original defect. For a defect, run the reproduction test and record its failure before the fix, then make it pass without editing the test, unless recorded evidence shows the test itself is wrong; the review then checks that evidence.
## Going back
A self-made defect, failed check or review finding returns to Build. A wrong plan under a valid design is fixed in Design; a broken design assumption returns to Design, and the user decides when only they can. Changed intent or criteria return to Plan, and the user is asked.
## Unattended work
Needs explicit intent, this session owning the run and an open task; HOLD on blockers, open decisions or running workers. Switch with `mode <issue> autonomous|interactive < reason` (reason on stdin). A user pause switches to interactive. Recheck proof.
