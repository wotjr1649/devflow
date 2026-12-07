# Document contract

This spec owns document location, size, format and writing rules. [Issues](issues.md) owns Issue bodies,
checkpoints and resume cards. [Ledger](ledger.md) owns the ledger. [Assigned changes](assigned-changes.md) owns
the assignment record and the lifetime of `docs/changes/<id>/`. Link to the owner for each rule.

Contents: [One source of truth per artifact](#one-source-of-truth-per-artifact) · [Project layout](#project-layout) ·
[Change folders](#change-folders) · [Memory tools](#memory-tools) · [Size budgets](#size-budgets) · [Naming](#naming) ·
[Reading, writing and caching](#reading-writing-and-caching) · [Text agents read](#text-agents-read) ·
[Skill descriptions](#skill-descriptions) · [Skill references](#skill-references)

The skill owns executor decisions, including stages, work modes, delegation, review, fixes and lessons.
Specs own tool, storage, hook, CI, packaging and evaluation contracts. Tests pin duplicated parser labels to
their spec. Specs may link to the skill. Plugin sessions cannot rely on repository docs. Resolve conflicts together.

## One source of truth per artifact

| Artifact | Holds | Location | Public | Lifetime |
|---|---|---|---|---|
| intent | problem, outcome, affected users and systems, constraints, open questions, acceptance criteria | top of the Issue body for Issue work, `intent.md` in the [change folder](#change-folders) otherwise | public for Issue work, follows the change folder otherwise | replaced only when the scope changes, after the user confirms |
| state block | stage, branch and PR, done and remaining, next action, blockers, latest checkpoint | block at the bottom of the Issue body | public | **overwritten** |
| checkpoint | changes, verification (run and not run), decisions, next | Issue comment | public | **append only** |
| ledger | stage, task progress, decisions and blockers, content an unattended run could not post ([keys](ledger.md#ledger-keys)) | `.work/devflow/i<issue>/ledger.json` ([main work tree](repository.md#issue-folder)) | private | until the Issue closes |
| product contracts | lasting rules code, tests and developers rely on, and the reasons for the skill's rules | `docs/specs/` | public | when a contract changes |
| current design decisions | current choices and reasons, alternatives not taken, conditions for revisiting | `docs/design/current-decisions.md` | public | updated in place when a choice changes |
| change specification | agreed scope and contracts for a cross-component change | `spec.md` in the change folder | follows the change folder | same as the plan |
| plan | files, order, risks, proof, per-task interfaces | `plan.md` in the change folder | follows the change folder | kept after delivery as history ([change lifetime](assigned-changes.md#change-lifetime)) |
| plan summary | four lines (files, order, risks, proof) and a link to the committed plan | PR body or checkpoint | public | permanent |
| prompt | only new instructions and the changed part of decisions | chat or `.work/prompts/` | private | one-off |
| handoff | state and checkpoints for Issue-tracked work; local progress, evidence and next action for local work | Issue; for local work `.work/devflow/<id>.md`, the assignment record and the PR; private evidence in `artifacts/handoff/` | follows the record's visibility | as needed; history stays in Git, checkpoints, ledger notes or private `artifacts/`, not in `artifacts/handoff/<id>.json` |
| evidence | raw logs, measurements, conversation and transcript exports | `artifacts/`, `.work/` | private; never committed to a public repository, which links a publishable summary instead | kept |
| lessons | where they go depends on their kind (the devflow [Maintain stage skill](../../skills/devflow-maintain/SKILL.md#learn)) | — | — | deleted from instructions once a test confirms them (the safety floor stays) |

Keep each fact in one place. Other places only link to it, except the test-pinned copies named at the top. For
cross-component work, the specification links to the intent and the plan to the specification; approve all three once.
For local work that needs all three documents, keep them together. Revise each document in place; Git keeps the history.
Make no version, final or backup copies. Approval names the documents and their commit, or their sha256 hashes (the only
form in Git-free work). An edit after approval needs approval of its diff; a verdict covers only the revision it names.
Keep check results and private evidence outside approved documents, even when an older plan asks for them inside; reject
a draft that asks the implementer to edit its own approved documents or to record results in them.

The devflow [Design stage skill](../../skills/devflow-design/SKILL.md#design-and-plan) owns approval gates:
each agreed criterion and distinct runtime path maps to a named assertion with its input, expected effect and check,
and agreed gaps, unresolved required decisions, a required audit without a current bound `READY` operator assignment,
or a material defect in anything submitted (proposed defaults included, labelled apart from open decisions) hold
approval, writes and checks. Assertions added during build and local notes do not clear a hold. Equivalent assertions
cover one path, items outside the agreement do not block approval, and optional audit recommendations need no
assignment. Explicit approval can bind identified, unchanged local documents with a historical pending label.
Reconcile already satisfied setup steps before repeating them.

Local evidence goes to the agreed private path, otherwise `artifacts/handoff/<id>.json`; assigned changes use the
[evidence contract](change-evidence.md). Record the executed command, exit status, complete check input set with hashes
and relevant execution conditions, written from the completed check's tool result; collecting hashes and writing the
receipt never rerun the check. Reuse a trusted success only while those inputs and conditions match; a missing or
incomplete record, a new input, a changed or unknown relevant condition, or an explicit rerun needs fresh proof for the
affected check. Agent and shell names are provenance: a direct invocation carries across hosts when the effective
executable, arguments, working directory and relevant runtime and environment match, and a shell-dependent command is
rechecked when changing the shell can affect it. A disposable scratch location's generated name is provenance unless
the assertions depend on it; establish its required access and filesystem properties in both runs, and recollect proof
when a path identity, filesystem property or access that affects the result drifts. Startup warnings and external trust
inputs are material when they can affect a check's output or network assertions. A report-only request grants no new
execution or probe permission. Git-free delivery uses the reviewed artifact hashes as approved inputs and verifies
them again before and after writing.

Update the topic in `docs/design/current-decisions.md` in place. Record the current choice, reason, alternatives and
conditions for revisiting. Link to the owning spec or skill for rules. Issues and Git hold the history.

Write to the Issue only at stage boundaries, decisions and blockers; task-level progress goes to the ledger. This cuts
public edits and gives content a place to stay when it cannot be posted, as in an unattended run. The ledger exists only
on its machine, so another machine continues only from the Issue's state block.

## Project layout

| Path | Holds |
|---|---|
| `AGENTS.md` | facts, commands, boundaries, and a `## Language` section naming the language of committed documents |
| `CLAUDE.md` | `@AGENTS.md` import, where Claude Code is used |
| `README.md` | what the project is, install and use |
| `REVIEW.md` | final-review passes, when the project has review rules |
| `.devflow.json` | machine profile ([profile](profile.md)) |
| `docs/design/` | `overview.md`, `current-decisions.md` |
| `docs/specs/<topic>.md` | lasting contracts, one flat file per topic |
| `docs/changes/<id>/` | `intent.md`, `spec.md`, `plan.md` and images they link |
| `docs/research/` | sourced external facts |
| `docs/incidents/<date>-<slug>.md` | incident reviews |
| `docs/development.md` | building, testing and releasing the project |
| `artifacts/` (untracked) | private evidence, `artifacts/handoff/<id>.json` |
| `.work/` (untracked) | `devflow/` records, `worktrees/<id>/`, private prompts in `prompts/` |

Other public documents may sit at `docs/<topic>.md`. Over 100 lines, README.md and each document in `docs/` outside
`docs/changes/` (approved history) open with a linked contents list. Paths are created when first needed. The Design stage skill's
`assets/` holds templates for intent, spec, plan and REVIEW.md, and
[layout advisories](assigned-changes.md#layout-advisories) name differences without holding work.

## Change folders

A change folder, `docs/changes/<id>/`, holds the documents of one change that needs a plan: `plan.md` whenever the change has a
plan, `spec.md` where a spec is required (shared contracts or architecture), and `intent.md` for work without an Issue.
Issue work uses the ID `i<issue>-<slug>` with the slug of its branch (`feat/12-resume-card` gives `i12-resume-card`),
and the Issue body owns its intent. An assigned change that is also Issue-tracked keeps `intent.md` only as the
approval snapshot `change-check` binds ([assigned changes](assigned-changes.md#assigned-change-directories)); after
the Issue's intent changes, reconcile the snapshot with it and approve it again before build. IDs use lowercase
letters, digits and hyphens ([naming](#naming)). In Git, commit the folder's documents before their first independent
review, so a pull request shows them and another machine resumes from them; Git-free work uses the same folder and
approves by sha256. Bounded work and spikes need no folder.

Committed change documents hold only publishable text: no local absolute paths, secrets, raw logs, private file
contents or private evidence. Run the publication check on the text before its first commit, because removing it later
does not remove it from Git history. Private material stays in `artifacts/` or the ledger, and a plan links it by
repository-relative path. A plan keeps commands, expected assertions and evidence links, never executed results or
measurements; those go to the checkpoint or the evidence record, so recording a result never edits an approved
document. Plans written before change folders stay in the ignored `docs/plans/` under their old names, and the resume
card still lists them.

devflow records progress and status in no committed file; a change folder holds no status file. Progress and next action go to the Issue state block, or for local work to the untracked, overwritten `.work/devflow/<id>.md`; approvals to the assignment record or the Issue checkpoint; evidence to `artifacts/handoff/<id>.json`; history to Git and checkpoints; the closing summary to the PR body (Git-free: the report to the user).

## Memory tools

Memory tools, including claude-mem and Claude auto memory, index Issues, Git, project instructions and other owning
records. Resolve conflicts against the original record. Devflow leaves memory indexing to those tools. Measure
material injected at startup alongside the resume card. Post publishable summaries only and keep private evidence in
approved local storage.

## Size budgets

| Document | Limit | When over |
|---|---|---|
| SKILL.md, skill reference or spec file | under 5,000 tokens; SKILL.md keeps its rules at the top | split by topic; move branch-specific skill content to `references/` |
| change intent, spec or plan in `docs/changes/<id>/` | under 5,000 tokens each, like a spec file | narrow or split a draft into separate IDs before approval; at the next delivery, move settled contracts to `docs/specs/` and give remaining outcomes their own IDs ([change lifetime](assigned-changes.md#change-lifetime), [re-baselining](assigned-changes.md#re-baselining-an-outgrown-change)); an approved document is not split mid-build, since edits void its approval |
| Devflow skill units | per file with frontmatter, `o200k_base`, LF: entry SKILL.md 1,000; Delegation 500; each stage skill 1,000; no total (units load separately) | remove duplication |
| skill description | at most two sentences: what it does, then when | narrow the scope |
| project AGENTS.md | one page (about 1,000 tokens) | move to situational pointers |
| state block | 15 lines | move old content to checkpoints |
| checkpoint | 10 lines | point to evidence by path |
| prompt | 500 tokens | keep only the changed part |
| resume card | under 1,000 tokens | [reduction order in issues](issues.md#budget-and-preserving-meaning) |

Why: the amount reattached after compaction is limited ([host-facts](../research/host-facts.md)), and text that is
always loaded costs every turn. The entry's cap leaves room for one terms line and safety-floor reasons, which a stage
file read alone needs.

## Naming

- Issue work: branch `<type>/<issue>-<slug>` with `docs/changes/i<issue>-<slug>/` (for example `feat/12-resume-card` with
  `docs/changes/i12-resume-card/`). A repository that pushes straight to the default branch still works Issue work on a
  local branch with this name for each unit of work, then fast-forwards the default branch and pushes when done. The
  resume card finds the Issue by branch name.
- Other work: branch `<type>/<slug>` with `docs/changes/<slug>/`. The slug has at most 80 characters, starts with a
  letter (so the Issue parser never reads it as a number) and is not `i<digits>` or `i<digits>-…`. Sequence numbers and
  dates collide across parallel branches, so IDs carry neither ([change folders](#change-folders)).
- Private files: `YYYY-MM-DD-i<issue>-<slug>-<kind>.md`, where `kind` is `prompt` or `handoff`; plans written before
  change folders also use `plan`
- Current design decisions: update the single `docs/design/current-decisions.md` by topic.

## Reading, writing and caching

- Resume a tracked change from the Issue body, the latest checkpoint from a writer, its change folder, and the relevant
  ledger and evidence. Read older or unrelated records only when the current evidence points to them.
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
  ([eval](eval.md#eval), [method](eval-method.md)).

## Skill references

- Each reference sits one level below its skill and is linked from SKILL.md with the situation that calls for it.
  Devflow groups procedures by playbook stage (Plan, Design, Build, Test, Deploy, Maintain) plus Resume, each an
  explicit-only stage skill, and one reference, Delegation, so a session reads the applicable section at each boundary.
  Only the entry's stage links leave a skill folder. Read the complete applicable section, including its exit and guards.
- A reference or stage file links no other. Across procedures, return to SKILL.md for the next applicable
  section so each read stays one level deep. Role text and delegation rules live together in Delegation.
- Templates sit in the Design stage skill's `assets/`; a session reads one only when it starts that document, so they
  count toward no cap ([layout](#project-layout)).
- Skill files link only inside their skill folder and cite no plugin spec, so a session needs no plugin document outside
  the skill to finish a step; specs may link to the skill. A test enforces this. The plugin's runtime parts are the
  exceptions the skill relies on: the card's `Tool:` (`bin/devflow-state`) and the hooks. The plugin ships no agent
  definitions; every role runs on a host's built-in agent with the role text in the brief (#157, #159).
- It starts with its done condition, so a partial read still knows when to stop. One over 100 lines starts with a
  contents list, so a partial read still sees every section.
- In-response checklists appear only in Plan's start step, Design's plan when it has five or more tasks, and Deploy's
  ship and cleanup steps; these long steps lose items without one. Quality-critical steps keep their check -> fix -> recheck loop either way.
- Rules that must survive compaction go at the start of SKILL.md, because compaction reattaches the start of each
  invoked skill body; a stage file read by path may not return, so the [card](issues.md#resume-card) names it.
