# Design

Done when approved, or the gap is held.
## Design and plan
Issue: intent/stage/decisions; ledger: tasks/proof; blockers in both. Update owning contracts with behavior changes; review/integrate docs with code in the same delivery.
Tracked plan/spec go in `docs/changes/<id>/` (Issue: `i<n>-<branch slug>`, Issue owns intent; else `intent.md`; assigned Issue: `intent.md` is the approval snapshot, reconcile+reapprove after Issue intent edits). Committed docs: publishable text only, reviewed before first commit; private material in artifacts/ledger. Edit in place, no copies; one shippable outcome per ID; at delivery move settled contracts to `docs/specs/`; commit before review; approve all by one commit (or sha256; no Git: sha256): intent/Issue=goal/impact/limits/decisions; spec=criteria/contracts/preservation; plan=files/Git/order/risks/deps/cmd/CI/inputs (no Git: REVIEW.md sha256 if present)/conditions/expected assertions/evidence links, no results.
Audit each path from input to effect to assertion. HOLD agreed gaps, required decisions or material flaws, defaults included. Defer work outside approval/build.
Trust/security: independent read-only audit of plan, spec, then intent/Issue for design/contracts/trust/preservation/regressions; build waits until the user binds the READY verdict to the current approved inputs. On a HOLD verdict: fix, reaudit, reapprove.
Material design choices: compare viable alternatives with trade-offs and a recommendation.
Before approval, reconcile intent/spec/plan with owning contracts; tell proposed contract changes from unresolved contradictions.
Templates: ../assets/.
