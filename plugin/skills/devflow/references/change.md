# Change

Done when proven.

## Start
Tracked work: match Issue scope, pass baseline, check checkout/BASE/active use, record scope/checks in the ledger. Reread new (sub)Issues before a retry.
Small unassigned work: agree scope/checks, reuse a note. No Git: keep proof locally.
## Design and plan
Issue: intent/stage/decisions; ledger: tasks/proof; blockers in both. Update owning contracts with behavior changes; review/integrate docs with code in the same delivery.
Edit `docs/changes/<id>/` in place, no copies; one shippable outcome per ID; at delivery move settled contracts to `docs/specs/`; commit before review; approve all by one commit (or sha256; no Git: sha256): intent/Issue=goal/impact/limits/decisions; spec=criteria/contracts/preservation; plan=files/Git/order/risks/deps/cmd/CI/inputs/conditions/private proof.
Audit each path from input to effect to assertion. HOLD agreed gaps, required decisions or material flaws, defaults included. Defer work outside approval/build.
Trust/security: independent read-only audit of plan, spec, then intent/Issue for design/contracts/trust/preservation/regressions; build waits until the operator binds READY to current approved inputs. HOLD: fix, reaudit, reapprove.
## Execution modes
M0: Simple; no trust/contract changes.
M1: Default lead build/check/review.
M2: Large/unattended: 1 worker.
M3: Fixed contracts/disjoint writes; Claude `isolation: "worktree"` or serial.
Set runMode; M2/M3 review→integrate→joint check.
## Build and verify
After proof+commit, update ledger `task`/`base`/`lastCommit`. Leaving build/verify moves `task` current past total. Failed verify keeps the task open; return from review/ship reopens the last task, clears `counts`.
Direct runs/targeted tests prove criteria; others stay open. Log cmd/rev/scope/exit/hashes/conditions. Edit assigned rev by approval only.
Repro/read-only trace/test cause first. 2 failed fixes/finding across sessions: no edits; replan/design or HOLD. Rerun intact; rereview.
## Review
Brief independent read-only reviewers/M1+ verifiers: criteria/cmd/worktree/branch/BASE/head/diff/attempts/dirty+ignored inputs/contracts, no verdict. Check task acceptance and preservation of existing behavior and checks separately. Flag check weakening/removal, caller/authority defects: location/impact/proof/limits.
## Learn
Diagnose; link approved intent, regression checks and contracts; record lessons where their kind belongs.
