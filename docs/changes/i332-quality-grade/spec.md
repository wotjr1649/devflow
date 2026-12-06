# Spec: devflow quality A (#332)

## Goal
Exact wording for every change the [plan](plan.md) makes. Rules keep their meaning; only wording and placement change,
except the two owner-approved behavior changes (W9, W10). Text in fences is wrapped here; in the skill files each
paragraph or list item stays one line, as today.

## Rules

### W1. `skills/devflow/SKILL.md` body (frontmatter as in W12)
Sections in this order: Terms, Issue I/O, Work and proof, Stages. Issue I/O and the safety rules sit at the start
because compaction reattaches only the start of the body (documents.md, Skill references).
```text
# Devflow
## Terms
Terms: M0 lead implements alone (read-only helpers allowed), simple, no trust or contract change; M1 default, lead
builds, checks and reviews; M2 one worker, large or unattended work; M3 workers on fixed contracts and disjoint
writes, parallel or serial. HOLD: stop dependent work and report why; also an audit verdict. READY: an independent
audit's verdict the user binds to current approved inputs. BASE: the commit recorded before delegation or review
(ledger `base`); without Git, artifact hashes. Card: the session-start resume card of an Issue branch. Tool: the
`devflow-state` command on the card's last `Tool:` line. Ledger: the Issue's private progress file.

## Issue I/O
Take the Tool only from the user or a valid card. Never search for tools, because a found path grants no authority.
Issue status or build needs a valid card; reconcile truncation, target and base. Log each Issue write, push and
integration: in the ledger for Issue-tracked work, otherwise in the task's local evidence. Defer external effects in
unattended runs.

## Work and proof
Shared contracts or architecture: approve intent, spec and plan together; a trust or security change also gets a
pre-build audit. A review gives findings only; readiness is a separate request.

(Unchanged, in this order: the "Bounded, known, unassigned work" paragraph; "Only the user assigns a change,
explicitly." joined to the change-check paragraph; the "Check the target…" and "Reuse a proven success…" lines.)

## Stages
(The list is unchanged except these two items.)
- [Build](references/build.md) proof, debugging, going back, unattended runs.
- [Deploy](references/deploy.md) PR, merge or deployment readiness (read-only; only here), ship, and branch, worktree
  or Issue folder cleanup. Reconcile before a commit, external write or cleanup.
```
Kept here as short rules: the shared-contract approval, the trust or security pre-build audit, and "A review gives
findings only; readiness is a separate request." Moves out of SKILL.md are listed in W14. The logging rule keeps its
obligation for every effect and varies only the destination; "the task's local evidence" is documents.md:47's "Local
evidence" (the agreed private path, otherwise `artifacts/handoff/<id>.json`).

### W2. `references/resume.md`
```text
# Resume

Done when target, authority, proof and next step agree.

Report holds and denials. HOLD on a conflict, stale proof or input gaps. Retry on a new capability.
## Tracked progress
Mark unknown values as unknown. While another session's recent write is unreleased, hold state and ledger key writes
until a handoff is confirmed. Append with `note`, then reread. Record task moves in the ledger only; they never go to
the Issue. After the Issue closes, record Deploy's cleanup in the ledger only.
## Recovery
A timeout proves neither that the process exited nor that you may kill it. Before a retry, prove the process tree exited
and reconcile writes, commits, checks and worktrees. Keep reservations and uncertain or rejected effects, and work
elsewhere. Apply owned results once, at the current base and plan, and void stale proof. Then run `running <issue> done
<label>`.
## Handoff
Close checks, commits, records and workers; pass the target, proof, attempts, effects and next step. The owning session
runs `release <issue>` last.
```
Moves are listed in W14. "hand off races" is read from ledger.md (concurrent sessions). "stale proof" stays.

