# Design

Done when approved, or the gap is held.
## Design and plan
Issue: intent/stage/decisions; ledger: tasks/proof; blockers in both. Update owning contracts with behavior changes; review/integrate docs with code in the same delivery.
Edit `docs/changes/<id>/` in place, no copies; one shippable outcome per ID; at delivery move settled contracts to `docs/specs/`; commit before review; approve all by one commit (or sha256; no Git: sha256): intent/Issue=goal/impact/limits/decisions; spec=criteria/contracts/preservation; plan=files/Git/order/risks/deps/cmd/CI/inputs/conditions/private proof.
Audit each path from input to effect to assertion. HOLD agreed gaps, required decisions or material flaws, defaults included. Defer work outside approval/build.
Trust/security: independent read-only audit of plan, spec, then intent/Issue for design/contracts/trust/preservation/regressions; build waits until the operator binds READY to current approved inputs. HOLD: fix, reaudit, reapprove.
Material design choices: compare viable alternatives with trade-offs and a recommendation.
Before approval, reconcile intent/spec/plan with owning contracts; tell proposed contract changes from unresolved contradictions.
