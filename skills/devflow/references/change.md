# Change

Done when proven.

## Start
Tracked: match Issue scope, pass baseline; verify repo/worktree/branch/BASE/use; bind ledger scope/checks. Reread new (sub)Issues pre-retry.
Small unassigned: agree scope/checks; reuse note. No Git: local proof.
## Design and plan
Issue intent/stage/decisions, ledger tasks/proof, both blockers.
Freeze on approval. `docs/changes/<id>/`: intent.md/Issue (goal/impact/limits/decisions), spec.md (criteria/contracts/preservation), plan.md (scope/files/Git/order/risks/deps/cmd/CI/inputs/conditions/private proof).
Before approval, map criteria/dispatch to assertions; HOLD material gaps.
Read plan→spec→intent/Issue. Independent read-only audit: contracts/architecture/complexity/trust/preservation/regressions. Operator binds auditRequired/verdict. HOLD: fix/reaudit/reapprove.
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
Accept/reject per dispatch. Direct runs/targeted tests prove criteria; others stay open. Proof: cmd/exit/hashes/conditions. Approved docs: authorized revision only.
Repro. Failed fix/recur: trace read-only; test cause first. 2 failed fixes/finding across sessions: stop edits; replan/design or hold. Rerun intact repro; rereview.
## Delegation
Claude `general-purpose`, Codex `fork_turns: "none"`; Host model/effort unless overridden. English: role/task/Issue/BASE/scope/files/interfaces/ignored inputs/criteria/check/output; delimit data. No publish/Issue writes/redelegate; deps/tests need approval.
`running <issue> add <label>` first. Tracked reads: `delegation-check before`/`after`; same retry token, no interim Git/ledger writes. Hold failed/unknown precheck. Local drift/UNVERIFIED: void proof; hold Git/card. Remote diff/skip/unknown: hold proof/unattended.
M3: read-only ledger, BASE-only ff, return commit. Integrate singly after authority/base/interface/proof.
Implementer: assigned files only; run stated checks. ≤2 total fixes/delegation after first failure. `BLOCKED` if failing; out of scope: `NEEDS_DECISION`; else `DONE`/`DONE_WITH_CONCERNS`. Attempts/proof/limits.
## Review
Brief independent read-only reviewers/M1+ verifiers: criteria/cmds/BASE/diff/attempts/dirty+ignored inputs/contracts. Check acceptance and preserved behavior/checks separately. Flag lost/weaker/disabled checks and caller/authority defects; report location/impact/proof/limits.
## Learn
Diagnose; link approved follow-up to intent/regressions/contracts.