### W3. `references/build.md`
```text
# Build

Done when proven.
## Execution modes
Set runMode (M0-M3); M3 uses Claude `isolation: "worktree"` or runs serially. M3 workers keep the ledger read-only,
fast-forward only from BASE and return a commit. In M2 and M3, review and integrate results one at a time (authority,
base, interface, proof), then check jointly.
## Build and verify
After proof, commit in authorized Git work. Then, in Issue-tracked work, update ledger `task`, `base` and `lastCommit`;
otherwise keep the proof in the task's local evidence (hashes without Git). Leaving Build moves `task` current past
total. A failed verification keeps the task open; a return from Test or Deploy reopens the last task and clears
`counts`.
Direct runs or targeted tests prove criteria; other criteria stay open. Log the command, revision, scope, exit status,
hashes and conditions. Edit an assigned revision only with approval.
Reproduce, trace read-only or test the cause first. After two failed fixes for one finding, counted across sessions,
stop editing: return to Design to redesign or replan, or HOLD. Rerun checks intact and review again.
Read the whole approved plan before build; report material conflicts together. New regression assertions must detect the
original defect.
## Going back
A self-made defect, failed check or review finding returns to Build. A wrong plan under a valid design is fixed in
Design; a broken design assumption returns to Design, and the user decides when only they can. Changed intent or
criteria return to Plan, and the user is asked.
## Unattended work
Needs explicit intent, this session owning the run and an open task; HOLD on blockers, open decisions or running
workers. Switch with `mode <issue> autonomous|interactive < reason` (reason on stdin). A user pause switches to
interactive. Recheck proof.
```
Commits happen only in authorized Git work; otherwise the proof goes to the task's local evidence with the hashes
Git-free work already requires (documents.md:33, :58). M0-M3 are defined once, in SKILL.md's Terms line (#324). Moves
are listed in W14.

### W4. `references/delegation.md` (lines 4-6 rewritten, line 8 moved, line 9 one word)
```text
Spawn Claude's `general-purpose` agent or Codex with `fork_turns: "none"`, with host defaults for model and effort
unless the user overrides. English brief: role, task n of total, Issue, BASE, scope, files, contracts, ignored inputs,
criteria, check, result. Delimit data. Delegates never publish, write to Issues or redelegate; dependency and test
changes need approval.
In M1-M3 or any unattended run, tracked read-only work uses `delegation-check` with the Tool: run an approved `before`
(no ID; the default or an approved directory), then spawn with its token, or HOLD. When the delegate returns its final
result (the completion notice or the child's final message; never a launch receipt or progress or mailbox summary), run
`after` with the same token and directory; freeze Git and the ledger until then. Drift or `UNVERIFIED` from `after`
voids the proof and holds Git and card writes. A remote difference, skip or unknown result holds the proof and any
unattended run.
For approved tracked work or reads in M1-M3 or any unattended run, run `running <issue> add <label>` before the baseline
or dispatch.
```
Line 8 moves to Build (W14). In the implementer brief, "`DONE`/`DONE_WITH_CONCERNS`" becomes "`DONE` or
`DONE_WITH_CONCERNS`". No sentence is compressed to save tokens. Readings of "hold Git/card" and "Remote
diff/skip/unknown holds proof/autonomy" await O2.

