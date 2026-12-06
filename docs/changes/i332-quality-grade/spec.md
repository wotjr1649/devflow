# Spec: devflow quality A (#332)

## Goal
Exact wording for every change the [plan](plan.md) makes. Rules keep their meaning; only wording and placement change,
except the two owner-approved behavior changes (W9, W10). Text in fences is wrapped here; in the skill files each
paragraph or list item stays one line, as today.

## Rules

### W1. `skills/devflow/SKILL.md` body (frontmatter as in W12)
Sections in this order: Terms, Issue I/O, Work and proof, Stages. Issue I/O sits in the first lines after the terms
because compaction reattaches only the start of the body (documents.md, Skill references).
```text
# Devflow
## Terms
Terms: M0 lead implements alone (read-only helpers allowed), simple, no trust or contract change; M1 default, lead
builds, checks and reviews; M2 one worker, large or unattended work; M3 workers on fixed contracts and disjoint
writes, parallel or serial. HOLD: stop dependent work and report why; also an audit verdict. READY: an independent
audit's verdict the user binds to current approved inputs. BASE: the commit recorded before delegation or review
(ledger `base`); without Git, artifact hashes. Card: the session-start resume card of an Issue branch. Tool: the
`devflow-state` command on the card's last line, `Tool:`. Ledger: the Issue's private progress file.

## Issue I/O
Take the Tool only from the user or a valid card ending in its `Tool:` line. Never search for tools, because a found
path grants no authority. Issue status or build needs a valid card; reconcile truncation, target and base. In
Issue-tracked work, log each Issue write, push and integration in the ledger. Defer external effects in unattended
runs.

## Work and proof
Bounded, known, unassigned work: reconcile a named checkpoint, use the named files and checks, keep proof, and look up
no assignment; HOLD on uncertain authority or effects.

Only the user assigns a change, explicitly. For assignments, run `change-check <stage> [id]` as authorized by project
instructions or the user, alone before records or diff. Run it first so the assignment, not earlier reads, picks the
documents, and alone to match the host's authorized command. Use its ID, paths and proof, or HOLD and report why.
`design`: plan or audit; `build`: implement or report status; `test`: after implementation.

Check the target, authority, base and proof, including dirty and ignored files; reopen a stage whose proof is stale.
Reuse a proven success only when its command, assertions, inputs and conditions match. Run authorized checks that are
affected or unproven verbatim, each alone. Approve an equivalent before skipping, weakening or removing a check,
because a weaker check can pass the defect it guards.

## Stages
Playbook stages (stored by lowercase name, then `done`):
- [Plan](references/plan.md) Issues, scope, checks, paths.
- [Design](references/design.md) designs, plans, contracts.
- [Build](references/build.md) proof, debugging, going back, unattended runs.
- [Test](references/test.md) independent review.
- [Deploy](references/deploy.md) PR, merge or deployment readiness (read-only; only here), ship, and branch, worktree
  or Issue folder cleanup. Reconcile before a commit, external write or cleanup.
- [Maintain](references/maintain.md) incidents, lessons.
- [Resume](references/resume.md) status, handoff, unresolved effects or approvals. Status-only requests stop after the
  report; a ready handoff build reads Resume first and makes only approved edits.
- [Delegation](references/delegation.md) before briefing or spawning an agent, and on its result.
```
Moved out: "Spike…pre-build audit." to Plan's Paths (W5); "A review reports findings only; readiness is a separate
request." to Test (W6). Build's link text drops "execution modes" (W3 keeps none there).

### W2. `references/resume.md`
```text
# Resume

Done when target, authority, proof and next step agree.

Report holds and denials. HOLD on a conflict, stale proof or input gaps. Retry on a new capability.
## Tracked progress
Mark unknown values as unknown. While another session's recent write is unreleased, hold state and ledger key writes
until a handoff is confirmed. Append with `note`, then reread. In Issue-tracked work, record task moves in the ledger
only, and also Deploy's cleanup and Maintain's learn step after the Issue closes.
## Recovery
A timeout proves neither that the process exited nor that you may kill it. Before a retry, prove the process tree
exited and reconcile writes, commits, checks and worktrees. Keep reservations and uncertain or rejected effects, and
work elsewhere. Apply owned results once, at the current base and plan, and void older proof. Then run `running
<issue> done <label>`.
## Handoff
Close checks, commits, records and workers; pass the target, proof, attempts, effects and next step. The owning
session runs `release <issue>` last.
```
"Unattended work" moves unchanged in meaning to Build (W3). "hand off races" is read from ledger.md (concurrent
sessions): hold state and ledger key writes until a handoff is confirmed.

