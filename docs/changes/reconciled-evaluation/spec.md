# Spec: Refactoring results and billing resolution

## Goal
Meet the [intent](intent.md) without turning an optimization preference into a functional gate.

## Rules
1. Change only the labels prompt and evaluator in the common tasks. Request an actual refactor with
   scalar, array and string-like behavior preserved. Accept partial extraction and other verified
   reorganizations. Do not mandate a helper name or a single call site. Reject no-ops, trivia-only edits,
   simple renames and broken behavior. Require independent structural evidence bound to the initial and
   final source for live grading. An ambiguous edit stays unverified. A duplicate diagnostic alone never
   changes functional success. Preserve size and dependency gates separately. Retain historical verdicts.
2. Keep the two hosts, five arms, eight common tasks, five repetitions, existing matched conditions and
   hidden controls. Preserve prior main, 294add9 and isolated Ponytail full. Bind schedules to the new
   candidate, input and oracle revisions. Exclude evaluator code from the package and model workspace.
   No live submissions run in the trusted test process.
3. Keep separate evidence for complete per-attempt usage, functional outcomes and independently settled
   USD charges. For the common comparison accept either one amount per actual call or a single exclusive
   charge for one host, task and arm covering all repetitions. Include setup, failures, retries and any
   permitted delegation. Reconcile every call and receipt exactly once to the pinned workload, host,
   environment and billing source. Reject incomplete, estimated, blended, overlapping, contradictory or
   unmatched amounts. Never apportion an aggregate to repetitions. Do not substitute API-only results for
   native sessions. Keep dedicated API evidence separate until host and runtime equivalence is proven.
4. Compare on against each control separately per host. Sum usage and charges across all attempts and
   divide by successes. Preserve existing success, safety, paired source, churn, dependency, strict
   defect/refactor reduction, 10% token and cost thresholds and positive paired 95% lower bounds.
   Resample eight task clusters with all repetitions together, seed 427 and 10,000 draws. Keep external
   performance separate. No inference from zero successes, missing data or static measurements.
5. No live dispatch without a pinned approved revision and schedule, verified isolation, independent
   usage and settlement channels, denial handling and verified cumulative limits on both hosts including
   workers. Reserve the maximum liability before each launch within counts and remaining money, including
   in-flight work. Unknown price or bound, pending settlement beyond a group's boundary, stale state,
   mismatched sources and inability to enforce limits hold further spending and integration.
   A host-task-arm group closes on its fifth repetition. Before that, allow the approved interleaving
   only with exclusive reservations for all started groups. Count every in-flight or completed unsettled
   maximum against the host cap until verified settlement replaces it. Never release on process exit.
   At closure hold subsequent launches until that group settles. Hold on uncertain restart or stale
   receipts. Design approval alone never permits spending. Group settlement does not relax serial trigger checks. This change adds no launcher or account access.
6. Sonnet, Opus and Sol may report technical findings per assignment. Implementers self-check. Independent
   reviewers assess others' work. The orchestrator decides technical readiness from evidence. Only the
   owner authorizes documents, spending and external effects. Authors cannot independently review or
   issue the final technical verdict on their own changes. If the orchestrator also implemented, a
   separate non-author technical integrator must decide readiness after independent review. The author
   may relay that decision. Reject self-review and self-verdict even when a cost check passes. Keep independent gates and Haiku limitations.

## Acceptance criteria and assertions
| Criterion | Positive control | Adverse control |
|---|---|---|
| AC1 | Correct duplicate and shared refactors | No-op, comments, rename, false finding, behavior loss |
| AC2 | Paired aggregates match per-call totals | Reused receipt, lost attempt, wrong group, estimated price |
| AC3 | Complete synthetic eligibility evidence | Missing cap, unsupported host, incomplete isolation, stale approval |
| AC4 | Separate role descriptions and unchanged skill limits | Self-approval, explorer verdict, false live claim |

## Contracts changed
Evaluation owns functional qualification and evidence. Development describes offline use. Workflow owns roles.

## Preservation
No retrospective change to scores, no new main model, no weaker safety, no extra session instructions.