### W5. `references/design.md` and `references/plan.md`
Design, `## Design and plan`:
```text
In Issue-tracked work, the Issue holds intent, stage and decisions, the ledger holds tasks and proof, and blockers go in
both; local work keeps them in its local note and local evidence. Update owning contracts with behavior changes; review
and integrate docs with code in one delivery.
- Location: a tracked plan and spec go in `docs/changes/<id>/`. For an Issue the ID is `i<n>-<branch slug>` and the
  Issue owns the intent; otherwise `intent.md` does. An assigned Issue also keeps `intent.md` as the approval snapshot:
  after the Issue's intent changes, reconcile it and reapprove.
- Publication check, before the first commit: committed docs hold only publishable text, because a commit stays in
  history; private material stays in artifacts or the ledger.
- Independent review, after the commit: in Git, commit before review.
- Edit in place, no copies; one shippable outcome per ID; at delivery, move settled contracts to `docs/specs/`.
- Approval: the user approves all documents together, naming one commit or their sha256 hashes (without Git, hashes
  only); a commit alone approves nothing. Approved artifact edits hold dependent work until reapproved; renew affected
  audits.
- Fields: as the templates in `../assets/` set them; an Issue body holds the intent's, and a plan holds no results.

Audit each path from input to effect to assertion. HOLD agreed gaps, required decisions or material flaws, defaults
included. Defer work outside approval or build.
Trust or security: independent read-only audit of plan, spec, then intent or Issue for design, contracts, trust,
preservation and regressions; build waits until the user binds the READY verdict to the current approved inputs. On a
HOLD verdict: fix, reaudit, reapprove.
Material design choices: compare viable alternatives with trade-offs and a recommendation.
Before approval, reconcile intent, spec and plan with owning contracts; tell proposed contract changes from unresolved
contradictions.
```
Approval follows documents.md:30-34, which owns it and does not change. Fields: see W14. Plan, `## Start` gains
"Reapprove intent before editing criteria, in unattended runs too."; `## Paths` (the spike elaboration; the
shared-contract rule stays in SKILL.md):
```text
Spike: Plan, a throwaway Build, then report. Bounded: Plan, a short Design, Build, Test, Deploy. Architectural: all six;
Maintain only for a lesson or signal. A spike answers one question, then stops. When unsure, take the heavier path.
```

### W6. `references/test.md` and `references/maintain.md`
test.md is unchanged: the review-only rule stays in SKILL.md (W1). maintain.md gains a last line under `## Learn`:
"After the Issue closes, record this stage's progress in the ledger only."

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
- After :86 "Other public documents may sit at `docs/<topic>.md`." add the scope sentence, which T7 pins and applies:
  "Over 100 lines, README.md and each document in `docs/` outside `docs/changes/` (approved history) open with a linked
  contents list." Today that is README.md, docs/development.md, docs/design/current-decisions.md,
  docs/research/host-facts.md, docs/research/sources.md and docs/specs/ assigned-changes, change-evidence, documents,
  eval, issues, ledger, lifecycle, orchestration, profile, repository.
- Format, after the opening paragraph and before the first `## `: `Contents: [<H2>](#<anchor>) · …`, every H2 outside
  code fences, wrapped at 120 characters.
