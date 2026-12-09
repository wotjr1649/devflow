# Current design decisions

This document holds the current choices and their reasons, the alternatives not taken, and the conditions for revisiting
them. The linked specs and the devflow skill own the rules, split as
[documents](../specs/skills.md) sets, and take precedence over this document.

Contents: [Single source](#single-source) · [State and resume](#state-and-resume) ·
[Execution and delegation](#execution-and-delegation) · [Entry points and stages](#entry-points-and-stages) ·
[Independent skills](#independent-skills) · [Change documents](#change-documents) ·
[Project layout and profile](#project-layout-and-profile) ·
[Verification and integration](#verification-and-integration) · [Authority and boundaries](#authority-and-boundaries) ·
[Instructions and protections](#instructions-and-protections) ·
[Playbook practices not adopted](#playbook-practices-not-adopted) · [Stage practices](#stage-practices) ·
[Eval lite](#eval-lite) · [Distribution and sources](#distribution-and-sources)

## Single source

**Choice and reason.** The repository root is the single source of the plugin for both hosts, and project instructions
live in one AGENTS.md. When copies and instruction loaders diverge, the same change lands on only one side. Skill and
hook definitions, entry points, policies and effects are shared, while host-specific packaging metadata is kept apart.
[repository](../specs/repository.md) sets the layout, [host-facts](../research/host-facts.md) the observed scope of
instruction loading, and [hooks](../specs/packaging.md#manifests) the commonality, session attribution and
verification conditions of hooks and what is currently unmet. Sharing files alone is not taken to mean that the two
hosts have the same execution effects.

**Alternatives.** Per-host repositories and copies of project instructions are not taken because of the sync burden. A
separate plugin subfolder only adds paths while there is one plugin to ship.

**Revisit when.** Review when there are several plugins or the shipped size becomes a problem, or when a host's support
for instruction loading or packaging changes.

## State and resume

**Choice and reason.** Tracked work resumes across machines and hosts from the Issue. Its local ledger holds task
progress and private content. Local work resumes from the identified change artifacts and evidence. Avoid copying the
same facts into prompts and handoffs so the next session can read the owning record. Memory tools are a search layer.
[Issue contract](../specs/workflow.md#issues-pull-requests-and-evidence), [ledger](../specs/workflow.md#no-work-memory) and [documents](../specs/skills.md) own the rules.
The resume card protects the next action, blockers, warnings and recovery means, and a truncated display is not treated
as complete state.
Handoff is done explicitly while the session knows itself, and SessionEnd is a secondary path.
[Concurrent sessions](../specs/repository.md#project-files) sets the release order, and [hooks](../specs/workflow.md#session-start) sets the scope
and limits of events, input reading and safe file reading.

**Alternatives.** Local files alone cannot be continued on another machine, and writing all task progress to the Issue
enlarges public edits and the input surface.
Guessing that the most recent writer is the previous session and clearing it is not taken, because it can release
another session that is in use.

**Revisit when.** Review when needed information is repeatedly missing when continuing across machines, or when a host
guarantees the previous session's identifier and its end.

## Execution and delegation

**Choice and reason.** The main session owns decisions, Issue and ledger writes, and integration. Subagents serve
context protection and independent verification, or edit the files assigned in an approved implementation brief.
Implementation is delegated when there is a reason to protect the main session's context, such as workload or an
unattended run, and parallel writes are used only when files do not overlap and interfaces are fixed. The devflow
skill's Execution modes set the conditions per mode ([why](../specs/workflow.md#delegation-and-models)). The host supplies
model and effort defaults unless the user gives a supported override. A scoped brief and independent evidence carry
across model changes. Past model comparisons are recorded in [host-facts](../research/host-facts.md).
The plugin ships no agent definitions (#159): every role runs on the host's built-in agent with its role text in the
brief. The owner accepted the loss of the controls only a Claude definition gave (read-only tools, `maxTurns`, the spawn
ban, the `BLOCKED` floor, a `devflow:<role>` name other plugins could match) because a 30-run comparison found no
difference in findings or integrity against `general-purpose`, a spike without definitions passed review, verification
and implementation cases with injected and hidden side effects on both hosts, and Codex never had these limits.
Role limits hold by instruction. In M1 and above and in unattended runs, `devflow-state delegation-check` before and
after every explorer and reviewer is a tripwire for the effects it can see, not isolation (#163);
[orchestration](../specs/workflow.md#delegation-and-models) owns how it reads state and why `after` runs no git, and the
[release smoke checklist](../development.md#release-smoke-checklist) its platform handling. The owner accepted
what it does not see: host configuration, the plugin installation and the runtimes it starts, same-user races, mounts
that look local, review activity GitHub does not timestamp, edits to existing Issues and PRs, repository settings,
network traffic, posts in other repositories, effects after the check, and an implementer's nested agents.
[Orchestration](../specs/workflow.md#delegation-and-models) keeps the reasons for execution modes, per-host support, authority to choose
models and the isolation limits of reporting roles. Workflows are run directly outside devflow.

**Alternatives.** Always delegating raises the cost of new contexts and reports, and the main session always doing the
work lets large explorations take up its context.
Adding definitions for every role or enforcing routes with hooks is not taken until the need is confirmed.
Pinning the after-check's git arguments in the skill text was not taken: git still reads planted config and includes
before it reports, and a model can drift from exact arguments (#163).
Keeping the definitions as shells keeps those limits but a second delegation path on Claude Code, with its fallback
report and redo route, for controls the comparison did not show to matter. Passing the subagent a path
to its role text instead of the text would shrink briefs but put the role text below the brief, beside tool output.

**Revisit when.** Revisit routing when independent evidence confirms recurring gaps in a role or when the host cannot
honour an explicit override. Revisit whether to add Workflows to the execution modes when they are used repeatedly within devflow cycles
and their results need to be recorded in the ledger. Revisit agent definitions when an after-check finds a delegated
agent's change or outside effect, when an unattended implementer runs away within one task, or when a call or spawn can
set tool limits.

## Entry points and stages

**Choice and reason.** One lifecycle skill, `devflow`, routes configured Issue work and consequential local changes
and handoffs, including projects without Git.
SKILL.md links one stage file per playbook stage (Plan, Design, Build, Test, Deploy, Maintain) plus Resume, and the
Delegation reference, directly (#317). Since #348 each stage file is an explicit-only stage skill,
`skills/devflow-<stage>/SKILL.md`: the user can run it as a command, and the entry reads it by path. Since #331 each stage is stored under its own name, so records, cards and routing use one vocabulary;
#333 removed the read aliases for the old values once no open record or authorized command named them. Ordinary standalone edits follow the project's normal workflow.
The implementation plan stays in Design, although the playbook starts Build with plan mode: the user approves intent,
spec and plan together before any build, so the plan is part of the approved design rather than the first build step.
Review maps to Test, although the playbook places AI review of pull requests under Deploy: devflow's independent
review is the check that judges a change against its criteria before delivery, which is what the playbook's Test
stage is for. The Test practices a session applies to its own work (a feedback loop, a failing regression assertion
first, proof before done) sit in Build and Delegation, where that work runs, and Deploy keeps readiness and
integration, which consume the review's result.
One description decides invocation, so no two lifecycle descriptions compete for the same request. Each stage file is
one level from SKILL.md and finishes its procedure without reading another, so no step depends on a second hop. After
compaction a host reattaches the start of each invoked skill body, so the router puts scope, Issue I/O and the stop
conditions first; a stage file read by path returns only among the recently read files, so the card names it.
Explicit-only stage skills (#348) remove what #317 and #337 rejected stage skills for: no stage description competes
(Claude keeps a disabled skill's description out of context, Codex skips implicit selection) and the model never picks
a stage by name. Each stage owns its procedure, budget, tests and evals in one folder, so a stage change stays there,
and a directly invoked stage loads as a skill body, which compaction reattaches. Its first line makes it load the entry
first, which the #348 probe confirmed.
The devflow skill sets routing, stages per path and going back ([why](../specs/workflow.md)), and
[documents](../specs/skills.md) sets document size and progressive reading.

**Alternatives.** Keeping the start, review and cleanup skills as thin wrappers around the router keeps their
descriptions overlapping. Nested references break the one-level rule. Separate integration and completion references
linked from SKILL.md are not taken because ship needs both every time. Inlining the design and security perspective
text in each stage file duplicates it across stages, while the agent that applies a perspective reads its own
body anyway.
Applying the same stages to every path raises the cost of small changes.
Six stage skills under the `devflow` entry would add slash commands and keep an invoked stage body through compaction,
but seven descriptions compete for routing, a directly invoked stage skips the entry's safety rules, and older
installations and cards would name skills they lack (#317 review).
[#337](https://github.com/wotjr1649/devflow/issues/337) built a related variant, the entry plus seven stage and
Delegation skills, each with a guard, and a card line that reloads both skills after compaction, and compared it with
this layout carrying the same wording, on both hosts with a crowded listing. Stage selection and Claude's recovery
after compaction improved, but Claude's trigger rate stayed under 80%, Claude loaded a directly named stage skill
before the entry in most runs, Codex exceeded the 10% false-positive limit and lost several behavior cases this layout
passed, so it was not adopted.
Six stage skills without an entry repeat the safety
rules six times and leave resume and handoff without a home.
Thin command wrappers that point into the entry's references give the same commands with less churn but keep every
procedure in one skill; the owner chose per-stage folders (#348, 2026-12-07).

**Revisit when.** Review when requests are repeatedly routed to the wrong stage, when the router outgrows its size
budget or the stop conditions no longer fit its start, when stage cost exceeds results, or when a host's skill loading
or compaction behavior changes. Fall back to thin wrappers when a host asks permission to read a sibling skill folder
or direct invocation stops loading the entry first. Let the entry invoke stage skills when a host offers unlisted,
model-invocable skills, and add doctor frontmatter checks if a hand-copied or mixed installation turns up.

## Independent skills

**Choice and reason.** Decision interviews, prompt writing and auditing, and agent instruction design are handled by
independent skills shipped with the plugin
(list in [overview](overview.md#components)). Lifecycle references and specs do not invoke or point to these skills and state
the needed actions directly, and the skill bodies mention neither devflow nor each other. This keeps them usable as they are in
repositories without `.devflow.json`, and changing one side does not change the other side's contract. Devflow-specific
handoff rules are owned by [sessions](../specs/workflow.md#no-work-memory).
The host selects them by description; the hooks do not cue them. Dispatching a brief still needs explicit authority,
and the session's handoff rules apply when the brief transfers active work.

Prompt auditing is part of `write-prompts` (#325). As a separate skill it defined the PASS that `write-prompts`
required without being named there, kept pass counts with no stated store, so a fresh session could not tell a first
audit from lost history, and let an author pass its own brief. One skill now defines the verdicts where they are used,
keeps the cycle in a record beside a saved draft or in the conversation for inline text, and takes a PASS that delegates
write authority only from a reviewer other than the author, recorded so a later session can check it. The two-pass cap
stops audit-revise loops, so a new cycle starts without the user only when nothing suggests earlier audits, and an
exhausted cycle stops for the user. Trigger cases assert which sibling fires at the boundary between task prompts and
host-loaded instructions.

**Alternatives.** A separate repository or global installation would need host configuration changes and could not be
measured with the repository's trigger eval.
Having the lifecycle invoke them by name ties both sides to each other's changes.
Keeping `audit-prompts` separate with a stated record and a named dependency kept two descriptions competing for the
same requests, which needed repeated routing fixes, and put one skill's verdicts inside another's contract.

**Revisit when.** Review when these skills are repeatedly invoked wrongly during lifecycle stages or overlap with the
router, when the independent skills need to ship outside devflow, or when prompt writing and auditing need different
triggers often enough to split them again.

## Change documents

**Choice and reason.** Each change document is one file revised in place, and version control keeps its history.
Approval names the commit that holds the documents (or their per-file sha256 hashes), so a revision becomes stale
until its own approval is recorded.
Intent, spec and plan are approved once, together; the tool no longer gates them in sequence, and a pre-build audit
is required only for trust or security boundary work, where an independent reading pays for its cost.
Earlier wording asked to keep approved versions unchanged, and with per-file hashes every edit needed a manual rebind,
which led to version-named copies that were hard to manage. [documents](../specs/skills.md) owns the rules.

One change ID holds one independently shippable outcome, and each change document keeps the spec-file budget: an ID
that collects milestones grows its documents and logs without bound and leaves the current contract scattered
across history instead of in `docs/specs/`. The AI-native SDLC playbook also treats intent, spec and plan per change
and returns later findings as a new intent.

`change-check` reports oversized documents and extra text files in a change directory as `advisories`, and layout
deviations beside them, and never holds on them: a hold would stop projects mid-build, where an approved document must not be split, and the
re-baselining steps need an operator anyway. It does not
detect several milestones in one ID, because plans name and tabulate milestones in no consistent form; the size advice
points to separate IDs instead.

Tracked work keeps its plan, and its spec where one is required, in one committed change folder per change
([documents](../specs/workflow.md#stages-and-artifacts)). Issue work names it `i<issue>-<slug>` after its branch, so the
Issue, the branch and the folder lead to each other. A pull request then shows the documents beside the diff, an
approval binds a commit that holds them, and another machine resumes from them, as the AI-native SDLC playbook asks of
every stage's artifact. The Issue body stays the intent of Issue work: it is public, keeps its edit history, is
written through the Issue `intent` command and is what the resume card reads, and a copy in the folder would need
its own approval and could drift from it. Work without an Issue keeps `intent.md` in the folder; Git-free work uses
the same folder and sha256 approvals. Committed documents hold only publishable text, reviewed before their first
commit, and private material stays in `artifacts/` or the ledger. An assigned change that is also Issue-tracked keeps
`intent.md` as the approval snapshot `change-check` binds, because the check reads no Issue; the Issue still owns the
intent, and an Issue intent change means reconciling and reapproving the snapshot.

**Alternatives.** Per-file sha256 approvals stay valid in Git, where commit approval is the default, and are the only
form in Git-free work. Approval through the PR review alone is not
taken because shared-contract work keeps a checkpoint before build.
Keeping Issue-tracked plans in the ignored `docs/plans/`, the earlier rule, kept them from reviewers and other
machines and left "commit before review" out of reach for them. An `intent.md` in the folder for Issue work too would
give every change the playbook's full file set and let one commit approval cover the intent, but it costs a second
copy of the Issue's intent, kept in step by hand and approved again after every `intent` edit, or a stale intent
that reviewers read as current.

**Revisit when.** Review when Git-free assignments become common, a host offers its own document approval record, or a
shared-contract change ships a defect that a sequential approval or audit would have caught. Move Issue intent into
the folder when an approval must bind the intent to a commit, or when Issue edits change approved intent unnoticed.
Make the advisories a hold, or add milestone detection, if a re-baselined project's `change-check` still reports advisories after its next
delivery.

## Project layout and profile

**Choice and reason.** One layout and one change-ID rule, owned by [documents](../specs/repository.md#project-files), give an
adopting repository the same paths for intent, spec, plan and review rules, with templates in the Design stage skill's `assets/`. Templates
sit in `assets/` because they count toward no token cap, and the Design stage skill keeps its list and
only points to them, so the #323 contract holds. Local work names its change after its branch slug, with no sequence
number or date, because parallel branches collide on numbers and the Issue number is already unique; a slug that starts
with a letter cannot be read as an Issue number. Progress and status live in no committed file: a status file in a change
folder drifts from the Issue state block and the ledger, and from checkpoints and Git, which already hold every part of it.
The layout is advice, not a gate: `change-check` and doctor name deviations, never hold, and cap their reads and filter
entry names, so a hostile folder cannot cost time or inject text.

Every adopting repository has `.devflow.json`, written only by `devflow-state init` when the user asks. Hooks write no
repository content, and the SessionStart card decides Issue tracking at run time from the branch and origin, so no stored
switch can go stale. `init` detects values from fixed files and runs nothing it finds; CI YAML is not parsed for `verify`
because no YAML parser is available and guessing a run step is not deterministic. Claude Code's Setup event fires only on
explicit CI or script launches ([host facts](../research/host-facts.md)), so it cannot write the profile.

**Alternatives.** A stored tracking switch, a hook that writes the profile in every project, local tracking for Stop, pause
and Issue commands (it would change their branch binding), a layout line on every card (it costs tokens at each startup),
checks on root folders such as `spec/`, `changes/` or `adr/` (in code repositories they are often tests, changelog
fragments or modules), `<pm> test` and `pull_request_target` as detection results (`bun test` starts Bun's runner, and
`pull_request_target` does not test the merge commit), numbered or dated local IDs, and renaming `docs/policies.md`
(both manifests pin its URL, so that is a release change) are not taken.

**Revisit when.** Review when a host offers a trusted per-project setup event, when adopters report layout advisories as
noise, or when detection needs a CI format `init` cannot read.

## Verification and integration

**Choice and reason.** Acceptance criteria are proven by real execution, and review separately checks defects and
evidence.
Even small changes are judged by meaning rather than file extension or line count. Review reports are short prose, and
re-review is narrowed to fixes that changed behavior or permissions.
The devflow Test stage skill owns the scope of checks and review ([why](../specs/safety.md#reviews-audits-and-checks)).
devflow itself links the reviewed SHA to CI and the integration record through PRs, server protection and merge commits.
CI must be evidence that the revision the event requires was actually checked, and it does not replace per-criterion
execution evidence or independent review.
[repository](../specs/repository.md#integration-and-ci) and [check evidence](../specs/workflow.md#issues-pull-requests-and-evidence) set the conditions
for widening or substituting local checks, independent review including M0, CI on the latest PR merge
result, the recheck right before integration, and the post-integration check.
Delivery does not rely on host-native delivery features such as Claude Code's `/ship` and `/steward`, review
commands, or host command guards and rules ([host facts](../research/host-facts.md)). They start only when the user
types them or configures the host, and they differ between the hosts, so relying on them would make the hosts behave
differently. Delivery rules stay in the skill, `devflow-state` and GitHub server protection, which both hosts share.
Devflow's own main ruleset requires zero approvals
([server protection](../specs/repository.md#server-protection-of-main)): the repository has one operator, so a required approval would mean the author approving their own pull request or
a bypass actor. The writer and the judge still differ, because an independent review agent's evidence is recorded in
the PR, and a merge needs its own user request ([lifecycle](../specs/workflow.md#stage-determination)), so a human authorizes
each integration.
Cleanup defaults to non-destructive Git forms. Force, `-D`, reset, clean and prune can be needed to discard
confirmed-disposable work, so they are not banned outright; they run only after the user approves a list of what they
destroy, and a refusal or lock stops cleanup instead of escalating.

**Alternatives.** A structured report CLI is not added without evidence that the cost of the report format leads to
fewer defects.
Updating main through local gates alone does not replace server protection. Squash and rebase do not fit preserving the
reviewed commit SHA. A required code-owner approval, as the playbook recommends, needs a second human.
An absolute ban on destructive Git forms leaves no path for approved discards, and host deny rules match only command
prefixes, one host at a time.

**Revisit when.** Review when the prose format itself is confirmed as the cause of repeated defects, when review findings
at the same spot recur, when the link between CI evidence, reviewed revision and integration method must change, or
when the repository gains a second maintainer who can approve. Do
not bypass the rules or server protection first.

## Authority and boundaries

**Choice and reason.** The sources of authority are limited to user requests and instructions the user approved. Asking
again for the same authority or stopping all work on a blocker makes a person wait outside the gates too, and letting
files, Issues or tool output create authority becomes an injection path.
The product's supported scope is separated from user authority, and comments, checkpoints and relation additions are
kept distinct to prevent state contamination.
Being a linked worktree alone does not pass on another Issue's state or writes.
In unattended stretches, Issue posting, push and integration are deferred ([unattended
runs](../specs/safety.md#authority)), and `devflow-state` refuses Issue writes. This is the behavior of the CLI path, not
a boundary that blocks direct posting.
[issues](../specs/safety.md#shared-external-text) owns targets and filters, [credentials](../specs/safety.md#credentials) the
authentication and OS isolation premises, [ledger](../specs/workflow.md#no-work-memory) unattended runs, worktrees, delegation shutdown
and checking partial effects, and the devflow skill blocker handling ([why](../specs/workflow.md#going-back-and-follow-up)). There is no credential
boundary between the same OS user's shell and child CLIs, and it is not called a boundary until the isolation premises
are met. The `sub-issue` command's API sources are [GraphQL Issues](https://docs.github.com/en/graphql/reference/issues)
and [REST sub-issues](https://docs.github.com/en/rest/issues/sub-issues).

**Alternatives.** Copying an individual's standing permissions into product defaults, or using values in the work folder
or session names as permission, is not taken.
Separating only authentication environment variables or configuration folders is not a boundary either while other
readable credentials remain.

**Revisit when.** Review when a needed external effect or target goes beyond existing authority, when a host provides a
means that actually isolates credentials and execution, or when the trust boundary of delegation attribution or posting
targets changes. Revisiting this decision is not authority to skip protections or required checks.

## Instructions and protections

**Choice and reason.** Development judgment is handled by short instructions and review, and effects a test can decide
are checked by tests and CI.
Hooks handle resume, scoped document revision, owner pauses, unattended continuation and session release. The skill,
not a hook, chooses stages and references from the request.
[Hooks](../specs/workflow.md#session-start) defines those limits and real host evidence. [Ledger](../specs/safety.md#authority) sets
continuation conditions. The Issue CLI applies its public filter and unattended write refusal to its own commands.
Direct posting is not read as a security boundary that hooks block. Review checks test changes, and the safety floor
stays in the instructions.
[agent text](../specs/skills.md#text-agents-read) owns instruction writing rules, and
the devflow Maintain stage skill the placement of lessons ([why](../specs/workflow.md#no-work-memory)). The trigger eval is an optional tool of
[eval](../specs/eval.md).

**Alternatives.** Enforcing every action through shell command parsing, posting blocks and test file locks costs a lot in
chasing bypass forms and does not replace OS isolation either.
Prompt-text routing cues and a hook-enforced review turn were removed: the cues fired in every project with false
positives, and the review turn added per-prompt and per-tool cost and needed repeated race fixes for one workflow.
Making measured scores a condition for integration or release can let maintaining the mechanism replace the purpose of
the work.
Hook events both hosts now document or announce (Interrupt, SubagentStart and SubagentStop, PreCompact and PostCompact)
are not registered: Claude Code lists Interrupt only in its changelog, Claude Code reports call SubagentStop unreliable
for background agents (Codex untested),
SessionStart's `compact` source already restores the card, and each added plugin hook needs another Codex review
([host facts](../research/host-facts.md)).

**Revisit when.** Review when review repeatedly misses weakened tests or missing public filters, or when the same defect
reproduces in instructions and real use.
Before adding a mechanism, confirm the cause of the failure and the effect to protect.
Revisit Interrupt for telling a user stop from a failure in unattended runs once both hosts document it.

## Playbook practices not adopted

**Choice and reason.** These practices of the
[AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) are not adopted, or are
left to the project, the host or an administrator. The list covers the practices compared so far; a practice missing
here has not been compared, which does not mean devflow adopts it.

- Behavior evals in CI on every instruction, skill or hook change: each run costs model calls, so the eval stays a
  manual step chosen per change ([eval](../specs/eval.md)).
- A hook that blocks test-file edits during fixes: it depends on each project's test layout, and the review already
  flags weakened or removed checks.
- Plan mode as the start of Build: it is a host feature ([host facts](../research/host-facts.md) record it for Claude
  Code only) whose plan stays in the session. Devflow's gate is the approved plan document, read the same way on both
  hosts. On the Issue path that gate is an instruction; only an assignment's `change-check` holds build in code.
- Keeping `plan.md` in step with the diff: the plan is what review judges the diff against, so the implementer does
  not edit its own approved documents; a departure returns to Design for an approved revision
  ([documents](../specs/workflow.md#contract-owners)).
- Metrics: plan drift (spec commits after the plan), time to a committed intent, intent survival rate, first-pass CI
  rate, review time, the eval pass-rate trend and DORA measures have no consumer yet; usage analytics and
  OpenTelemetry export are administrator settings.
- Accepting an artifact starts the next stage automatically: devflow moves between stages inside a session, and an
  automatic transition must keep the applicable approval gates (intent, spec and plan approval, a merge on its own
  request) and the [unattended authority](../specs/safety.md#authority) of the run. A non-interactive job that
  fires on a merge would hold neither, and CI jobs that run an agent belong to the project.
- An eval for each production incident: the follow-up keeps a deterministic regression check for the failed behavior
  ([operational follow-up](../specs/workflow.md#going-back-and-follow-up)), which CI runs without model calls.
- Logging the prompt and skill versions with each spec: a release tag pins the skill text and check evidence records
  the conditions that affect a result, and a per-spec log has no reader.
- `ask`-type hooks as approval gates: devflow's hooks grant, ask for and deny no permission
  ([hooks](../specs/workflow.md#session-start)). A revision write fence was removed (#375): its tool-name and shell parsers missed host
  paths, blocked other plugins and spawned a process per matched call; approval prompts are host permission settings the user or an administrator owns, and
  integration is gated by server protection and an explicit request.
- The UI loop of implementing, taking a screenshot, comparing it with the approved mock and adjusting: project-owned.
  It needs a browser or screenshot tool the project wires in, and a plan names the screenshot check among its
  commands like any other proof.
- Monthly reviewer tuning, where a tech lead rates findings and caps nits in REVIEW.md: project-owned. The project
  owns its REVIEW.md ([format](../specs/repository.md#reviewmd-format)), and devflow keeps no store of rated findings
  to tune from.
- Recurring security scans and on-call chat agents: an administrator enables these organization services; Maintain
  starts from the signal a project supplies.

**Alternatives.** A scheduled eval run without the per-change gate, and an opt-in test-protection hook shipped as a
project template. A Claude-only hint to start Build in plan mode, about 15 skill tokens, would make the hosts start
Build differently.

**Revisit when.** Review when a skill or hook regression reaches a release that an automatic eval would have caught,
a project asks for test-file protection, someone needs drift or flow numbers for a decision, both hosts offer a plan
mode that can load an approved plan document, or Issue-path builds are found starting before plan approval.

## Stage practices

**Choice and reason.** The stage skills carry practices that the
[AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) and popular workflow tools
share, each worded so it adds no approval gate to routine work (#319). Plan asks dependent user decisions one at a time
and independent ones together in one prompt, since a host question form can carry several, unless the user asked to be
interviewed or for one question at a time, and states nonblocking assumptions. Design compares viable alternatives
with a recommendation for material choices and reconciles intent, spec and plan with the owning contracts before approval. Build reads the whole approved plan
first, holds dependent work after an approved artifact changes, and requires a new regression assertion to detect the
original defect. Test reports applicable evals and why any did not run, and applies a project's REVIEW.md from a
pinned base (without Git, the copy the approved plan records). Maintain binds a signal to the affected revision, keeps observation apart from diagnosis, and records a
lesson in its cheapest durable form. Each sentence stays inside its stage's budget cap.

**#338, recommended items.** Test checks each review finding against the code, then fixes it, refutes it with evidence
the reviewer can read or defers it with a reason, records that outcome with the review evidence, takes a dispute about
criteria, trust or data to the user and reopens a settled finding only on new evidence. A review made in the author's
context is labeled same-context and never counts as the independent review, so Deploy holds readiness until one exists.
Build records a defect's reproduction test failing before the fix and makes it pass without editing the test. The Stop
hook keeps ignoring `stop_hook_active`, because the ledger's per-task count already bounds continuation on both hosts;
a test covers the `true` case. Reason: an analysis of three public workflow projects found these rules missing, and the
failures they prevent are review rounds that reopen settled points, self-review counted as independent review, and a
fix whose test was bent to pass.

**#338, suggested items.** Plan reads the repository before asking, asks only what changes what is built and takes
business rules from the user or a product record, not from code. Design looks for something to reuse before designing
new code and checks the plan against the spec before approval. The spec template's criteria gain a `Must not` column
and name the check behind words such as "correctly"; the plan template's risks say how to undo the change. Test
compares the diff with the plan and gives each finding a line and a failure scenario, labeling one without them
uncertain. Deploy names an observation window, and Maintain cites each diagnosis claim to its record. Reason: the same
analysis found these practices cheap, local and missing from the stages they belong to.

**Alternatives.** Not adopted: severity labels in the skill (review already reports location, impact and proof, and a
project sets its own severity in its REVIEW.md); added/modified/removed labels on contract changes (the plan already names files
and contracts); autonomy tiers per environment (no contract defines them, and a tier would read as authority); a
separate plan-checker agent (the trust/security pre-build audit and the final review cover it); a third fix circuit
breaker (the two-failure rule exists); a fixed count of two or three designs (bounded work needs none); installing a
REVIEW.md into projects (the [REVIEW.md format](../specs/repository.md#reviewmd-format) is the template, and projects own
their review rules); new text in the Deploy reference (its readiness rules already
cover review evidence). From #338: reading `stop_hook_active` in Stop (the per-task count already bounds
continuation, and the hosts mean different things by the flag); a separate record of finding outcomes (the review
evidence already holds them); and the conditional items (a context-free reader check, review deduplication with a
verifier, file-based delegation briefs and reports with wait limits, a test-edit guard hook, a spec-to-code drift
check), which need behavior evals the owner stopped on 2026-12-08. From the #338 suggested items: a fixed five-pass plan
self-review (three checks cover the gap), a confidence threshold that drops findings (it can drop a real blocker), an
external search step (dependency changes already need approval), a monitoring loop in devflow (monitoring is the
project's) and a priority field per criterion (the Issue and plan already order work).

**Revisit when.** Review when a behavior eval shows a stage sentence changing no result or changing the wrong one, when
a stage skill outgrows its cap, when a project needs severity ordering that location and impact do not give, or
when a host or project defines environment autonomy tiers with an owning contract, or when behavior evals resume (for
#338's conditional items).

## Eval lite

**Choice and reason.** Evals keep a trigger eval and a nine-case behavior smoke graded only from tool records and run
with `claude plugin eval` alone ([eval](../specs/eval.md)); the judge, its calibration, statistics, labeling and review
sheets, the Claude pilot runner and the Codex runner were removed. The apparatus had outgrown the product (about 2,900
lines of runner code and 3,500 of tests against 4,700 of product code), most recent eval work went to judge calibration
and validity rules rather than product defects, intervals at affordable trial counts were too wide to decide, and the
Codex runner cannot run on this host without an effective read boundary. Removed code stays in Git history.

**Alternatives.** Keeping all behavior cases with final-answer regexes, which break on wording; keeping a thin result
aggregator, which the host's own report already covers.

**Revisit when.** A skill or hook regression reaches a release that a judged behavior case would have caught, or a host
offers deterministic grading of an agent's next action.

## Distribution and sources

**Choice and reason.** The author's common marketplace points to each plugin's independent repository and release tags.
From 0.8.0 a release has one tag, `package-v0.y.z`, on the reproducible package commit whose message names the source
commit on main. Nothing depends on a separate source tag: main keeps the source commit, and the release notes link
the source comparison.
Development testing is kept apart from distribution, and host installation, updates and releases are done on user
instruction that includes those effects.
[release](../specs/packaging.md) owns distribution, versions and rollback.
The repository is distributed under Apache-2.0, and third-party parts keep their original licenses and notices. Copied
content and idea references are recorded separately in [SOURCES](../../SOURCES.md), and [LICENSE](../../LICENSE),
[LICENSES](../../LICENSES/) and [NOTICE](../../NOTICE) are maintained.
Unlike the change history of the current design, source records explain the provenance of what is shipped.

**Alternatives.** Running a separate catalog per plugin splits per-author management.
A second source tag per release adds only tag-name comparison and generated notes, which the written notes replace.
An automatic cross-repository publishing pipeline does not add shared credentials and failure paths until the need is
confirmed.
Unifying under a single MIT license does not fit the chosen patent clause or keeping third-party licenses distinct.

**Revisit when.** Review when plugin distributions are repeatedly tied to each other or catalog update errors recur, or
when introducing new third-party content or changing the license or distribution boundary.
