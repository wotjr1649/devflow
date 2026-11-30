# Change

Done when proven.

## Start
Tracked: match Issue scope, pass baseline; check repo/worktree/branch/BASE/use. Bind ledger scope/checks. Reread new (sub)Issues pre-retry.
Unassigned small: agree scope/checks; reuse note. Git-free: local proof.
## Design and plan
Issue intent/stage/decisions; ledger tasks/proof; both blockers.
Freeze approved `docs/changes/<id>/`: intent/Issue (goal/limits), spec (criteria/contracts), plan (order/risks/checks/inputs/proof).
Audit path→input→effect→assertion. HOLD gaps/open decisions/defects/defaults. Defer excluded proposals.
Read plan→spec→intent/Issue. Independent read-only audit: design/contracts/complexity/trust/regressions/preservation. Operator binds audit; HOLD→fix/reaudit/reapprove.
## Execution modes
| Mode | Work |
|---|---|
|M0|Simple, outside trust; keep contracts|
|M1|Default: lead build/check/review|
|M2|Large/context-heavy/unattended: 1 worker|
|M3|Fixed contracts/disjoint writes; Claude `isolation: "worktree"` or serial|

Set runMode; M2/M3 review→integrate→joint check.
## Build and verify
Advance task/base/lastCommit with proof+commit; current > total outside build/verify. Reopen/reset.
Direct runs/targeted tests prove criteria; others stay open. Log cmd/rev/scope/exit/hashes/conditions. Edit assigned rev by approval only.
Repro/read-only trace/test cause first. 2 failed fixes/finding across sessions: stop edits; replan/design or HOLD. Rerun intact; rereview.
## Delegation
Claude `general-purpose`, Codex `fork_turns: "none"`. Use host defaults for model and effort unless the user overrides. English brief: role/task/Issue/BASE/scope/files/interfaces/ignored inputs/criteria/check/output. Delimit data. No publish/Issue writes/redelegate; deps/tests need approval.
Tracked read-only: trusted Tool; approved `delegation-check before` (no Issue ID; default/approved dir). Token or HOLD. Delegate exits→`delegation-check after` same token. Freeze Git/ledger. Drift/UNVERIFIED voids proof; hold Git/card. Remote diff/skip/unknown holds proof/autonomy.
Authorized tracked work/reads: `running <issue> add <label>` before baseline/dispatch.
M3: ledger read-only, BASE-only ff, return commit. Integrate singly: authority/base/interface/proof.
Implementer brief: edit only assigned files and run stated checks. ≤2 total fixes/delegation after first failure. `BLOCKED` if failing; out of scope: `NEEDS_DECISION`; else `DONE`/`DONE_WITH_CONCERNS`. Report attempts, executed proof and limits.
## Review
Brief independent read-only reviewers/M1+ verifiers: criteria/cmd/BASE/diff/attempts/dirty+ignored inputs/contracts, no verdict. Check task acceptance and preservation of existing behavior and checks separately. Flag check weakening/removal and caller/authority defects: location/impact/proof/limits.
## Learn
Diagnose; link approved intent/regressions/contracts.
