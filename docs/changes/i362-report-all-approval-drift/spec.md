# Spec: report every approval and contract drift at once (#362)

## Goal
A `change-check` hold on approvals or declared contracts names every missing or stale approval and every changed
contract, so the operator can reapprove them in one pass. The Issue body (#362) owns the intent and acceptance
criteria; the [plan](plan.md) owns files, order and proof.

## Rules

### R1. One reason for all drift (`bin/devflow-state`, `changeCheck`)
The approval check collects its problems instead of returning the first one:
1. Each kind the stage requires, in the order `intent`, `spec`, `plan`, that lacks `by` or whose approval does not
   verify adds `missing or stale <kind> approval`.
2. Then the contracts: an invalid `contracts` value adds `invalid contract entries` and ends the contract checks; each
   entry in record order adds `invalid contract path` or `contract changed: <path>`.

The hold reason joins the problems with `; `, for example `missing or stale spec approval; missing or stale plan
approval; contract changed: docs/specs/shared.md`. One problem gives exactly the current reason. The status, exit code,
the other hold fields, the review recheck (`publicationHold`) and every check before or after this one are unchanged.

### R2. Contract text (`docs/specs/assigned-changes.md`)
After "`build` and `test` verify all three approvals, and all stages check declared contracts.", add: "A hold on them
names every missing or stale approval and changed contract, joined by `; `."

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| All drift in one reason | `tests/devflow-change-check.test.js` (new) | `build` after editing the spec, the plan and the declared contract | reason `missing or stale spec approval; missing or stale plan approval; contract changed: docs/specs/shared.md`, exit 1 | stop at the first problem |
| Approvals without contract drift | same test | spec and plan edited, contract intact | the two approval problems only | name an intact contract |
| One problem is unchanged | existing tests | one stale approval or one changed contract | the current reason | change its wording |
| Budgets and the rest hold | full suite, `node tests/devflow-token-budget.cjs` | the repository | no failures | weaken a check |

## Contracts changed
- `docs/specs/assigned-changes.md`: R2.

## Preservation
Holds keep their order relative to other checks: assignment, Git, paths, revision and audit holds come first or later
exactly as now; audit staleness is still reported only once the approvals verify.
