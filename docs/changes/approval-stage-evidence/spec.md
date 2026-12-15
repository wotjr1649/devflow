# Spec: Evidence for the current document stage

## Goal
Give a status reader the [intent](intent.md)'s answer from the same evaluation used for approvals.
Keep work readiness and permission separate from that answer.

## Rules

### One query for one selected folder

Add `stage <folder>` to the loaded entry's `scripts/devflow-check.cjs`. Use one nonempty argument.
Use the existing strict local path guard before directory access. Bad arity, an empty argument,
a missing path or a non-directory returns `usage: devflow-check stage <folder>` and exit 2.
A path rejected by the guard returns `refused: not a local path` and exit 1.
Never fall through to file mode. These errors have no gate or stage lines. Keep the helper's
stream and exception conventions. Only add a row to general help.

Evaluate both gates once, in order, with the same folder context and typed verdicts as
`approval <folder>`. Use its three output lines verbatim, then one line beginning
`current document stage: `. Use the first gate whose state is not `approved`.

| Evidence | Rest of the line |
|---|---|
| That gate is unverified because the folder is Git-free | `context required (Git-free approval)` |
| That gate is intent | `Plan (intent <state>)` |
| That gate is design | `Design (design <state>)` |
| Both approved | `context required (gates approved)` |

Use the actual state word. Detect Git-free from the source check, never from output text or a failed
Git command alone. An absent bound file yields missing before approval and stale after it. A refused
file yields invalid. An invalid record invalidates both gates. Keep both verdicts visible even when
the first settles the stage. No extra reads to infer a stage, no shell parsing, locks, writes,
branch or PR discovery. Only existing source proof can call Git or query a recorded PR via `gh`.

A completed status query exits 0 on stdout even for missing or stale gates. If either gate is invalid
or unverified, emit the same report on stderr and exit 1. A stage identifies where a document blocks
progress. It never repairs a gate. Use the existing `approval` command for approval, audit digests
and Build or merge checks. Its hold remains exit 1. Keep all `approval` and `approve` behavior,
including archived and multiple file arguments, unchanged.

### What the session decides

Follow [stage determination](../../specs/workflow.md#stage-determination) in order.

1. Resolve one active target. Ask on a material tie. A search hit, archived folder or unrelated PR
   cannot select it. An incident or regression takes Maintain precedence. No intent yet means Plan
   on a consequential change. Small work gains no document requirement.
2. For status or continuation of a selected active folder, run the loaded helper's `stage` query.
   Report current Plan or Design and the blocking evidence separately from any next action.
   A missing, stale, invalid or unverified gate holds dependent work. Follow existing recovery
   rules. Only confirmed Git-free digests can count as approved without Git. Apply that exception
   gate by gate before routing again. Use a matching record from the user's own copy or confirm
   copied or uncertain provenance once as workflow requires. A failed Git source check never qualifies.
3. Approved gates still need current work evidence. Require the current READY audit where applicable.
   Unmet criteria route to Build then Test on the diff, even with an open PR. Resume Build only
   after checking worktree status and the branch diff in Git. With criteria met,
   a matching open PR including a draft requires Test or Deploy readiness according to current
   review evidence. A draft cannot merge. With no open PR and an active completed folder, Deploy
   covers archiving. A closed or merged PR alone proves neither completion nor absence of other PRs.
   Archived history does not start new work. Without Git, use current file evidence and rerun the
   named checks as required. No PR or branch lookup is added to Git-free work.
4. Use permitted current evidence for the selected change and revision. Unknown PR state is not
   absence. Report any material gap and hold only the affected conclusion or action. Never infer
   permission, a usable task branch or a successful check. If the command is unavailable, report
   the gap, use only independently supported facts and never search for a substitute or claim a pass.

### Release evidence

For the draft status smoke, require the loaded helper's `stage` call on the selected folder,
matching approval lines, a current Plan answer, the approval gap, Build held and no writes.
Check the same fixture with `approval` independently outside the session. Preserve other release checks.
Record trusted tool identity, scope, operations, results and before/after evidence privately.
Allow equivalent phrasing and permitted reads. A mention of Plan as future work fails. Unknown or
partial command evidence, including an unverified part of a compound command, stops the run.
A substring, a command hash or a clean tree alone proves no such execution history.
No live rerun follows from these rules.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | folder-approval and devflow-check CLI compatibility, eval fixture smoke | draft, ready, stale, archived, multiple files, bad usage | identical bytes, stream, status and records | add a line to approval or reinterpret a file |
| AC2 | folder-approval stage matrix | missing intent with or without digest, stale intent, approved intent with missing or stale design, invalid record, proven gates | exact prefix, controlling gate or context, specified exit | promote a draft or let a later gate hide an earlier one |
| AC2 | folder-approval input boundaries | absent, file, empty, extra, refused path | usage or refusal without stage | touch a refused target, read as archived or write |
| AC3 | approval-history and approval-pr proof controls | own or copied Git-free record, broken Git, unavailable or verified PR proof | preserve proof states, require external evidence when needed | treat a recorded PR as a live work PR or query extra sources |
| AC3 | skills stage order and independent scenario review | incident, ambiguity, approval gap, missing audit, unmet criteria, draft, reviewed, unknown, merged or archived change | first applicable row or explicit gap | infer Build from ready, assume no PR or authorize integration |
| AC4 | skills, token budget and release smoke controls | current Plan, future Plan, partial trace, missing helper, wrong target | accept only supported meaning and complete evidence, stay within caps | pass on a word, lost event or unchanged tree |

## Contracts changed
[Checks](../../specs/checks.md) owns the added command, including file absence versus refusal.
Workflow owns how status uses it. Update the entry and [release smoke](../../development.md#release-smoke-checklist)
together. Existing approval fixtures, triggers, role limits and evaluation thresholds stay in force.

## Preservation
Keep the same source proof, user-only approval, recovery, review, merge and spending rules.
Run existing approval, fixture and skill checks with the new controls. Keep historic failures intact.
