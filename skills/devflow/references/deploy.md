# Deploy

Done when proof/gap logged and each removal is read back or its refusal reported.
## Readiness
Review/intact assertions/declared passes. Bind CI repo/workflow/run/attempt/event/checkout. HOLD gaps/foreign/cancelled/skipped/stale/weakened proof.
## Ship
Verify version/hashes; independent review, M0 included. Proven criteria only. Publish reviewed secret-free summaries only; omit raw prompts/logs/private paths.

`local-merge`/`push-on-request`: local proof. `pr-ci`: before ready/merge, refresh hosted base/head/merge/protected heads/rules/CI/approvals/threads. Run `merge-impact` for protected PRs. HOLD unless ready. Pin head. Approved method only. Partial Issue open. Reopen failures.

Prefer conditional writes; log readback. Retry: prove exit + no effect/idempotency. Deploy: artifact/env/health/rollback.
## Cleanup
List-only readiness. Prove integration/id/tip/owner/use/locks/submodules/index/worktree/untracked/ignored/recovery. Keep protected/primary/active/uncertain + unique data/history. Recheck approved removal: normal worktree, branch `-d`, reviewed remote SHA only; start removal outside the target worktree (cd out in an earlier command), with no command started in it still running (wait for it; stopping it is not cleanup). Force/`-D`/reset/clean/prune/rm: only on user approval of listed losses (not the cleanup request); never protected/primary/active. Closed Issue (main tree): move `.work/devflow/i<n>/` to `.work/devflow/archive/` (deletes nothing, so no approval) unless sessions.json/ledger.lock/running hold it or the target exists (report); reopen moves it back. Refusal/lock: stop, report; no later steps. Read back.