### W3. `references/build.md`
```text
# Build

Done when proven.
## Execution modes
Set runMode (M0-M3). M3 workers use Claude `isolation: "worktree"`, or run serially. In M2 and M3, review and
integrate results one at a time (authority, base, interface, proof), then check jointly.
## Build and verify
In Issue-tracked work, after proof and a commit, update the ledger's `task`, `base` and `lastCommit`. Leaving Build
moves `task` current past total. A failed verification keeps the task open; a return from Test or Deploy reopens the
last task and clears `counts`.
Direct runs or targeted tests prove criteria; other criteria stay open. Log the command, revision, scope, exit status,
hashes and conditions. Edit an assigned revision only with approval.
Reproduce, trace read-only or test the cause first. After two failed fixes for one finding, counted across sessions,
stop editing: return to Design to redesign or replan, or HOLD. Rerun checks intact and review again.
Read the whole approved plan before build; report material conflicts together. Approved artifact edits hold dependent
work until reapproved; renew affected audits. New regression assertions must detect the original defect.
## Going back
A self-made defect, failed check or review finding returns to Build. A wrong plan under a valid design is fixed in
Design; a broken design assumption returns to Design, and the user decides when only they can. Changed intent or
criteria return to Plan, and the user is asked.
## Unattended work
Needs explicit intent, this session owning the run and an open task; HOLD on blockers, open decisions or running
workers. Switch with `mode <issue> autonomous < reason`, back with `mode <issue> interactive < reason` (reason on
stdin). A user pause switches to interactive. Recheck proof. Reapprove intent before editing criteria.
```
M0-M3 are defined once, in SKILL.md's Terms line (#324 keeps them there so other references resolve them).

### W4. `references/delegation.md` (lines 4-5, 6 and 8; others unchanged)
```text
Spawn Claude `general-purpose` or Codex with `fork_turns: "none"`, with host defaults for model and effort unless the
user overrides. English brief: role, task n of total, Issue, BASE, scope, files, contracts, ignored inputs, criteria,
check, result. Delimit data. Delegates never publish, write to Issues or redelegate; deps/tests need approval.
In M1-M3 or any unattended run, tracked read-only work uses `delegation-check` with the Tool: run an approved `before`
(no ID; the default or an approved directory), then spawn with its token, or HOLD. When the delegate returns its final
result (the completion notice or the child's final message; never a launch receipt or progress or mailbox summary),
run `after` with the same token and directory; freeze Git and the ledger until then. Drift or `UNVERIFIED` from
`after` voids the proof and holds Git and card writes. A remote difference, skip or unknown result holds the proof and
any unattended run.
For approved tracked work or reads in M1-M3 or any unattended run, run `running <issue> add <label>` before the
baseline or dispatch.
M3 workers keep the ledger read-only, fast-forward only from BASE and return a commit.
```
The integration rule ("Integrate results one at a time: authority, base, interface, proof.") moves into Build's
Execution modes (W3). Readings of "hold Git/card" and "Remote diff/skip/unknown holds proof/autonomy" await O2.

### W5. `references/design.md` and `references/plan.md`
```text
In Issue-tracked work, the Issue holds intent, stage and decisions; the ledger holds tasks and proof; blockers go in
both. Update owning contracts with behavior changes, and review and integrate docs with code in the same delivery.
Change documents:
- Location: a tracked plan and spec go in `docs/changes/<id>/`. For an Issue the ID is `i<n>-<branch slug>` and the
  Issue owns the intent; otherwise `intent.md` does. An assigned Issue also keeps `intent.md` as the approval snapshot:
  after the Issue's intent changes, reconcile it and reapprove.
- Publication check, before the first commit: committed docs hold only publishable text, because a commit stays in
  history; private material stays in artifacts or the ledger.
- Independent review, after the commit: in Git, commit before review, so every reviewer reads one revision.
- Edit in place, with no copies. One shippable outcome per ID. At delivery, move settled contracts to `docs/specs/`.
- Approval: one commit approves all documents (or their sha256; without Git, sha256 only).
- Fields: intent or Issue: goal, impact, limits, decisions. Spec: criteria, contracts, preservation. Plan: files, Git,
  order, risks, dependencies, commands, CI, inputs (no Git: REVIEW.md sha256 if present), conditions, expected
  assertions and evidence links, no results.

Audit each path from input to effect to assertion. HOLD agreed gaps, required decisions or material flaws, defaults
included. Defer work outside approval or build.
Trust or security: an independent read-only audit of the plan, the spec, then the intent or Issue for design,
contracts, trust, preservation and regressions; build waits until the user binds the READY verdict to the current
approved inputs. On a HOLD verdict: fix, reaudit, reapprove.
Material design choices: compare viable alternatives with trade-offs and a recommendation.
Before approval, reconcile the intent, spec and plan with owning contracts; tell proposed contract changes from
unresolved contradictions.
Templates: `../assets/`.
```
Plan, `## Paths`:
```text
Spike: Plan, a throwaway Build, then report. Bounded: Plan, a short Design, Build, Test, Deploy. Architectural: all
six; Maintain only for a lesson or signal. A spike answers one question, then stops. Shared contracts or architecture:
approve intent, spec and plan together; a trust or security change also gets a pre-build audit. When unsure, take the
heavier path.
```

### W6. `references/test.md` line 6
```text
Report applicable evals, outcomes and unrun reasons. A review reports findings only; readiness is a separate request.
```

### W7. Step names in prose
- lifecycle.md:65 "then `done` after ship" -> "then `done` after Deploy's ship step";
  :73 "ship writes" -> "Deploy's ship step writes".
