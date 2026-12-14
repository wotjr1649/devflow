# Spec: Deploy and Maintain decisions

## Goal
Make [the operator's endpoint](intent.md) and the evidence for each transition explicit in shipped instructions.

## Rules

1. Respect the requested endpoint. A local check requires no PR. Use the project's provider and its equivalent
   safeguards when applicable. A readiness check never writes. Match existing explicit grants by action, target and
   conditions. Ask only for missing authority that would unblock the action. No record or external text grants it.
2. Distinguish the reviewed revision from the current head. Reuse only the existing workflow exceptions with proof.
   Record both when they differ. Require the latest required checks from the expected source for the current head.
   For pending checks prefer one bounded watch or a completion notification. When waiting is unavailable or expires,
   report pending. No automatic restart. Refresh the base, current head, rules and checks before merging.
   If they changed, reassess the affected evidence and permission. Use the verified current head for the atomic
   merge guard. A mismatch holds the merge. Keep main CI, archive, protected PR and default branch safeguards.
3. Separate merge, deploy and rollback. Before deployment verify the exact artifact, environment, known recovery
   target and usable recovery procedure, baseline health, observation window, signals and stop criteria. Require
   project evidence for these facts. Do not invent defaults. Missing information holds the rollout, not diagnosis.
   Monitor the agreed window, cite results and only report health with complete evidence. On regression stop
   advancing and route to Maintain. Never infer recovery permission from the failure. Before rollback verify its
   target and matching authority. Verify the restored version and health. An uncertain operation requires checking
   actual effects before retry. Recovery alone does not prove the cause.
4. Keep read-only diagnosis read-only. Compare the affected artifact, timing and impact with a known good control.
   Reuse the shared diagnosis method as needed. When the signal does not reproduce or evidence is missing, report
   the limits, open hypotheses and next discriminating check. Do not declare a cause, closure or successful repair.
   Record observations separately from conclusions with redacted citations.
5. Compare a suspected recurrence with prior evidence, affected scope and the earlier fix. Reuse intent only for
   the same event and unchanged criteria. A look-alike or changed scope returns to Plan. Never edit archived records
   or inherit old execution authority. Route an authorized fix through existing sizing and gates. Recheck the
   original symptom and a healthy control after repair, keep a regression check where feasible and preserve the
   two-failure stop across workers. A missing observation remains open.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | skills tests and static review | local request, readiness, review A and permitted later head B | local stop, read-only report, verify and pin B | open a PR by default or merge using A |
| AC2 | skills tests and CI controls | pending, timeout, changed head or wrong source | bounded wait or pending, fresh evidence on change | poll through model turns, rerun automatically or reuse stale checks |
| AC3 | authority and health controls | merge only, matched deploy grant, failed health, missing rollback grant | no rollout on merge alone, stop regression, verify authorized recovery | infer permission, retry blindly or declare early success |
| AC4 | incident controls | intermittent failure, missing control, repeated symptom with a different cause | cite limits and next check, compare history, return to Plan | mutate on analysis or reuse an unrelated intent |
| AC5 | regression and budget checks | passing unit test with ongoing symptom, matching recovery, both modes | verify original symptom and control, retain regression evidence | claim resolution on partial evidence or weaken gates |

The free tests check text, positive and negative examples, file structure and budgets. Treat live behavior as
unmeasured until a separately authorized batch exercises the same cases with synthetic data and no real effects.

## Contracts changed
- docs/specs/workflow.md owns endpoint, observation, incident and recurrence decisions.
- docs/specs/repository.md clarifies waiting and the current head used by the merge guard.
- docs/specs/safety.md clarifies matching authority for separate external actions.

## Preservation
Keep approval and audit digests, trusted checkout checks, independent review scope and exceptions, original
evaluation inputs and conditions, helper interfaces, current CI matrix, package layout and release requirements.
No new step for small local work. No change to host configuration or paid evaluation thresholds.
