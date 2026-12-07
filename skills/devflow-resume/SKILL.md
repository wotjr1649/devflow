---
name: devflow-resume
description: "Resumes tracked work: status, handoff and unresolved effects or approvals. Use when the user runs this command."
disable-model-invocation: true
---

When this stage runs and the devflow skill is not loaded in this session, invoke it before any other tool call, unless a delegation brief named this file; its safety rules govern this stage.

# Resume

Done when target, authority, proof and next step agree.

Report holds and denials. HOLD on a conflict, stale proof or input gaps. Retry on a new capability.
## Tracked progress
Mark unknown values as unknown. While another session's recent write is unreleased, hold state and ledger key writes until a handoff is confirmed. Append with `note`, then reread. Record task moves in the ledger only; they never go to the Issue. After the Issue closes, record Deploy's cleanup in the ledger only.
## Recovery
A timeout proves neither that the process exited nor that you may kill it. Before a retry, prove the process tree exited and reconcile writes, commits, checks and worktrees. Keep reservations and uncertain or rejected effects, and work elsewhere. Apply owned results once, at the current base and plan, and void stale proof. Then run `running <issue> done <label>`.
## Handoff
Close checks, commits, records and workers; pass the target, proof, attempts, effects and next step. The owning session runs `release <issue>` last.
