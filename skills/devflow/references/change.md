# Change

Done when proven.

## Start
Tracked work: match Issue scope, pass baseline, check the checkout's active use, and record scope and checks in the ledger. Reread new Issues and sub-Issues before a retry.
Small unassigned work: agree scope and checks, reuse one note. Without Git, keep proof locally.
## Design and plan
The Issue holds intent, stage and decisions; the ledger holds tasks and proof; blockers go in both. Update owning contracts with behavior changes; review/integrate docs with code in the same delivery.
Edit `docs/changes/<id>/` in place, no copies; one shippable outcome per ID; at delivery move settled contracts to `docs/specs/`; commit before review; approve all by one commit (or sha256; no Git: sha256): intent/Issue=goal/impact/limits/decisions; spec=criteria/contracts/preservation; plan=files/Git/order/risks/deps/cmd/CI/inputs/conditions/private proof.
Audit each path from input to effect to assertion. HOLD agreed gaps, required decisions or material flaws, defaults included. Defer work outside approval/build.
Trust/security: an independent read-only audit reads plan, spec, then intent/Issue for design/contracts/trust/preservation/regressions; build waits until the operator binds READY to current approved inputs. HOLD: fix, reaudit, reapprove.
## Execution modes
M0: Simple; no trust/contract changes.
M1: Default lead build/check/review.
M2: Large/unattended: 1 worker.
M3: Fixed contracts/disjoint writes; Claude `isolation: "worktree"` or serial.
Set runMode; M2/M3 review→integrate→joint check.
## Build and verify
After proof and commit, update ledger `task`, `base` and `lastCommit`. Outside build and verify, `task` current exceeds total; returning to build reopens the last task and resets `counts`.
Direct runs/targeted tests prove criteria; others stay open. Log cmd/rev/scope/exit/hashes/conditions. Edit assigned rev by approval only.
Repro/read-only trace/test cause first. 2 failed fixes/finding across sessions: no edits; replan/design or HOLD. Rerun intact; rereview.
## Review
Brief independent read-only reviewers/M1+ verifiers: criteria/cmd/worktree/branch/BASE/head/diff/attempts/dirty+ignored inputs/contracts, no verdict. Check task acceptance and preservation of existing behavior and checks separately. Flag check weakening/removal, caller/authority defects: location/impact/proof/limits.
## Learn
Diagnose incidents; link approved intent and regression checks; record lessons in tests or owning contracts.
