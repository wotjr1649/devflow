# Change

Done when proven.

## Start
Tracked: match Issue scope, pass baseline; verify repo/worktree/branch/BASE/use; bind ledger scope/checks; reread new (sub)Issues pre-retry.
Small unassigned: agree scope/checks; reuse note. No Git: local proof.
## Design/plan
Issue intent/stage/decisions; ledger tasks/proof; both blockers.
Freeze on approval. `docs/changes/<id>/`: intent.md/Issue (goal/impact/limits/decisions), spec.md (criteria/contracts/preservation), plan.md (scope/files/Git/order/risks/deps/cmd/CI/inputs/conditions/private proof).
Pre-approval: criteria/dispatch→assertions; HOLD material gaps.
Read plan→spec→intent/Issue. Independent read-only audit: contracts/architecture/complexity/trust/preservation/regressions. Operator binds auditRequired/verdict. HOLD→fix/reaudit/reapprove.
## Modes
| Mode | Work |
|---|---|
|M0|Simple, outside trust; keep contracts|
|M1|Default: main build/check/review|
|M2|Large/context-heavy/unattended: 1 worker|
|M3|Fixed contracts/disjoint writes; Claude `isolation: "worktree"` or serial|

Set runMode. M2/M3 review→integrate→joint check.
## Build/verify
task {current,total}/base/lastCommit: proof+commit advances. current > total outside build/verify. Reopen/reset.
Accept/reject dispatch. Direct runs/targeted tests prove criteria; others stay open. Proof: cmd/exit/hashes/conditions. Approved docs: authorized revision only.
Repro. Failed fix/recur: trace read-only; test cause first. 2 failed fixes/finding across sessions: stop edits; replan/design or HOLD. Rerun intact repro; rereview.
## Delegation
Claude `general-purpose`, Codex `fork_turns: "none"`; host defaults for model and effort unless the user overrides. English: role/task/Issue/BASE/scope/files/interfaces/ignored inputs/criteria/check/output; delimit data. Bar publish/Issue writes/redelegation; approve deps/tests.
`running <issue> add <label>` first. Tracked reads: `delegation-check before`/`after`; same retry token, no interim Git/ledger writes. HOLD failed/unknown precheck. Local drift/UNVERIFIED: void proof, hold Git/card. Remote diff/skip/unknown: hold proof/autonomy.
M3: read-only ledger, BASE-only ff, return commit. Integrate singly on authority/base/interface/proof.
Implementer brief: edit only assigned files and run stated checks. ≤2 total fixes/delegation after first failure. `BLOCKED` if failing; out of scope: `NEEDS_DECISION`; else `DONE`/`DONE_WITH_CONCERNS`. Report attempts, executed proof and limits.
## Review
Brief independent read-only reviewers/M1+ verifiers: criteria/cmd/BASE/diff/attempts/dirty+ignored inputs/contracts. Check task acceptance and preservation of existing behavior and checks separately. Report lost/weaker/disabled checks, caller/authority defects, location/impact/proof/limits.
## Learn
Link diagnosis and approved follow-up to intent/regressions/contracts.
