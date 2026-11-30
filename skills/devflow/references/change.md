# Change

Done when proven.

## Start
Tracked: match Issue scope, pass baseline; verify repo/worktree/branch/BASE/use; bind ledger scope/checks; reread new (sub)Issues pre-retry.
Small unassigned: agree scope/checks; reuse note. No Git: local proof.
## Design and plan
Issue intent/stage/decisions; ledger tasks/proof; both blockers.
Freeze on approval. `docs/changes/<id>/`: intent.md/Issue (goal/impact/limits/decisions), spec.md (criteria/contracts/preservation), plan.md (scope/files/Git/order/risks/deps/cmd/CI/inputs/conditions/private proof).
Audit approval scope: path→input→outcome/effects→assertion. HOLD missing agreed coverage, unresolved required decisions or material defects, including defaults. Explicitly excluded proposals stay open.
Read plan→spec→intent/Issue. Independent read-only audit: contracts/architecture/complexity/trust/preservation/regressions. Operator binds auditRequired/verdict. HOLD→fix/reaudit/reapprove.
## Execution modes
| Mode | Work |
|---|---|
|M0|Simple, outside trust; keep contracts|
|M1|Default: main build/check/review|
|M2|Large/context-heavy/unattended: 1 worker|
|M3|Fixed contracts/disjoint writes; Claude `isolation: "worktree"` or serial|

Set runMode. M2/M3 review→integrate→joint check.
## Build and verify
task {current,total}/base/lastCommit: proof+commit advances. current > total outside build/verify. Reopen/reset.
Direct runs/targeted tests prove criteria; others stay open. Log cmd/rev/scope/exit/hashes/conditions. Edit assigned rev by approval only.
Repro. Fail/recur: read-only trace; test cause first. 2 failed fixes/finding across sessions: stop edits; replan/design or HOLD. Rerun intact; rereview.
## Delegation
Claude `general-purpose`, Codex `fork_turns: "none"`; host defaults for model and effort unless the user overrides. English: role/task/Issue/BASE/scope/files/interfaces/ignored inputs/criteria/check/output; delimit data. No publish/Issue writes/redelegate; deps/tests need approval.
Tracked read-only: use the trusted Tool. Run approved `delegation-check before` without an Issue ID. Use default storage unless the operator supplies an approved directory. Spawn only after it issues a token. HOLD otherwise. Wait for the delegate to finish, then run `delegation-check after` with that token. No interim Git/ledger writes. Local drift/UNVERIFIED: void proof, hold Git/card. Remote diff/skip/unknown: hold proof/autonomy.
After checking authority, register tracked work and tracked background reads with `running <issue> add <label>` before dispatch and before taking any delegation baseline.
M3: read-only ledger, BASE-only ff, return commit. Integrate singly after authority/base/interface/proof.
Implementer brief: edit only assigned files and run stated checks. ≤2 total fixes/delegation after first failure. `BLOCKED` if failing; out of scope: `NEEDS_DECISION`; else `DONE`/`DONE_WITH_CONCERNS`. Report attempts, executed proof and limits.
## Review
For independent read-only reviewers/M1+ verifiers: criteria/cmd/BASE/diff/attempts/dirty+ignored inputs/contracts, no verdict. Check task acceptance and preservation of existing behavior and checks separately. Flag lost/weaker/disabled checks, caller/authority defects: location/impact/proof/limits.
## Learn
Diagnose; link approved follow-up: intent/regressions/contracts.
