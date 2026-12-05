# Current design decisions

This document holds the current choices and their reasons, the alternatives not taken, and the conditions for revisiting
them. The linked specs and the devflow skill own the rules, split as
[documents](../specs/documents.md) sets, and take precedence over this document.

## Single source

**Choice and reason.** The repository root is the single source of the plugin for both hosts, and project instructions
live in one AGENTS.md. When copies and instruction loaders diverge, the same change lands on only one side. Skill and
hook definitions, entry points, policies and effects are shared, while host-specific packaging metadata is kept apart.
[repository](../specs/repository.md) sets the layout, [host-facts](../research/host-facts.md) the observed scope of
instruction loading, and [hooks](../specs/hooks.md#common-contract-of-both-hosts) the commonality, session attribution and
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
[Issue contract](../specs/issues.md), [ledger](../specs/ledger.md) and [documents](../specs/documents.md) own the rules.
The resume card protects the next action, blockers, warnings and recovery means, and a truncated display is not treated
as complete state.
Handoff is done explicitly while the session knows itself, and SessionEnd is a secondary path.
[Concurrent sessions](../specs/ledger.md#concurrent-sessions) sets the release order, and [hooks](../specs/hooks.md) sets the scope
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
skill's Execution modes set the conditions per mode ([why](../specs/orchestration.md#execution-modes)). The host supplies
model and effort defaults unless the user gives a supported override. A scoped brief and independent evidence carry
across model changes. Past model comparisons are recorded in [host-facts](../research/host-facts.md).
The plugin ships no agent definitions (#159): every role runs on the host's built-in agent with its role text in the
brief. The owner accepted the loss of the controls only a Claude definition gave (read-only tools, `maxTurns`, the spawn
ban, the `BLOCKED` floor, a `devflow:<role>` name other plugins could match) because a 30-run comparison found no
difference in findings or integrity against `general-purpose`, a spike without definitions passed review, verification
and implementation cases with injected and hidden side effects on both hosts, and Codex never had these limits.
Role limits hold by instruction. In M1 and above and in unattended runs, `devflow-state delegation-check` before and
after every explorer and reviewer is a tripwire for the effects it can see, not isolation (#163);
[orchestration](../specs/orchestration.md#models-and-effort) owns how it reads state and why `after` runs no git, and the
[release smoke checklist](../local-development.md#release-smoke-checklist) its platform handling. The owner accepted
what it does not see: host configuration, the plugin installation and the runtimes it starts, same-user races, mounts
that look local, review activity GitHub does not timestamp, edits to existing Issues and PRs, repository settings,
network traffic, posts in other repositories, effects after the check, and an implementer's nested agents.
[Orchestration](../specs/orchestration.md) keeps the reasons for execution modes, per-host support, authority to choose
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
SKILL.md links one reference per playbook stage (Plan, Design, Build, Test, Deploy, Maintain) plus Resume and Delegation
directly, and names the stored stage values each stage reference covers, so the stages are visible without renaming
stored values (#317). Ordinary standalone edits follow the project's normal workflow.
One description decides invocation, so no two lifecycle descriptions compete for the same request. Each reference is
one level from SKILL.md and finishes its procedure without reading another, so no step depends on a second hop. After
compaction a host reattaches only the start of an invoked skill body, so the router puts scope, Issue I/O and the stop
conditions first, and those survive while reference files do not.
The devflow skill sets routing, stages per path and going back ([why](../specs/lifecycle.md)), and
[documents](../specs/documents.md) sets document size and progressive reading.

**Alternatives.** Keeping the start, review and cleanup skills as thin wrappers around the router keeps their
descriptions overlapping. Nested references break the one-level rule. Separate integration and completion references
linked from SKILL.md are not taken because ship needs both every time. Inlining the design and security perspective
text in each stage reference duplicates it across references, while the agent that applies a perspective reads its own
body anyway.
Applying the same stages to every path raises the cost of small changes.
Six stage skills under the `devflow` entry would add slash commands and keep an invoked stage body through compaction,
but seven descriptions compete for routing, a directly invoked stage skips the entry's safety rules, and older
installations and cards would name skills they lack (#317 review). Six stage skills without an entry repeat the safety
rules six times and leave resume and handoff without a home.

**Revisit when.** Review when requests are repeatedly routed to the wrong stage or reference, when the router outgrows
its size budget or the stop conditions no longer fit its start, when stage cost exceeds results, or when a host's skill
loading or compaction behavior changes. Promote the stage references to stage skills when compaction repeatedly loses
the current stage reference in practice, or when a comparative [eval](../specs/eval.md) with a crowded skill listing
shows stage skills meeting the trigger thresholds on both hosts while a directly invoked stage keeps the entry's
safety rules.

## Independent skills

**Choice and reason.** Decision interviews, prompt writing and auditing, and agent instruction design are handled by
independent skills shipped with the plugin
(list in [overview](overview.md#components)). Lifecycle references and specs do not invoke or point to these skills and state
the needed actions directly, and the skill bodies do not mention devflow either. This keeps them usable as they are in
repositories without `.devflow.json`, and changing one side does not change the other side's contract. Devflow-specific
handoff rules are owned by [sessions](../../skills/devflow/references/resume.md#handoff).
The host selects them by description; the hooks do not cue them. Dispatching a brief still needs explicit authority,
and the session's handoff rules apply when the brief transfers active work.

**Alternatives.** A separate repository or global installation would need host configuration changes and could not be
measured with the repository's trigger eval.
Having the lifecycle invoke them by name ties both sides to each other's changes.

**Revisit when.** Review when these skills are repeatedly invoked wrongly during lifecycle stages or overlap with the
router, or when the independent skills need to ship outside devflow.

## Change documents

**Choice and reason.** Each change document is one file revised in place, and version control keeps its history.
Approval names the commit that holds the documents (or their per-file sha256 hashes), so a revision becomes stale
until its own approval is recorded.
Intent, spec and plan are approved once, together; the tool no longer gates them in sequence, and a pre-build audit
is required only for trust or security boundary work, where an independent reading pays for its cost.
Earlier wording asked to keep approved versions unchanged, and with per-file hashes every edit needed a manual rebind,
which led to version-named copies that were hard to manage. [documents](../specs/documents.md) owns the rules.

One change ID holds one independently shippable outcome, and each change document keeps the spec-file budget: an ID
that collects milestones grows its documents and logs without bound and leaves the current contract scattered
across history instead of in `docs/specs/`. The AI-native SDLC playbook also treats intent, spec and plan per change
and returns later findings as a new intent.

`change-check` reports oversized documents and long logs in a change directory as `advisories` and never holds on
them: a hold would stop projects mid-build, where an approved document must not be split, and the
[re-baselining steps](../specs/assigned-changes.md#re-baselining-an-outgrown-change) need an operator anyway. It does not
detect several milestones in one ID, because plans name and tabulate milestones in no consistent form; the size advice
points to separate IDs instead.

**Alternatives.** Per-file sha256 approvals stay valid in Git, where commit approval is the default, and are the only
form in Git-free work. Approval through the PR review alone is not
taken because shared-contract work keeps a checkpoint before build.

**Revisit when.** Review when Git-free assignments become common, a host offers its own document approval record, or a
shared-contract change ships a defect that a sequential approval or audit would have caught. Make the advisories a hold,
or add milestone detection, if a re-baselined project's `change-check` still reports advisories after its next
delivery.

## Verification and integration

**Choice and reason.** Acceptance criteria are proven by real execution, and review separately checks defects and
evidence.
Even small changes are judged by meaning rather than file extension or line count. Review reports are short prose, and
re-review is narrowed to fixes that changed behavior or permissions.
The devflow skill's review reference owns the scope of checks and review ([why](../specs/orchestration.md#review)).
devflow itself links the reviewed SHA to CI and the integration record through PRs, server protection and merge commits.
CI must be evidence that the revision the event requires was actually checked, and it does not replace per-criterion
execution evidence or independent review.
[repository](../specs/repository.md#integration-and-ci) and [check evidence](../specs/repository.md#devflowjson) set the conditions
for widening or substituting local checks, independent review including M0, CI on the latest PR merge
result, the recheck right before integration, and the post-integration check.
Delivery does not rely on host-native delivery features such as Claude Code's `/ship` and `/steward`, review
commands, or host command guards and rules ([host facts](../research/host-facts.md)). They start only when the user
types them or configures the host, and they differ between the hosts, so relying on them would make the hosts behave
differently. Delivery rules stay in the skill, `devflow-state` and GitHub server protection, which both hosts share.
Cleanup defaults to non-destructive Git forms. Force, `-D`, reset, clean and prune can be needed to discard
confirmed-disposable work, so they are not banned outright; they run only after the user approves a list of what they
destroy, and a refusal or lock stops cleanup instead of escalating.

**Alternatives.** A structured report CLI is not added without evidence that the cost of the report format leads to
fewer defects.
Updating main through local gates alone does not replace server protection. Squash and rebase do not fit preserving the
reviewed commit SHA.
An absolute ban on destructive Git forms leaves no path for approved discards, and host deny rules match only command
prefixes, one host at a time.

**Revisit when.** Review when the prose format itself is confirmed as the cause of repeated defects, when review findings
at the same spot recur, or when the link between CI evidence, reviewed revision and integration method must change. Do
not bypass the rules or server protection first.

## Authority and boundaries

**Choice and reason.** The sources of authority are limited to user requests and instructions the user approved. Asking
again for the same authority or stopping all work on a blocker makes a person wait outside the gates too, and letting
files, Issues or tool output create authority becomes an injection path.
The product's supported scope is separated from user authority, and comments, checkpoints and relation additions are
kept distinct to prevent state contamination.
Being a linked worktree alone does not pass on another Issue's state or writes.
In unattended stretches, Issue posting, push and integration are deferred ([unattended
runs](../specs/ledger.md#unattended-runs)), and `devflow-state` refuses Issue writes. This is the behavior of the CLI path, not
a boundary that blocks direct posting.
[issues](../specs/issues.md#issue-io) owns targets and filters, [credentials](../specs/credentials.md) the
authentication and OS isolation premises, [ledger](../specs/ledger.md) unattended runs, worktrees, delegation shutdown
and checking partial effects, and the devflow skill blocker handling ([why](../specs/lifecycle.md#going-back)). There is no credential
boundary between the same OS user's shell and child CLIs, and it is not called a boundary until the isolation premises
are met.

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
[Hooks](../specs/hooks.md) defines those limits and real host evidence. [Ledger](../specs/ledger.md#unattended-runs) sets
continuation conditions. The Issue CLI applies its public filter and unattended write refusal to its own commands.
Direct posting is not read as a security boundary that hooks block. Review checks test changes, and the safety floor
stays in the instructions.
[documents](../specs/documents.md#text-agents-read) owns document rules, and
the devflow skill's learn reference the placement of lessons ([why](../specs/lifecycle.md#learn-and-memory)). The trigger eval is an optional tool of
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

**Choice and reason.** Three practices of the [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook)
are not adopted. Running the behavior eval in CI on every instruction, skill or hook change costs model calls per
run, so it stays a manual step chosen per change ([eval](../specs/eval.md)). A hook that blocks test-file edits
during fixes depends on each project's test layout, and the review already flags weakened or removed checks.
Plan-drift metrics, such as spec commits after the plan, have no consumer yet.

**Alternatives.** A scheduled eval run without the per-change gate, and an opt-in test-protection hook shipped as a
project template.

**Revisit when.** Review when a skill or hook regression reaches a release that an automatic eval would have caught,
a project asks for test-file protection, or someone needs drift numbers for a decision.

## Stage practices

**Choice and reason.** The stage references carry practices that the
[AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) and popular workflow tools
share, each worded so it adds no approval gate to routine work (#319). Plan asks unresolved operator decisions one at a
time and states nonblocking assumptions. Design compares viable alternatives with a recommendation for material choices
and reconciles intent, spec and plan with the owning contracts before approval. Build reads the whole approved plan
first, holds dependent work after an approved artifact changes, and requires a new regression assertion to detect the
original defect. Test reports applicable evals and why any did not run, and applies a project's REVIEW.md from a
pinned base (without Git, the copy the approved plan records). Maintain binds a signal to the affected revision, keeps observation apart from diagnosis, and records a
lesson in its cheapest durable form. Each sentence stays inside its stage's budget cap.

**Alternatives.** Not adopted: severity labels in the skill (review already reports location, impact and proof, and a
project sets its own severity in its REVIEW.md); added/modified/removed labels on contract changes (the plan already names files
and contracts); autonomy tiers per environment (no contract defines them, and a tier would read as authority); a
separate plan-checker agent (the trust/security pre-build audit and the final review cover it); a third fix circuit
breaker (the two-failure rule exists); a fixed count of two or three designs (bounded work needs none); installing a
REVIEW.md into projects (the [REVIEW.md format](../specs/repository.md#reviewmd-format) is the template, and projects own
their review rules); new text in the Deploy reference (its readiness rules already
cover review evidence).

**Revisit when.** Review when a behavior eval shows a stage sentence changing no result or changing the wrong one, when
a stage reference outgrows its cap, when a project needs severity ordering that location and impact do not give, or
when a host or project defines environment autonomy tiers with an owning contract.

## Distribution and sources

**Choice and reason.** The author's common marketplace points to each plugin's independent repository and release tags.
From 0.8.0 a release has one tag, `package-v0.y.z`, on the reproducible package commit whose message names the source
commit on main. Nothing depends on a separate source tag: main keeps the source commit, and the release notes link
the source comparison.
Development testing is kept apart from distribution, and host installation, updates and releases are done on user
instruction that includes those effects.
[release](../specs/release.md) owns distribution, versions and rollback.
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