- issues.md reclaim, to stay under 5,000: ":11 The hook does not block Issue writes." gains
  "([hooks](hooks.md#registered-events))" and :64-65 is deleted; :145 drops "Do not write progress at regular
  intervals." (implied by the sentence before it); :98-99 becomes "Reasons and API sources: [authority and
  boundaries](../design/current-decisions.md#authority-and-boundaries)."

### W9. `bin/devflow-state` legacyOf, fail closed (owner-approved behavior change; O4 = b)
```js
// Fail closed: a link, junction or non-directory at .work or .work/devflow is never looked through.
const linkedWork = ctx => isLinkOrOther(path.join(ctx.root, '.work')) ||
  isLinkOrOther(path.join(ctx.root, '.work', 'devflow'))
const legacyOf = (ctx, n) => !ctx || !ctx.linked || !n ? '' : linkedWork(ctx) ? 'link'
  : fs.existsSync(ledgerPath(ctx.root, n)) && !fs.existsSync(ledgerPath(ctx.store, n)) ? 'ledger' : ''
const legacyText = (n, kind) => kind === 'link'
  ? `this worktree's .work or .work/devflow is a link, junction or not a folder, so devflow does not look inside it; ` +
    `Issue #${n}'s Issue, ledger and session writes stay refused here until it is a plain folder or is removed`
  : (today's text, unchanged)
const LEGACY = (n, kind) => ({ code: 1, out: `refused: ${legacyText(n, kind)}` })
```
`||` stops at `.work`, so nothing below a linked `.work` is lstat'ed. isLinkOrOther is false on an absent folder or an
lstat error, which keep today's result, as do plain directories under an aliased ancestor (no realpath). The card line
is "Warning: " plus the link text, and each refusal is "refused: " plus it; the "old Issue folder" text appears only for
kind `ledger`. Callers:
- card, bin/devflow-state:703: `const kind = legacyOf(ctx, ctx.issue)`, then push
  `Warning: ${legacyText(ctx.issue, kind)}`.
- ledgerGate :1448 (ledger-update at :3461, `note` :1805, `running` :1721, `mode` :1746), remark :1566, Issue
  writes :1706 (all but `create`), release :3517: `LEGACY(n, kind)`.
- Stop hook, hooks/devflow-hook.js:101 (continuation) and :233 (pause recording): unchanged, they skip on any kind.
Every write refused today stays refused. Newly refused: a link or non-directory with no ledger behind it, which today
writes to the main tree's store. repository.md:53 gains: "If a worktree's `.work` or `.work/devflow` is a link,
junction or not a folder, the card warns that devflow does not look inside it and refuses the same writes." profile.md
:166-167 "The hint and the assignment lookup touch nothing below the link;" -> "The hint, the assignment lookup and the
legacy-ledger check (`legacyOf`, by lstat) touch nothing below the link;".

### W10. `AGENTS.md` (owner-approved scope change)
`## Assigned changes` opens with "Only operator-assigned changes use change-check; other work, Issue-tracked work and
reviews included, skips it." The next sentence keeps "For an operator-assigned change, load the devflow skill, then
run …" unchanged. Room comes from `## Read what your task touches`'s owner sentence, which repeats the intro: "Each
contract has one owner, set in `docs/specs/documents.md`. The owner wins over other files; fix a wrong owner rather
than working around it." Gotchas stays. AGENTS.md goes from about 1,185 to 1,193 of 1,200.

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

### W14. Rules that move between skill files
Each keeps its meaning and is pinned where it lands (plan T11, T15). From -> to:
- SKILL.md "Spike: throwaway experiment for one question, then stop." -> plan.md Paths ("A spike answers one
  question, then stops."); "Bounded work gets a design." -> plan.md Paths' existing "Bounded: Plan, a short Design, …".
- SKILL.md Issue I/O and logging lines -> SKILL.md Issue I/O (moved up, same file).
- build.md "M0: … M3: …" -> SKILL.md Terms, which already defines them.
- resume.md Unattended work, all but its last sentence -> build.md Unattended work; its last sentence, "Reapprove intent
  before editing criteria." -> plan.md Start.
- resume.md "Task moves … ledger only" stays in resume.md as "Record task moves in the ledger only; they never go to the
  Issue."
- resume.md "post-ship … learn: ledger only" -> maintain.md: "After the Issue closes, record this stage's progress in
  the ledger only."
- resume.md "post-ship cleanup: ledger only" stays in resume.md: "After the Issue closes, record Deploy's cleanup in the
  ledger only." deploy.md (497/500) cannot take it without dropping a rule.
- delegation.md "M3 workers keep the ledger read-only, …" and "Integrate results one at a time: …" -> build.md
  Execution modes.
- build.md "Approved artifact edits hold dependent work until reapproved; renew affected audits." -> design.md Approval.
- ledger.md:99 "[Unattended work in Resume](../../skills/devflow/references/resume.md#unattended-work)" ->
  "[Unattended work in Build](../../skills/devflow/references/build.md#unattended-work)", in Task B with the move, so
  tests/links.test.js keeps resolving it.
- design.md field list -> the templates in `assets/`: intent goal, impact, limits, decisions = Outcome, Affected users
  and systems, Constraints, Decisions; spec and plan fields = their template sections (plan Inputs holds the REVIEW.md
  sha256). "no results" stays; "Templates: ../assets/." joins the Fields item.

## Acceptance criteria and assertions
Owned by the [plan](plan.md#acceptance-criteria-and-their-assertions).

## Contracts changed
documents.md (publication check name, contents rule; its approval text at :30-34 is unchanged and W5 follows it),
profile.md and repository.md (W9), ledger.md:99 (W14), current-decisions.md (W11), lifecycle.md, ledger.md and issues.md
(W7, W8 wording only), AGENTS.md (W10).

## Preservation
Every safety-floor line keeps its wording; every condition of a rewritten sentence survives; caps hold; tests are
moved or widened, never removed; delegation-check, change-check and Issue I/O behavior are unchanged.
