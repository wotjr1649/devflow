---
name: devflow-deploy
description: "Ships tracked work: PR, merge or deployment readiness, integration and cleanup. Use when the user runs this command."
disable-model-invocation: true
---

When this stage runs and the devflow skill is not loaded in this session, invoke it before any other tool call, unless a delegation brief named this file; its safety rules govern this stage.

# Deploy

Done when proof or gap is logged and each removal is read back or its refusal reported.
## Readiness
Require review, intact assertions and declared passes. Bind CI proof to its repository, workflow, run, attempt, event and checkout. HOLD on gaps or on foreign, cancelled, skipped, stale or weakened proof. A same-context review holds readiness until an independent review exists.
## Ship
Verify versions and hashes; require independent review, M0 included. Claim proven criteria only. Publish only reviewed, secret-free summaries; omit raw prompts, logs and private paths.

`local-merge` and `push-on-request` use local proof. `pr-ci`: before marking ready or merging, refresh the hosted base, head, merge result, protected heads, rules, CI, approvals and threads. Run `merge-impact` for protected PRs. HOLD unless ready. Pin the head. Use the approved method only. A partial integration keeps the Issue open. Reopen failures.

Prefer conditional writes and log their readback. Before a retry, prove the earlier attempt exited and that it had no effect or the write is idempotent. A deployment needs its artifact, environment, health check and rollback. A deployment also names an observation window, the signals it watches and their normal values; a regression in that window goes to Maintain.
## Cleanup
1. For a readiness request, list candidates only.
2. Prove integration, ID, tip, owning session, use, locks, submodules, index, worktree, untracked and ignored files, and recovery.
3. Keep protected, primary, active or uncertain items and unique data or history.
4. Recheck each approved removal; use only a normal worktree removal, branch `-d` and a reviewed remote SHA.
5. Start a removal outside the target worktree (cd out in an earlier command), with no command started in it still running (wait for it; stopping it is not cleanup).
6. Force, `-D`, reset, clean, prune or rm only on user approval of the listed losses (not the cleanup request), because they destroy work that cannot be recovered; never on protected, primary or active items.
7. Closed Issue (main tree): move `.work/devflow/i<n>/` to `.work/devflow/archive/` (this deletes nothing, so it needs no approval) unless sessions.json, ledger.lock, running or `posts/i<n>-*` hold it or the target exists (report it); reopening moves it back.
8. On a refusal or lock: stop and report; take no later steps.
9. Read back.
