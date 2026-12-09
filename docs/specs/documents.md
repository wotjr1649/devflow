# Document contract

This spec owns document location, size and format. [Agent text](skills.md) owns how text agents read is written.
[Issues](issues.md) owns Issue bodies and checkpoints, [cards](cards.md) the resume card. [Ledger](ledger.md) owns the ledger. [Assigned changes](assigned-changes.md) owns
the assignment record and the lifetime of `docs/changes/<id>/`. Link to the owner for each rule.

Contents: [One source of truth per artifact](#one-source-of-truth-per-artifact) · [Project layout](#project-layout) ·
[Change folders](#change-folders) · [Memory tools](#memory-tools) · [Size budgets](#size-budgets) · [Naming](#naming) ·
[Reading, writing and caching](#reading-writing-and-caching)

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

Memory tools, such as a host's auto memory or an MCP memory server, index Issues, Git, project instructions and other owning
records. Resolve conflicts against the original record. Devflow leaves memory indexing to those tools. Measure
material injected at startup alongside the resume card. Post publishable summaries only and keep private evidence in
approved local storage.

## Size budgets

| Document | Limit | When over |
|---|---|---|
| SKILL.md, skill reference or spec file | under 5,000 tokens; SKILL.md keeps its rules at the top | split by topic; move branch-specific skill content to `references/` |
| change intent, spec or plan in `docs/changes/<id>/` | under 5,000 tokens each, like a spec file | narrow or split a draft into separate IDs before approval; at the next delivery, move settled contracts to `docs/specs/` and give remaining outcomes their own IDs ([change lifetime](assigned-changes.md#change-lifetime), [re-baselining](assigned-changes.md#re-baselining-an-outgrown-change)); an approved document is not split mid-build, since edits void its approval |
| Devflow skill units | `o200k_base` per file with frontmatter: entry SKILL.md 749; Delegation 377; Assigned changes 160; Plan 340; Design 567; Build 521; Test 392; Deploy 617; Maintain 218; Resume 308. Routes (50 per read after the entry): Issue Build 1,490; Resume 1,277; assigned Design 1,536. All skill descriptions together 499 | remove duplication |
| skill description | at most two sentences: what it does, then when | narrow the scope |
| project AGENTS.md | 813 `o200k_base` tokens; no dated or versioned text | move to situational pointers |
| state block | 15 lines | move old content to checkpoints |
| checkpoint | 10 lines | point to evidence by path |
| prompt | 500 tokens | keep only the changed part |
| resume card | under 1,000 tokens | [reduction order in cards](cards.md#budget-and-preserving-meaning) |

Why: the amount reattached after compaction is limited ([host-facts](../research/host-facts.md)), and text that is
always loaded costs every turn.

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