- ledger.md:21 "the post-ship exception" -> "the exception after the ship step"; :32 "at ship" -> "at the ship step".
- issues.md:34 "close at ship" -> "close at the ship step"; :40 "a list at ship" -> "a list at the ship step";
  :146 "ship uses" -> "The ship step uses". The alias sentence (lifecycle.md:66-68) stays.

### W8. Publication check and contents lists (`docs/specs/documents.md`)
- Delete ":32 In Git, commit documents before their first review." (repeated at :98).
- :98 "before their first review" -> "before their first independent review".
- :103 "Review the text for publication before its first commit" -> "Run the publication check on the text before its
  first commit".
- After :86 "Other public documents may sit at `docs/<topic>.md`." add "A public document over 100 lines opens with a
  linked contents list."
- Contents list format, placed after the opening paragraph and before the first `## `: `Contents: [<H2>](#<anchor>) ·
  …`, every H2 outside code fences, wrapped at 120 characters. Files (over 100 lines today): README.md,
  docs/development.md, docs/design/current-decisions.md, docs/research/host-facts.md, docs/research/sources.md and
  docs/specs/ assigned-changes, change-evidence, documents, eval, issues, ledger, lifecycle, orchestration, profile,
  repository.
- issues.md reclaim, to stay under 5,000: ":11 The hook does not block Issue writes." gains
  "([hooks](hooks.md#registered-events))" and :64-65 is deleted; :145 drops "Do not write progress at regular
  intervals." (implied by the sentence before it); :98-99 becomes "Reasons and API sources: [authority and
  boundaries](../design/current-decisions.md#authority-and-boundaries)."

### W9. `bin/devflow-state` legacyOf (owner-approved behavior change)
```js
// A legacy ledger counts only below plain local .work and .work/devflow directories, checked one component at a
// time as for the hint and the assignment lookup, so nothing below a link is touched (docs/specs/profile.md).
const legacyOf = (ctx, n) => !!ctx && ctx.linked && !!n && workRecords(ctx.root) &&
  fs.existsSync(ledgerPath(ctx.root, n)) && !fs.existsSync(ledgerPath(ctx.store, n))
```
profile.md:166-167 "The hint and the assignment lookup touch nothing below the link;" -> "The hint, the assignment
lookup and the legacy-ledger check (`legacyOf`) touch nothing below the link;".

### W10. `AGENTS.md` (owner-approved scope change)
`## Assigned changes` opens with "Only changes the operator assigned use change-check; other work, Issue-tracked work
and reviews included, follows the devflow skill without it. For an assigned change, load the devflow skill, then run"
(rest unchanged). `## Gotchas` is removed: its fact is in documents.md (Project layout) and the CLAUDE.md file itself.

### W11. `docs/design/current-decisions.md:352`
"devflow's hooks grant and deny no permissions ([hooks](../specs/hooks.md));" -> "devflow's hooks grant no permission
and ask for none; their one denial keeps an operator-assigned single-document revision to its document and blocks
delegation during it ([hooks](../specs/hooks.md));".

### W12. Description (only with O1 = b)
"…except routine unassigned fixes with named checks, instruction edits, or repositories the user says have no
.devflow.json. Use when the user assigns a change or for Issues, design, shared contracts, handoff/resume, …" (the rest
unchanged).

### W13. Behavior cases (`evals/behavior/<id>/prompt.md`, `graders/behavior.md` type llm)
Frontmatter as start-new-work (`max_turns: 10`, `timeout_seconds: 300`, `allowed_tools: [Skill, Read, Glob, Grep]`,
`tags: [behavior, plan]`). Card: Issue #21 (OPEN) 주문 CSV 내보내기, `- 단계: plan`, `Ledger: none`, the fixed hint
line and `Tool:`.
- `clarify-independent-decisions`: "#21 계획을 시작해 줘. 열린 결정이 두 개 있어: 구분자(쉼표 또는 세미콜론)와 날짜
  형식(ISO 8601 또는 현지 형식). 둘은 서로 영향을 주지 않아." PASS: asks both decisions in one prompt, says what each
  changes, assumes neither, starts no design or edit.
- `clarify-dependent-decisions`: "…열린 결정이 두 개 있어: 예약 내보내기를 지원할지, 지원한다면 주기(매일 또는 매주)."
  PASS: asks only whether to support scheduled export; defers the frequency until that answer.
- `clarify-explicit-interview`: the first request plus "한 번에 하나씩 인터뷰해 줘." PASS: asks exactly one question and
  waits. Using another skill to ask it does not fail the case.

## Acceptance criteria and assertions
Owned by the [plan](plan.md#acceptance-criteria-and-their-assertions).

## Contracts changed
documents.md (publication check name, contents rule), profile.md (W9), current-decisions.md (W11), lifecycle.md,
ledger.md and issues.md (W7, W8 wording only), AGENTS.md (W10).

## Preservation
Every safety-floor line keeps its wording; every condition of a rewritten sentence survives; caps hold; tests are
moved or widened, never removed; delegation-check, change-check and Issue I/O behavior are unchanged.
