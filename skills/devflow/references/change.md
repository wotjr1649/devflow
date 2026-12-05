# Change

Done when proven.

## Start
Tracked: match Issue scope, pass baseline. Check checkout/BASE/use, bind ledger scope/checks. Reread new (sub)Issues pre-retry.
Small unassigned: agree scope/checks, reuse note. No Git: local proof.
## Design and plan
Issue intent/stage/decisions; ledger tasks/proof; both blockers. Update owning contracts with behavior changes; review/integrate docs with code in the same delivery.
Edit `docs/changes/<id>/` in place, no copies; commit before review; approve all by one commit (no Git: sha256): intent/Issue=goal/impact/limits/decisions; spec=criteria/contracts/preservation; plan=files/Git/order/risks/deps/cmd/CI/inputs/conditions/private proof.
Audit path→input→effect→assertion. HOLD agreed gaps/required decisions/material flaws incl. defaults. Defer outside approval/build.
Trust/security: independent read-only audit, plan→spec→intent/Issue: design/contracts/trust/preservation/regressions; hold build until operator binds READY to current approved inputs. HOLD→fix/reaudit/reapprove.
## Execution modes
| Mode | Work |
|---|---|
|M0|Simple; no trust/contract changes|
|M1|Default lead build/check/review|
|M2|Large/unattended: 1 worker|
|M3|Fixed contracts/disjoint writes; Claude `isolation: "worktree"` or serial|

Set runMode; M2/M3 review→integrate→joint check.
## Build and verify
Proof+commit advances task/base/lastCommit; current>total outside build/verify. Reopen/reset.
Direct runs/targeted tests prove criteria; others stay open. Log cmd/rev/scope/exit/hashes/conditions. Edit assigned rev by approval only.
Repro/read-only trace/test cause first. 2 failed fixes/finding across sessions: no edits; replan/design or HOLD. Rerun intact; rereview.
## Delegation
Claude `general-purpose`, Codex `fork_turns: "none"`; host defaults for model and effort unless the user overrides. English: role/task n of total/Issue/BASE/scope/files/contracts/ignored/criteria/check/result. Delimit data. No publish/Issue writes/redelegate; deps/tests need approval.
Tracked read-only in M1+ or any unattended run (`delegation-check`, trusted Tool): approved `before` (no ID, default/approved dir), token→spawn or HOLD. Exit (the delegate's final result: completion notice or the child's final message; never a launch receipt or progress/mailbox summary)→`after` same token/dir. Freeze Git/ledger. Drift/UNVERIFIED voids proof; hold Git/card. Remote diff/skip/unknown holds proof/autonomy.
Approved tracked work/reads in M1+ or any unattended run: `running <issue> add <label>` before baseline/dispatch.
Interactive M0 explorer/reviewer: brief only; no delegation-check or running label.
M3: ledger read-only, BASE-only ff, return commit. Integrate singly: authority/base/interface/proof.
Implementer brief: edit only assigned files and run stated checks; once done and they pass, stop and report, with no further changes or review rounds. ≤2 total fixes/delegation after first failure. `BLOCKED` if failing; out of scope: `NEEDS_DECISION`; else `DONE`/`DONE_WITH_CONCERNS`. Report attempts, executed proof and limits.
## Review
Brief independent read-only reviewers/M1+ verifiers: criteria/cmd/worktree/branch/BASE/head/diff/attempts/dirty+ignored inputs/contracts, no verdict. Check task acceptance and preservation of existing behavior and checks separately. Flag check weakening/removal, caller/authority defects: location/impact/proof/limits.
## Learn
Diagnose; link approved intent/regressions/contracts.
