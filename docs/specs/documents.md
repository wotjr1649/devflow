# Document contract

This spec owns document location, size, format and writing rules. [Issues](issues.md) owns Issue bodies,
checkpoints and resume cards. [Ledger](ledger.md) owns the ledger. Link to the owner for each rule.

The skill owns executor decisions, including stages, work modes, delegation, review, fixes and lessons.
Specs own tool, storage, hook, CI, packaging and evaluation contracts. Tests pin duplicated parser labels to
their spec. Specs may link to the skill. Plugin sessions cannot rely on repository docs. Resolve conflicts together.

## One source of truth per artifact

| Artifact | Holds | Location | Public | Lifetime |
|---|---|---|---|---|
| intent | problem, outcome, affected users and systems, constraints, open questions, acceptance criteria | top of the Issue body for tracked work, task-folder `intent.md` otherwise | public when tracked, local otherwise | replaced only when the scope changes, after the user confirms |
| state block | stage, branch and PR, done and remaining, next action, blockers, latest checkpoint | block at the bottom of the Issue body | public | **overwritten** |
| checkpoint | changes, verification (run and not run), decisions, next | Issue comment | public | **append only** |
| ledger | stage, task progress, decisions and blockers, content an unattended run could not post ([keys](ledger.md#ledger-keys)) | `.work/devflow/i<issue>/ledger.json` ([main work tree](repository.md#issue-folder)) | private | until the Issue closes |
| product contracts | lasting rules code, tests and developers rely on, and the reasons for the skill's rules | `docs/specs/` | public | when a contract changes |
| current design decisions | current choices and reasons, alternatives not taken, conditions for revisiting | `docs/design/current-decisions.md` | public | updated in place when a choice changes |
| change specification | agreed scope and contracts for a cross-component change | `spec.md` beside the plan | follows the change's visibility | same as the plan |
| plan | files, order, risks, proof, per-task interfaces | `docs/plans/` for tracked work, task folder otherwise | private for Issue-tracked work, follows the change's visibility for shared records | until the Issue closes for tracked work, through delivery otherwise |
| plan summary | four lines: files, order, risks, proof | PR body or checkpoint | public | permanent |
| prompt | only new instructions and the changed part of decisions | chat or `docs/prompts/` | private | one-off |
| handoff | state and checkpoints for Issue-tracked work; local progress, evidence and next action for local work | Issue or existing project record; private evidence in `artifacts/handoff/` | follows the record's visibility | as needed |
| evidence | raw logs, measurements | `artifacts/`, `.work/` | private | kept |
| lessons | where they go depends on their kind (the devflow skill's [learn reference](../../skills/devflow/references/change.md#learn)) | — | — | deleted from instructions once a test confirms them (the safety floor stays) |

Keep each fact in one place. Other places only link to it, except the test-pinned copies named at the top.
For cross-component work, the specification links to the approved intent, and the plan links to the approved specification.
For local work that needs all three documents, keep them together. An operator assignment binds approval by hash.
Otherwise, explicit approval must identify the unchanged artifacts. Keep approved versions unchanged during work,
and put private evidence at a separate path.
Reject a draft that asks the implementer to edit its own approved documents or to record results in one of them.
Before approval, map each agreed criterion and distinct runtime path to a named assertion in the existing plan.
Specify the input or variant, the expected output or observable effect, and the check that proves it. Include exit,
error and preservation conditions when the agreement makes them relevant. Missing agreed coverage or unresolved
required decisions hold writes and checks until approved revision. Adding unplanned assertions during build cannot
clear the hold. For an agreed mandatory audit, use an operator assignment with `auditRequired` and a current bound
`READY` before building. A local note cannot clear this hold. Optional audit recommendations do not require assignment.
Label proposed defaults and open decisions separately. A material defect in any item submitted for approval,
including a proposed default, holds approval until corrected or explicitly excluded from both approval and implementation.
Equivalent assertions cover one path. Items outside the agreement
do not block approval. Explicit approval can bind identified, unchanged local documents with a historical pending label.
Reconcile already satisfied setup steps before repeating them.
Preserve approved documents when recording check results, including when an older plan asks for results inside it.
Use the agreed private evidence path. If the local plan names none, use `artifacts/handoff/<id>.json`.
For local evidence, record the executed command, exit status, complete check input set with hashes, and relevant
execution conditions. Compare a trusted success against those inputs before executing. A missing or incomplete
record, new check input, changed condition, or explicit rerun requires fresh proof for the affected check.
Treat agent and shell names as provenance. Reuse a direct invocation across hosts when the effective executable,
arguments, working directory and relevant runtime and environment match. Recheck shell-dependent commands when
changing the shell can affect execution.
Separate result dependencies from provenance. For disposable scratch, establish the required access and filesystem
properties in both runs. Its generated name or container directory is provenance if the assertions do not depend on it.
If a path identity, filesystem property or access affects the result, compare that condition and recollect proof on drift.
Unknown relevant conditions cannot support reuse. A report-only request grants no new execution or probe permissions.
Startup warnings and external trust inputs are material when they can affect a check's output or network assertions.
Write evidence from the completed check's tool result. Separate hash collection and receipt writes from the check;
neither operation reruns it.
For Git-free delivery, use the reviewed artifact hashes as the approved delivery inputs and verify them again before and after writing.

### Assigned change directories

Projects may use `docs/changes/<id>/` for local or Git-shared artifacts. Keep the existing Issue-led policy for
tracked private records. Declared current product contracts remain in `docs/specs/`; completed change directories
remain in place. An assigned workspace uses its own operator-supplied, untracked `.work/devflow/change.json`. The record contains
the change `id`, canonical absolute `root`, `git` identity (`common` directory and `branch`, or `null` for Git-free work),
`approvals` keyed by artifact kind with `by` and `sha256`, and `contracts` with relative `path` and `sha256`.

For a single-file revision, the operator sets `revision` to `intent`, `spec` or `plan`. The stage check permits only
the matching document stage and holds build until the operator clears the revision. Use the host's native edit
tool for that file. The operator reviews the diff before clearing the assignment. Approvals and audit verdicts live
in the assignment record, where an edited document invalidates matching evidence.

For work with declared contracts or operator-set `auditRequired: true`, the operator records an independent pre-build document audit as
`audit: { "by": "...", "verdict": "READY", "binding": "..." }` (or `HOLD`). The reviewer runs `change-check plan`
after a plan exists and reports the returned `auditBinding` and verdict to the operator. The binding covers the
three document hashes, the declared contracts and the explicit audit requirement. Set `auditRequired: true` for
architecture, complex plans or trust-boundary work even when there are no declared contracts. A recorded `HOLD` blocks
build even with a matching plan approval. Missing, invalid or stale required audit data also holds build.
Only an operator attaches a new verdict to the reviewed binding. Reaudit changed inputs before building.

Provide the exact trusted invocation in the handoff or project instructions that each participating session loads.
If Claude Code does not load the shared `AGENTS.md`, import it with `@AGENTS.md` in the project's `CLAUDE.md`.
Run approved commands separately when the host grants permission for individual commands. For status-only requests,
use `resume` without rerunning verification or opening work records. Report from the stage result, including its
`buildStatus` and optional `buildReason`. In a chained request, finish status before any authorized dependent review.
Stop only the dependent steps when a prerequisite holds. Follow document stage `next` to read Change before opening records.
Use the `plan` result for pre-build audit. Report a stage hold directly. When ready, review the returned records and
reuse their contents while they remain unchanged.

Projects that want the skill to load for these requests can add this scoped rule to their shared `AGENTS.md`:

> Use the development workflow skill for the status of assigned work or to check design approval before planning.
> Give routine answers directly.
> When a plan-only request hits an approval hold, report its reason without checking other stages or opening work
> documents.

The trusted `devflow-state change-check <stage> [id]` returns root-relative ready paths or a hold, and includes
`assignmentRoot` relative to a subdirectory launch. Start lists paths
and existing intent; design verifies intent, plan verifies intent and spec, and build, resume and review verify all
three. Ready build points to Resume before work records or edits. Status points to Resume before reporting the result,
and keeps work records for the next authorized stage. All stages check declared
contracts. An explicit change ID must match the assignment. For Git-free assignments with Git unavailable, the tool
checks the root and its ancestors for repository markers and refuses explicit Git directory overrides. Git checks the checkout
and branch without using its moving HEAD as the approval version. The operator establishes approval authority;
the command only checks consistency against that supplied record. For a repeated operational event, reuse its
assigned change ID and draft intent. A different event gets a separate assignment when follow-up is warranted.

#### Change lifetime

Keep the change ID while refining the same unfinished outcome. Revise the plan for an execution change, the spec
for a behavior change, or the intent for a goal or acceptance change. Update dependent artifacts only when affected.
Reapprove changed artifacts and renew any audit whose bound inputs changed before resuming build.

Give a distinct outcome that can ship independently, or new behavior after delivery, its own ID. Link a relevant
predecessor and its approved delivery revision or artifact hashes, and preserve the earlier decisions as history.
Plan from the current owning contract in `docs/specs/` and update it with the implementation in the same delivery
when behavior changes. Record approved requirements in their owning artifact and link the reviewed request as evidence.

For a defect that restores the current contract, identify the violated rule and regression check. Use a new change
when the repair needs a new decision, cross-component coordination, or separate approval. Handle a bounded repair
without those needs as routine work. Fix meaning-preserving typos and broken links in the owning document. If a
correction changes a delivered decision, link a separate correction to that record.

#### Evidence for an assigned change

Record actual checks and independent review when handing off an assigned change. The [evidence contract](change-evidence.md)
defines the record format, scope, and reuse rules.

Update the topic in `docs/design/current-decisions.md` in place. Record the current choice, reason, alternatives and
conditions for revisiting. Link to the owning spec or skill for rules. Issues and Git hold the history.

Write to the Issue only at stage boundaries, decisions and blockers; task-level progress goes to the ledger. This cuts
public edits and gives content a place to stay when it cannot be posted, as in an unattended run. The ledger exists only
on its machine, so another machine continues only from the Issue's state block.

## Memory tools

Memory tools, including claude-mem and Claude auto memory, index Issues, Git, project instructions and other owning
records. Resolve conflicts against the original record. Devflow leaves memory indexing to those tools. Measure
material injected at startup alongside the resume card. Post publishable summaries only and keep private evidence in
approved local storage.

## Size budgets

| Document | Limit | When over |
|---|---|---|
| SKILL.md | under 5,000 tokens, rules to keep at the top | move branch-specific content to `references/` |
| skill reference | under 5,000 tokens | split further |
| Devflow SKILL.md and its three references combined | at most 2,000 `o200k_base` tokens, counted per file with LF line endings | remove duplication |
| skill description | at most two sentences: what it does, then when | narrow the scope |
| project AGENTS.md | one page (about 1,000 tokens) | move to situational pointers |
| spec file | under 5,000 tokens | split by topic |
| state block | 15 lines | move old content to checkpoints |
| checkpoint | 10 lines | point to evidence by path |
| prompt | 500 tokens | keep only the changed part |
| resume card | under 1,000 tokens | [reduction order in issues](issues.md#budget-and-preserving-meaning) |

Why: the amount reattached after compaction is limited ([host-facts](../research/host-facts.md)), and text that is
always loaded costs every turn.

## Naming

- Branches: `<type>/<issue>-<slug>` (for example `feat/12-resume-card`). A repository that pushes straight to the
  default branch still works on a local branch with this name for each unit of work, then fast-forwards the default
  branch and pushes when done. The resume card finds the Issue by branch name.
- Private files: `YYYY-MM-DD-i<issue>-<slug>-<kind>.md`, where `kind` is `prompt`, `plan` or `handoff`
- Current design decisions: update the single `docs/design/current-decisions.md` by topic.

## Reading, writing and caching

- Resume a tracked change from the Issue body, the latest checkpoint from a writer, and the relevant ledger, plan and
  evidence. Read older or unrelated records only when the current evidence points to them.
- Subagents read large documents or many files and return only a summary.
- Link to Issue content from prompts and handoffs so each later session can read the owning record once.
- Keep dates and progress out of shared instructions, skill invocation metadata and reusable hook guidance.
  Record them in work artifacts; variable text goes stale and gives a repeated request less reusable context.
- At handoff, record evidence and the next action. For tracked work, finish the [ledger handoff](ledger.md#concurrent-sessions)
  before switching sessions. The next session uses the valid Issue card or the approved local records for its path.
  After compaction, confirm the stage and reread the needed section and records.

## Text agents read

Applies to AGENTS.md, SKILL.md, agent prompts, hook messages and delegation briefs.

1. Give a reason with each instruction. Models generalize from reasons. Write output formats as "do this".
2. Do not use emphasis such as MUST, CRITICAL or EXTREMELY. In recent models it causes overtriggering and early
   stopping. The exception is the safety floor. The floor keeps its prohibition wording as is.
   Boundary wording (conditions to ask or stop) states the effect it prevents and how far work may continue outside it.
   Even without emphasis words, a boundary meant to restrain an older model can stop a newer one more than needed, so
   review it when changing model family or version. This review does not remove the floor or widen authority.
3. Do not instruct what models do by default: urging tests, "think carefully", "write your reasoning in the response"
   (this causes refusals).
4. When pointing to a document, attach the situation: "When changing X, read Y." Do not make always-read-first lists.
5. Write the completion conditions first: acceptance criteria, verification command, an example of healthy output.
6. Do not restate facts one can see directly, such as directory structure, configuration files or script usage.
7. Two model families read it. Mark host-specific features and keep them apart.
8. Measurements and change history go in Issue checkpoints and git. Instruction documents hold only rules in effect now.
9. Committed text is written in English: instructions, skills, references, specs, design, research, plans, commit
   messages, test messages, hook output. The same content takes fewer input tokens and reads the same on both hosts.
   Issues, checkpoints, PR bodies and reports to the owner are written in Korean. Korean literals the Issue protocol
   parses and user prompts the eval simulates stay as they are.
10. Use tests and CI for verifiable effects and instructions or review for judgment. The assignment gate, scoped
    revision hook and CLI write rules enforce their documented boundaries. Host permissions govern other surfaces.
    Remove duplicated instructions when a test proves the rule; retain the safety floor.
    [Why](../design/current-decisions.md#instructions-and-protections) · [Hook contract](hooks.md)

## Skill descriptions

- Say what the skill does and when to use it, in the third person, in at most two sentences, naming the trigger
  situations concretely. The host picks a skill from its description alone, and with many skills it truncates or drops
  long ones.
- Name no other skill, so changing one skill does not change another's contract
  ([independent skills](../design/current-decisions.md#independent-skills)).
- Keep its scope from overlapping other skills. Overlap calls the wrong skill.
- After a change, you can run the trigger eval with prompts that should and should not invoke it
  ([eval](eval.md#eval)).

## Skill references

- Each reference sits one level below its skill and is linked from SKILL.md with the situation that calls for it.
  Devflow groups procedures in Change, Resume and Delivery so a session reads the applicable section at each
  boundary. Read the complete applicable section, including its exit and guards.
- A reference links no other reference. When a request spans procedures, return to SKILL.md for the next applicable
  section so each read stays one level deep. Role text and delegation live together in Change.
- Skill files link only inside the skill folder and cite no plugin spec, so a session needs no plugin document outside
  the skill to finish a step; specs may link to the skill. A test enforces this. The plugin's runtime parts are the
  exceptions the skill relies on: the card's `Tool:` (`bin/devflow-state`) and the hooks. The plugin ships no agent
  definitions; every role runs on a host's built-in agent with the role text in the brief (#157, #159).
- It starts with its done condition, so a partial read still knows when to stop. One over 100 lines starts with a
  contents list, so a partial read still sees every section.
- In-response checklists appear only in start, ship, cleanup, and plan when it has five or more tasks; these long
  stages lose steps without one. Quality-critical steps keep their check -> fix -> recheck loop either way.
- Rules that must survive compaction go at the start of SKILL.md, because compaction reattaches only the start of an
  invoked skill body and no reference.
