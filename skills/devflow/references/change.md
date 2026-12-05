# Change

Done when proven.

## Start
Tracked: match Issue scope, pass baseline. Check checkout/BASE/use, bind ledger scope/checks. Reread new (sub)Issues pre-retry.
Small unassigned: agree scope/checks, reuse note. No Git: local proof.
## Design and plan
Issue intent/stage/decisions; ledger tasks/proof; both blockers. Update owning contracts with behavior changes; review/integrate docs with code in the same delivery.
Edit `docs/changes/<id>/` in place, no copies; one shippable outcome per ID; at delivery move settled contracts to `docs/specs/`; commit before review; approve all by one commit (or sha256; no Git: sha256): intent/Issue=goal/impact/limits/decisions; spec=criteria/contracts/preservation; plan=files/Git/order/risks/deps/cmd/CI/inputs/conditions/private proof.
Audit path→input→effect→assertion. HOLD agreed gaps/required decisions/material flaws incl. defaults. Defer outside approval/build.
Trust/security: independent read-only audit, plan→spec→intent/Issue: design/contracts/trust/preservation/regressions; hold build until operator binds READY to current approved inputs. HOLD→fix/reaudit/reapprove.
## Execution modes
M0: Simple; no trust/contract changes.
M1: Default lead build/check/review.
M2: Large/unattended: 1 worker.
M3: Fixed contracts/disjoint writes; Claude `isolation: "worktree"` or serial.
Set runMode; M2/M3 review→integrate→joint check.
## Build and verify
Proof+commit advances task/base/lastCommit; current>total outside build/verify. Reopen/reset.
Direct runs/targeted tests prove criteria; others stay open. Log cmd/rev/scope/exit/hashes/conditions. Edit assigned rev by approval only.
Repro/read-only trace/test cause first. 2 failed fixes/finding across sessions: no edits; replan/design or HOLD. Rerun intact; rereview.
## Review
Brief independent read-only reviewers/M1+ verifiers: criteria/cmd/worktree/branch/BASE/head/diff/attempts/dirty+ignored inputs/contracts, no verdict. Check task acceptance and preservation of existing behavior and checks separately. Flag check weakening/removal, caller/authority defects: location/impact/proof/limits.
## Learn
Diagnose; link approved intent/regressions/contracts.
