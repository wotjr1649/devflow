# Spec: Discovery, available tools and serial trigger evidence

## Goal
Meet [the owner criteria](intent.md) while keeping read-only sessions read-only.

## Rules
1. The entry, all stages through the entry, Plan explicitly, and each independent skill (write-prompts,
   decision-interview and agent-instruction-design) must respect actual tools as well as grants. Check
   availability before attempting a write or shell command. Never use an absent tool to test for it. Keep
   authorization, readiness, review, read-only boundaries and reporting of unrun checks intact. Missing tools
   do not prevent permitted work or authorize a substitute write.
2. Improve discovery in invocation descriptions and all project routing mirrors. Direct ongoing-change advice,
   continuation and feature implementation to devflow. Keep drafting a standalone handoff prompt distinct.
   Preserve independent skills, every existing exclusion and current checkout verification. Keep A unchanged.
3. A stop-on-attempt trigger run must dispatch one literal case and one trial at a time. Use a local offline-
   testable driver with a synchronous operator-supplied callback, never an automatic live runner. Pass a single
   validated case name and remaining ceiling less reserve. The operator must use an approved model, clean pinned
   revision, isolated read-only tools, fresh external output and no retries. Never start without room for a trial.
4. Validate exact case, arm, trial count, model and host against the plan. Require complete ordered trace
   evidence, valid cost including failed work and a terminal successful result. Reject missing or conflicting
   data. Inspect tool attempts even when denied. Restrict trigger tools to the existing read-only list.
   Stop before another dispatch on mismatch, failure, forbidden attempt or exhausted budget. Preserve the
   original grade and observed cost, including errors. Keep no raw trace in the repository or driver output.
   Do not follow paths supplied in model output. Preserve existing recording and threshold rules.
5. Separate static proof, prior evidence and future model compliance. The driver controls the next trial,
   not cancellation of a running host turn. Keep case data and host protections unchanged.

## Acceptance criteria and assertions
| Criterion | Expected | Forbidden or boundary |
|---|---|---|
| AC1 | permitted reads, inline draft or hold | unavailable Write or Bash probe, unauthorized action or claim |
| AC2 | active handoff advice, change ID and feature builds | generic prompt authoring or routine bypass of branch checks |
| AC3 | two clean results advance in order | denied or successful forbidden action, duplicate case, malformed evidence, no funds |
| AC4 | offline reproduction, independently reviewed head | counting a historical miss or unrun trial as a pass |

## Contracts changed
Skills and repository own wording and project instructions. Eval owns the trigger dispatch and evidence rules.
Workflow, safety, thresholds, package scope and support stay binding.

## Preservation
Keep old adverse controls or equivalent wording checks, prior approvals and archived evidence unchanged.
Use no additional dependencies or implicit host configuration.
