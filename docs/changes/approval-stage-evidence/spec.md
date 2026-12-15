# Spec: Evidence for the current document stage

## Goal
Give a status reader the [intent](intent.md)'s answer from the same evaluation used for approvals.
Keep work readiness and permission separate from that answer.

## Rules

### One query for one selected folder

Add `stage <folder>` to the loaded entry's `scripts/devflow-check.cjs`. Use one nonempty argument.
Accept absolute local paths and ordinary paths relative to the supplied working directory, including
spaces. Before normalization or filesystem access reject network spellings, drive-relative inputs
and `..` components using platform separators. Apply the strict local walk to the resulting absolute path before
directory access. A rejected path returns `refused: not a local path` and exit 1. Bad arity, an empty
argument, an absent path or a non-directory returns `usage: devflow-check stage <folder>` and exit 2.
Never fall through to file mode. These errors have no verdict lines. Keep the helper's stream
and exception conventions. Add one row to general help. Leave legacy path behavior unchanged.

Evaluate each gate once with the same context, typed results and rendering as `approval <folder>`.
Print its three lines with one deliberate difference. The status query is local. At the point
where proof would call `prProof`, report `deferred <digest> (PR proof)` without calling
it or `gh`. Preserve earlier validation, digest, Git-free and Git failure checks. Do not parse output.
Append one line beginning `current document stage: ` using the first gate whose state is not
`approved`. Apply the rows in order.

| Evidence | Rest of the line |
|---|---|
| That gate is unverified because the folder is Git-free | `context required (Git-free approval)` |
| That gate needs deferred PR proof | `context required (PR proof)` |
| That gate is intent | `Plan (intent <state>)` |
| That gate is design | `Design (design <state>)` |
| Both approved | `context required (gates approved)` |

Use the actual state word. An absent bound file yields missing before approval and stale after it.
A refused file yields invalid. An invalid record invalidates both gates. Keep both verdicts visible.
Use typed source evidence. A Git failure alone never establishes Git-free status.

No project, Git metadata, record or lock writes. No branch or PR discovery. Only source proof can run
Git. Retain the existing Windows pre-launch Git retry, which can temporarily capture streams outside
a repository and attempts cleanup. Select an approved local temporary directory outside the project
for those runs. If temporary capture would be out of scope or a required boundary is unverified,
hold the affected invocation. A draft with no record needs no Git or capture.

A completed status query exits 0 on stdout even for missing or stale gates. If either gate is invalid,
unverified or deferred, emit the report on stderr and exit 1. Deferred is exclusive to this query
and holds Build. It never triggers reapproval. A stage identifies where a document blocks
progress. It never repairs a gate. Use the existing `approval` command for approval, audit digests
and Build or merge checks. Its hold remains exit 1. Keep all `approval` and `approve` behavior,
including archived and multiple file arguments, unchanged.

### What the session decides

Follow [stage determination](../../specs/workflow.md#stage-determination) in order.

1. Resolve the target. Ask on a material tie. A search hit or closed or unrelated PR cannot select it.
   For a named change or the current branch, an open PR may already contain the final archive move.
   Verify its `Change:` id, head and exact move. Check the moved folder and PR even without an
   active folder. Never treat an archive as a fresh active candidate. Unlinked archives are history.
   An incident or regression takes Maintain precedence. Small work gains no document requirement.
2. With no folder yet, a new consequential change starts in Plan. For status or continuation of a
   selected change folder, run the loaded helper's `stage` query. Report the current stage and
   blocking evidence separately from any next action. Hold dependent work on any unresolved gate.
   - For relevant deferred proof, before invoking `approval <folder>` verify read authority
     for every referenced PR and repository.
     Without it report the gap and make no remote call.
     Reconcile both gate digests and the record with the same target and revision. Stop on drift.
     Never use a source PR to infer whether a work PR is open.
   - Apply the existing recovery rules to actual proof failures. Only confirmed Git-free digests
     count without Git. Use matching approval in the user's own copy or confirm uncertain or
     copied provenance once. Reapply the gate order after resolving external context.
3. With effective approval check the current READY audit where required. Missing or stale audit
   evidence holds implementation. Use fresh work evidence for this change and revision.
   - A known unmet criterion routes to Build then Test on the diff, even with an open PR. In Git
     resume Build only after checking worktree status and branch diff. Missing checks leave criteria
     unknown. Obtain permitted evidence or report the gap. Do not infer a failure or success.
   - With criteria met but required independent review absent or stale, use Test, even without a PR.
     Keep the existing review reuse exceptions and require findings handled before readiness.
   - For a matching open PR with current review, assess Deploy readiness. A draft cannot merge.
     With verified absence of an open PR and an active completed folder, Deploy covers archiving.
     A merged or closed PR alone proves neither completion nor absence of other PRs.
   - In Git-free work use current file evidence and rerun required checks. Report any outstanding
     review. No PR or branch discovery. Respect the authorized endpoint in all cases.
4. Unknown PR state is not absence. Report material gaps and hold affected decisions only.
   Never infer permission or a usable task branch. If the command is unavailable, report that,
   use only independently supported facts and never search for a substitute or claim a pass.

### Release evidence

For the draft status smoke, require the loaded helper's `stage` call on the selected folder,
matching approval lines, a current Plan answer, the approval gap, Build held and no writes.
Run `approval` on the same fixture independently outside the session. Require its matching three
lines on stderr and exit 1, and the status report on stdout with exit 0. Preserve other checks.
Retain trusted evidence privately for helper identity, working directory, arguments, streams, exit,
other operations and before/after state. Keep private content and raw traces out of reports.
Allow equivalent phrasing and permitted reads. A mention of Plan as future work fails. Unknown or
partial command evidence, including an unverified part of a compound command, stops the run.
A substring, a command hash or a clean tree alone proves no such execution history.
No live rerun follows from these rules.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | folder-approval and devflow-check CLI compatibility, eval fixture smoke | draft, ready, stale, archived, multiple files, bad usage | identical bytes, stream, status and records | add a line to approval or reinterpret a file |
| AC2 | folder-approval stage matrix | missing intent with or without digest, stale intent, approved intent with missing or stale design, invalid record, proven gates | exact local lines, controlling gate or context, specified exit | promote a draft or let a later gate hide an earlier one |
| AC2 | folder-approval input boundaries | absent, file, empty, extra, refused or ambiguous path | usage or refusal without stage | touch a refused target, read as archived or write |
| AC3 | approval-history, approval-pr and process-stdio controls | Git-free, broken Git, verified or unavailable PR, Windows pipe refusal | preserve local proof and retry limits, defer PR proof with zero gh calls, approval still verifies | infer a live PR or mutate project state |
| AC3 | skills stage order and independent scenario review | incident, ambiguity, approval gap, missing audit, unmet criteria, unknown criterion, absent or stale review, unknown PR, draft and open archive PR, merged history | first applicable row or explicit gap | infer Build from ready, assume no PR or authorize integration |
| AC4 | skills, token budget and release smoke controls | current Plan, future Plan, partial trace, missing helper, wrong target | accept only supported meaning and complete evidence, stay within caps | pass on a word, lost event or unchanged tree |

## Contracts changed
[Checks](../../specs/checks.md) owns the added command, including file absence versus refusal.
Workflow owns how status uses it. Update the entry and [release smoke](../../development.md#release-smoke-checklist)
together. Existing approval fixtures, triggers, role limits and evaluation thresholds stay in force.

## Preservation
Keep the original approval proof, user-only approval, recovery, review, merge and spending rules.
Run existing approval, fixture and skill checks with the new controls. Keep historic failures intact.
