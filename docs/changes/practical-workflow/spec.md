# Spec: Practical development

## Goal
Apply the [intent](intent.md) without a session mode switch.

## Rules
Solo and delegated work share requirements. The lead can implement or delegate and decide readiness from evidence.
Where review is required, require independent non-author evidence valid for the head under the repository merge gate.
Retain its exceptions for unchanged diffs after default branch merges, approval-only commits and unchanged
folder moves. The offline verdict still requires exact revision identity.
The lead may be an author but cannot also be that reviewer. A missing review holds only dependent work.
Keep all existing actor eligibility, audit, approval and external permission rules.

FULL PASS denotes technical completion of the stated scope, including applicable mandatory outcomes, safety, approvals,
independent reviews, CI and model thresholds. Report performance evidence separately, including unknowns.
No claim of savings or superiority without existing comparative evidence. Preserve spend controls and prior failures.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | tests/common-evidence.test.js role cases and workflow inspection | solo edit or author lead with reviewed SHA | local scope proceeds or reviewed lead decides | accept self-review, stale or missing evidence |
| AC2 | contract inspection and common evidence regressions | technical checks complete, settlement absent | technical result separate, savings unknown, spending and qualification held | authorize spend or omit required checks |
| AC2 | contract inspection | complete costs but missing mandatory checks | hold FULL PASS | infer technical readiness from cost |

## Contracts changed
Workflow owns roles. Evaluation owns completion and claims. Align development guidance and the existing verdict predicate.

## Preservation
Run existing tests and check budgets. Keep independent skill contracts, reviewer isolation and owner-only grants.
