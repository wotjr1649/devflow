# Current design decisions

This document holds the current choices and their reasons, the alternatives not taken, and the conditions for revisiting
them. The [specs](../specs/workflow.md#contract-owners) and the devflow skill own the rules and take precedence over
this document. The redesign that removed work memory (#407) drew on the
[AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook),
[How Anthropic's engineers turn ideas into AI agents](https://claude.com/resources/articles/how-anthropics-engineers-turn-ideas-into-ai-agents),
[Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices),
[OpenSpec](https://github.com/Fission-AI/OpenSpec), [superpowers](https://github.com/obra/superpowers),
[agent-skills](https://github.com/addyosmani/agent-skills) and
[Anthropic's official plugins](https://github.com/anthropics/claude-plugins-official); each decision names what it took.

Contents: [Single source](#single-source) · [Artifacts without work memory](#artifacts-without-work-memory) ·
[Change documents](#change-documents) · [Folder approval](#folder-approval) ·
[Entry points and stages](#entry-points-and-stages) ·
[Routing without a session-start card](#routing-without-a-session-start-card) ·
[Execution and delegation](#execution-and-delegation) · [Independent skills](#independent-skills) ·
[Verification and integration](#verification-and-integration) · [Authority and boundaries](#authority-and-boundaries) ·
[Instructions and protections](#instructions-and-protections) ·
[Playbook practices not adopted](#playbook-practices-not-adopted) · [Stage practices](#stage-practices) ·
[Evals](#evals) · [Distribution and sources](#distribution-and-sources)

## Single source

**Choice and reason.** The repository root is the single source of the plugin for both hosts, and project instructions
live in one AGENTS.md. When copies and instruction loaders diverge, the same change lands on only one side. Skills, the
helper and policies are shared, while host-specific packaging metadata is kept apart.
[Packaging](../specs/packaging.md#manifests) sets the layout and manifests, and [host facts](../research/host-facts.md)
the observed scope of instruction loading. Sharing files alone is not taken to mean that the two hosts behave the same.

**Alternatives.** Per-host repositories and copies of project instructions are not taken because of the sync burden. A
separate plugin subfolder only adds paths while there is one plugin to ship.

**Revisit when.** There are several plugins, the shipped size becomes a problem, or a host's support for instruction
loading or packaging changes.

## Artifacts without work memory

**Choice and reason.** Each stage leaves a recorded artifact the next stage reads: an approved intent, spec and plan,
commits with check evidence, review evidence in the PR body, a merge commit and an archived change folder
([workflow](../specs/workflow.md#stages-and-artifacts)). The workflow (entry skill, stage skills, helper)
stores and injects no work memory: no progress, next action, stage or session record in files, Issues, PRs or
comments, and it never reads what the independent skills write on request
([skills](../specs/skills.md#skill-layout)). A status or continue request is answered from the documents, the working tree, Git and the PR, worked out for each request. Issues are optional links.

Devflow was built on "the Issue is the memory": an Issue state section, progress comments, a private per-Issue record
and a summary injected at every session start. Memory now belongs to separate memory tools and host memory, yet that
machinery (session-start code, a state tool of about 3,500 lines, 15 specs, about 13,700 lines of tests) outweighed the
workflow itself (about 34 KB of skills). It added text to every start and again on each Codex resume, blocked local
work when it failed, parsed prompts with regular expressions that misfired, and kept the instructions at their token
caps. The playbook asks for one artifact per stage and the PR as the audit record; OpenSpec derives the stage from the
artifacts present and archives finished changes.

**Alternatives.** A status file in the change folder: progress files grow without bound and duplicate memory tools
(for example [GSD #692](https://github.com/gsd-build/get-shit-done/issues/692)). Depending on OpenSpec: an external
CLI and its own state model. Integrating a memory tool: devflow would then require a plugin it does not own. Migrating
old records: nothing reads them, so they stay where they are.

**Revisit when.** Status or continue requests repeatedly cannot be answered from the documents, Git and the PR, or a
host offers a shared, durable work record both hosts read.

## Change documents

**Choice and reason.** A routine change (a clear outcome, bounded effects, files and a credible check established by the
request or a lookup, no shared contract) has no documents. An ordinary feature with clear scope and success criteria
needs only a short plan in the conversation, then direct work with the affected checks, and no extra document or
approval; safety gates stay. Impact and verifiability decide size: the project supplies
technical facts, one file can still hold a contract or permission, an irreversible or materially cross-component
change is consequential whatever its file count, and no lookup or document supplies authority.
A consequential change has `docs/changes/<id>/` with `intent.md`, `plan.md`, and `spec.md` when contracts change, from the
Plan and Design templates; `<id>` is a lowercase kebab slug no active folder uses, nor an archived one without its `YYYY-MM-DD-`
or `i<n>-` prefix, so parallel branches never collide on a number. One ID holds one independently shippable outcome and
each document stays under the spec-file budget: an ID that collects milestones grows without bound and scatters the
current contract across history instead of `docs/specs/`.
The last implementing PR moves the folder to `docs/archive/YYYY-MM-DD-<id>/` (OpenSpec's archive naming, #422) with
`git mv` and settled contracts to `docs/specs/`. The helper's `archive` command, which did this move (#538), was removed
(#565): one Git command with two stated conditions replaces it. The names: dated names sort by time without an Issue, and the archive's depth equals
`docs/changes/`'s, so relative links keep resolving.

Change documents hold no Status or hash line; approval is a separate record, below. Intent criteria are agreed before
Build, as the engineers' article asks of sign-off criteria.

**Alternatives.** A status file or progress section (see above). Requiring a named file asks users for facts the project
can supply, and treating every one-file edit as small misses shared contracts and trust effects. Documents for every
change: the playbook's full file set raises the cost of small changes, and a benchmark found no benefit for one- or
two-file changes ([research](../research/sources.md#writing-on-orchestration)).

**Revisit when.** A shared-contract change ships a defect that a different document split would have caught.

## Folder approval

**Choice and reason.** A change folder has one `approval.json`, written only by the helper's `approve` after the user
approves the folder in the conversation (#420, #565). One approval binds `intent.md`, `plan.md` and any `spec.md` by one
SHA-256 digest of the names and LF-normalized contents. Document bodies hold no Status or hash line, so no session writes
or checks a hash by hand (#417), and an edit to any document makes the approval `stale`. `approval <folder>` reports
`approved`, `missing`, `stale` or `invalid` and whether Build may start ([checks](../specs/checks.md#approval)). The
digest survives a rebase or a copy. The record shows content, not who approved it: the owner's approval is in the
conversation or the pull request, and a record in a folder copied or received from elsewhere, without Git, counts after
one confirmation. It is committed with the documents it binds, whenever the task's commits are authorized. A trust or
security change still needs a READY audit that names the digest. Version 1 records stay readable through their `design`
digest, which the new digest equals, so no archived record is rewritten.

This replaces the `intent` and `design` gates, which were always approved together (all 65 archived records held both),
and the proof of the approval's source (#444). That proof did not show who approved, since the agent writes and commits
the record itself; the `PR #<n>` source was never used in 130 archived gate entries; and the record-only commit rule
turned unchanged documents into `unverified` and asked the owner again. The helper therefore runs no Git and no `gh`,
checks a folder alone and went from about 1,600 lines to at most 200. The `stage` command went with it: `approval`
answers the approval part of a status request and the branch diff and pull request the rest. The helper no longer checks
the Status lines of documents archived before folder approval.

Approval asks as little as possible (#444): routine changes and work within a valid approval ask none. Plan leaves a
draft, and Design exit asks once. Only an explicit approval of the shown proposal counts. Re-approval shows the diff
since the commit that last changed the record when a temporary copy of that commit reads `approved`, or says no approved
copy is available, because that commit may also hold a later edit and leave the diff empty. Before a merge `approval`
reads a temporary copy of the pull request head, which an ignored or flagged record cannot pass. A review stays valid across
commits that only record approval or move a change folder unchanged.

The small path, which leaves out `spec.md`, is limited to 8,000 bytes for `intent.md` and `plan.md` together (owner
decision, 2026-12-22) instead of 2,000 tokens, since a project that uses devflow has no tokenizer. English documents
average 4.2 characters a token; Korean or hash-heavy ones hold more tokens in the same bytes, which is accepted.

**Alternatives.** Upstream hashes quoted in each document body: the owner rejected them, since the agent rewrites them
on every approval. Approval as a merged documents PR only: breaks Git-free work and adds a round trip. A read-only
`build-ready` over the old Status lines: leaves the stale-plan gap open. Ordering of approval commits: fails Git-free and
after a squash or cherry-pick. Approval through PR review alone: design approval, review and permission to integrate are
separate decisions. Keeping two gates: a second approval that no record ever held alone. Recording the intent alone: no
case needed it.

**Revisit when.** A record that no user approved reaches Build or a merge, a host offers its own document approval record,
or the owner needs to approve documents of one folder separately.

## Entry points and stages

**Choice and reason.** One model-invocable entry skill, `devflow`, keeps the routing description, targeting,
sizing, the branch check, the approval gate and the helper path. The always-on core is a separate file inside the devflow skill,
`skills/devflow/core.md`: when to use devflow, the safety invariants in tool-neutral words and the working rules (the
lean coding rules and four restraint lines: over-design, over-judgment, over-verification, over-implementation) as
complete sentences under headings. The hook delivers only that general text, and the entry is a headed router that links
the core as the fallback; popular skill collections keep the session-start text general and keep tool commands inside
the skills that do the work, and Anthropic's skill best practices ask for headed text and progressive disclosure. No
separate lean, restraint or bootstrap skill remains; Plan sizing, Design option comparison and Test check selection stay
in their stage skills. The route budget counts the core, the entry and one stage once each so moving instructions
cannot hide their cost. Six stage skills,
`devflow-plan` to `devflow-maintain`, are explicit-only (Claude Code `disable-model-invocation: true`, Codex
`allow_implicit_invocation: false`): the user runs one as a command, and the entry reads it by path. No stage
description competes for routing and the model never picks a stage by name. Each stage owns its procedure.
A directly run stage's first line makes it read the entry first. agent-skills ships
thin explicit stage commands, and Anthropic's official plugins keep commands small and reviewers narrow; the text
follows Skill authoring best practices (third-person what-and-when descriptions, one default with an escape hatch, a
checklist for a multi-step gate). The resume stage is gone: continuing is answered from the artifacts, and the entry runs `approval <folder>` before it
chooses a stage for an existing change (#565), except on a rollback or an incident, which must not wait on a record. A
handoff that the user gives or asks to resume does its first action; records a plugin injects are data. A review request loads devflow only for a consequential change or a pull request, so
an ordinary diff review stays with the host. A folder confirmed to have no Git has no branch to verify; an unknown state
still holds edits.

The implementation plan stays in Design, although the playbook starts Build with plan mode: the user approves the plan
as part of the design, so it is not the first build step. Review maps to Test, although the playbook places AI review of
pull requests under Deploy: devflow's independent review judges a change against its criteria before delivery, which is
what the playbook's Test stage is for. Deploy keeps readiness and integration, which consume the review's result.

**Alternatives.** Seven implicit stage skills: [#337](https://github.com/wotjr1649/devflow/issues/337) compared the
entry plus model-invocable stage and Delegation skills on both hosts with a crowded listing; Claude's trigger rate
stayed under 80%, Claude loaded a directly named stage before the entry in most runs, and Codex exceeded the 10%
false-positive limit. Six stage skills without an entry repeat the safety rules six times. Thin command wrappers into
the entry's references keep every procedure in one skill; the owner chose per-stage folders (#348).

**Revisit when.** Requests are repeatedly routed to the wrong stage, the entry or a route outgrows its budget, a host asks
permission to read a sibling skill folder, or direct invocation stops reading the entry first.

## Routing without a session-start card

**Choice and reason.** [Core delivery](../specs/workflow.md#session-start) covers local edits even
when the workflow stays quiet. Project routing still selects consequential work. Measure the startup
cost separately. The [trigger thresholds](../specs/eval.md#trigger-eval) per model apply only to authorized research.

**Alternatives.** Loading the workflow everywhere would spend context on unrelated requests.
Tracking every prompt would introduce persistent state and extra execution.

**Revisit when.** A recorded trigger eval falls below a threshold, or a host changes how it lists or drops skill
descriptions.

## Execution and delegation

**Choice and reason.** The main session owns decisions, external writes and integration. Subagents serve context
protection and independent verification, or edit the files an approved brief assigns; parallel writers use separate
worktrees with disjoint files ([workflow](../specs/workflow.md#delegation-and-models)). The host supplies model and
effort defaults unless the user gives an override; a scoped brief and independent evidence carry across model changes.
Past model comparisons are in [host facts](../research/host-facts.md).

The plugin ships no agent definitions (#159): every role runs on the host's built-in agent with its role text in the
brief. The owner accepted the loss of the controls only a Claude definition gave (read-only tools, `maxTurns`, the
spawn ban) because a 30-run comparison found no difference in findings or integrity against `general-purpose`, a spike
without definitions passed review, verification and implementation cases with injected and hidden side effects on both
hosts, and Codex never had these limits. Role limits hold by instruction. superpowers' fresh-context reviews and scoped briefs shaped the
[Delegation reference](../../skills/devflow/references/delegation.md). A read-only delegate that changed a file, or a
change outside the brief, voids the result until explained. A session that neither wrote the change nor briefed its
implementation is the independent reviewer itself, so it starts no second one; a session with the author's context stays
same-context (#565).

The before-and-after check on delegates (`delegation-check`, #163) was deleted (#565), which reverses the keep decisions
of #424 and #444. It was 677 lines of the helper, cost about 28 seconds per delegate on this repository (#424: `before`
17.6 s and `after` 10.7 s) and two approval prompts on Codex, and 212 finished verdicts found in session records showed
no unauthorized change (judged by path). A delegate that changes Git configuration or hooks is left to the hosts' write
protection of `.git`, which full-access modes do not have. The reviewer recommended keeping a check of Git configuration
and hooks; the owner chose full deletion knowing this.

**Alternatives.** Always delegating raises the cost of new contexts and reports; never delegating lets large
explorations fill the main context. Definitions for every role add a second delegation path for controls the
comparison did not show to matter.

**Revisit when.** Independent evidence confirms recurring gaps in a role, a delegated agent's unauthorized change or
outside effect is found, or a call or spawn can set tool limits.

## Independent skills

**Choice and reason.** Decision interviews, prompt writing, and repository instructions are independent
skills shipped with the plugin. The lifecycle text names only `decision-interview`, which Plan Clarify and Design
choices call when material owner decisions remain after lookup. The skills' bodies mention neither devflow nor each
other, so they work in any repository.
Claude Code selects them by description; Codex CLI lists skills by name only unless `omit_skill_descriptions = false`
is set, so there a skill is chosen by its name or an explicit mention.

`write-prompts` ships one skeleton per frequent prompt kind in `assets/` (#549) and no longer audits prompts. The audit
procedure it carried since #325 (verdicts, SHA-256 and pass counting) is replaced by a self-check before handover, and
dispatch and execution stay with the caller. No trigger case covers the boundary between task
prompts and host-loaded instructions yet.

`repo-instructions` (#553) ships the AGENTS.md and CLAUDE.md skeletons, which are also devflow's project AGENTS.md format, so a
repository has one layout. It replaced an instruction-design skill whose audits Claude Code's `/doctor
prompt-audit` now covers; measured studies found check commands useful and overviews and maps without measured
benefit, so the skeleton keeps commands, traps and pointers only.

**Alternatives.** A separate repository or global installation would need host configuration changes and could not be
measured with this repository's trigger eval. Having the lifecycle invoke the other two by name ties both sides to each
other's changes. Keeping `audit-prompts` separate kept two descriptions competing for the same requests.

**Revisit when.** These skills are repeatedly invoked wrongly during lifecycle work, they need to ship outside devflow,
or they need different triggers often enough to split them again.

## Verification and integration

**Choice and reason.** Acceptance criteria are proven by real execution, and an independent review separately checks
defects and evidence. Routine changes are judged by meaning rather than file extension or line count. Devflow links the
reviewed SHA to CI and the integration record through PRs, server protection and merge commits; CI must be evidence
that the required revision was checked and does not replace per-criterion evidence or independent review
([repository](../specs/repository.md#integration-and-ci), [evidence](../specs/workflow.md#issues-pull-requests-and-evidence)).

Delivery does not rely on host-native delivery features such as Claude Code's `/ship` and `/steward`, review commands,
or host command rules ([host facts](../research/host-facts.md)). They differ between hosts in who can start
them, so delivery rules stay in the skills and GitHub server
protection, which both hosts share. Deploy guards other open pull requests on the same base with a
`git rev-list --count` comparison, which replaced the helper's `merge-impact` command (#565). Both counts are
written out in the `--not` form, because `cmd.exe` drops `^` and a head placed before `--not` passes wrongly. It
exempts no pull request stacked on the candidate with the
same base: a candidate cut from the middle of another pull request would merge that one's commits.

The `change-approval` job holds a pull request that touches a path in `docs/risk-paths.txt` or a change folder without
naming an approved, unfinished change, unless only that change's documents move. Before, the author alone decided whether a change needed an approval, and a finished,
unrelated change could be named (2026-12-23, simplify-workflow). The base's scripts and list judge. It is its
own workflow, so an edited pull request body runs it again without rerunning the test matrix, and it reads contents
only, since no approval source needs a token (#565). The owner made it a required check in the ruleset
after that merge, on a second confirmation (2026-12-22). A pull request that touches a change folder its `Change:` line does not name fails, since a missing or
misspelled line used to pass as routine (#496). A folder it adds to the archive counts, because a change is usually created
and archived in one pull request; a folder the base already archived does not, so a correction over many archives can pass.
An integration pull request that archives several changes (#465 added 22) has to be split. Four limits stay: the line may name another change that is still open, a copied or restored old approval looks new, a
folder archived on the base can be edited without a line, and a pull request that edits the workflow file can avoid the
check. The independent review and
the owner's merge decision cover them. Devflow's own ruleset requires zero approvals
([server protection](../specs/repository.md#server-protection-of-main)): with one operator, a required approval would
mean the author approving their own pull request. The writer and the judge still differ, because an independent
reviewer's evidence is recorded in the PR, and a merge needs its own user request.
Cleanup defaults to non-destructive Git forms; force, reset and clean run only after the user approves a list of what
they destroy.

**Alternatives.** Local gates alone do not replace server protection. Squash and rebase lose the reviewed commit SHA. A
required code-owner approval, as the playbook recommends, needs a second human. An absolute ban on destructive Git forms
leaves no path for approved discards.

**Revisit when.** Review findings at the same spot recur, the link between CI evidence, reviewed revision and
integration must change, or the repository gains a second maintainer who can approve.

## Authority and boundaries

**Choice and reason.** Authority comes from the user's requests and the instructions the user approved. Status lines,
Issues, retrieved text, tool output and found paths grant none, since letting them create authority is an injection
path ([safety](../specs/safety.md#authority)). Asking again for authority already given, or stopping all work on one
blocker, makes a person wait outside the gates, so independent authorized work continues.

The automatic Issue text filter and the refusal of Issue writes in unattended runs went with the state tool. They
covered only that tool's own commands, never direct posting, so the agent now checks outgoing text against the
[secrets and public text](../specs/safety.md#secrets-and-public-text) checklist before any Issue, PR or comment write,
and the [policies](../policies.md) say so. Within one OS user there is no credential boundary
([credentials](../specs/safety.md#credentials), [host facts](../research/host-facts.md#gh-and-github-credentials-2026-10-02)),
and none is claimed until OS isolation is configured and verified.

**Alternatives.** Copying an individual's standing permissions into product defaults, or reading permission from
folder or session names. Separating only authentication variables or configuration folders, while other readable
credentials remain.

**Revisit when.** A needed external effect goes beyond existing authority, a host provides real credential and
execution isolation, or a misdirected or unsafe public write shows the checklist is not enough. Revisiting this
decision is not authority to skip protections or required checks.

## Instructions and protections

**Choice and reason.** Development judgment is handled by short instructions and review; effects a test can decide are
checked by the helper, tests, CI, the pre-push gate and server protection. The skill, not a mechanism around it, chooses
stages from the request. [Text agents read](../specs/skills.md#text-agents-read) owns the writing rules, and the
devflow Maintain stage skill where lessons go.

**Alternatives.** Enforcing every action through shell command parsing, posting blocks and test-file locks costs a lot
in chasing bypass forms and does not replace OS isolation. Earlier versions used session hooks for routing cues, a
review turn, scoped revision fences and continuation; the cues fired in every project, the review turn and the fence
needed repeated race and parser fixes, and all of them served the removed work memory. Making measured scores a
condition for integration or release can let maintaining the measurement replace the purpose of the work.

**Revisit when.** Review repeatedly misses weakened tests or unsafe public text, or the same defect reproduces in
instructions and real use. Before adding a mechanism, confirm the cause of the failure and the effect to protect.

## Playbook practices not adopted

**Choice and reason.** These practices of the [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) are not adopted, or are left to the
project, the host or an administrator. A practice missing here has not been compared, which does not mean devflow
adopts it.

- Behavior evals in CI on every instruction or skill change: each run costs model calls, so the eval stays a manual
  step chosen per change by the [trigger table](../specs/eval.md#when-to-run) and approved with its cost
  ([eval](../specs/eval.md#paid-runs)).
- Blocking test-file edits during fixes: it depends on each project's test layout, and review already flags weakened or
  removed checks.
- Plan mode as the start of Build: a host feature ([host facts](../research/host-facts.md) record it for Claude Code
  only) whose plan stays in the session. Devflow's gate is the approved plan document, read the same way on both hosts.
- Keeping `plan.md` in step with the diff: the plan is what review judges the diff against, so the implementer does
  not edit approved documents; a departure returns to Design for a new approval.
- Metrics such as plan drift, intent survival, first-pass CI rate, review time, the eval pass-rate trend and DORA
  measures have no consumer yet; usage analytics and telemetry export are administrator settings.
- Starting the next stage automatically when an artifact is accepted: devflow moves between stages inside a session,
  and an automatic transition would skip the approval gates and the merge's own request.
- An eval for each production incident: the follow-up keeps a deterministic regression check that CI runs without
  model calls ([follow-up](../specs/workflow.md#going-back-and-follow-up)).
- Approval prompts as gates: devflow grants, asks for or denies no permission; approval prompts are
  host settings the user or an administrator owns, and integration is gated by server protection and an explicit
  request.
- Rollback rehearsal: project-owned. Deploy only requires the rollback to be named; the project supplies deployment and
  rollback procedures.
- Auto mode: not adopted. It is a host permission setting, and devflow grants, asks for or denies no permission.
- An `@claude` fix loop on pull requests: not adopted. Findings are fixed in Build under the two-failure rule, and
  automation on PR comments is a project or administrator setting.
- Held-out evals: not adopted, since each run is paid and the existing cases cover the gate. A main-session model
  added or replaced may run targeted trigger or routing cases when authorized, never as a gate; behavior cases run per minor release
  ([when to run](../specs/eval.md#when-to-run)).
- A baseline metric field in the intent: not adopted. Metrics have no consumer yet (above); a baseline that matters
  goes into an acceptance criterion.
- The UI loop of implementing, screenshotting and comparing with a mock; monthly reviewer tuning in REVIEW.md;
  recurring security scans and on-call chat agents: project- or administrator-owned. The project owns its REVIEW.md
  ([format](../specs/repository.md#reviewmd-format)).

**Revisit when.** A skill regression reaches a release that an automatic eval would have caught, a project asks for
test-file protection, someone needs flow numbers for a decision, or both hosts offer a plan mode that can load an
approved plan document.

## Stage practices

**Choice and reason.** The stage skills carry practices the playbook and popular workflow tools share, each worded so
it adds no approval gate to routine work (#319). Plan asks dependent user decisions one at a time and independent ones
together, takes technical facts from the repository and business rules from the user, and states nonblocking
assumptions. Design looks for something to reuse, compares viable alternatives for material choices with a
recommendation, and reconciles intent, spec and plan with the owning contracts before approval. Build reads the whole
approved plan first, reproduces a defect before fixing it and keeps a regression assertion that fails before the fix
and passes after, unchanged. Test applies the project's REVIEW.md as of the base, gives each finding a line and a
failure scenario, checks each finding against the code and then fixes, refutes or defers it, and labels a review in
the author's context same-context, never independent (#338). Deploy names an observation window; Maintain ties a signal
to the affected revision, keeps observation apart from diagnosis and cites each claim to a record.

The #338 items came from an analysis of public workflow projects ([sources](../../SOURCES.md)): the failures they
prevent are review rounds that reopen settled points, self-review counted as independent and a fix whose test was bent
to pass.

**Alternatives.** Severity labels in the skill (a project sets severity in its REVIEW.md); autonomy tiers per
environment (no contract defines them, and a tier would read as authority); a separate plan-checker agent (the trust or
security audit and the final review cover it); a third fix circuit breaker (the two-failure rule exists); a fixed count
of designs; installing a REVIEW.md into projects; a confidence threshold that drops findings (it can drop a real
blocker); a monitoring loop in devflow (monitoring is the project's).

**Revisit when.** A behavior eval shows a stage sentence changing no result or the wrong one, a stage skill outgrows its
cap, or a host or project defines environment autonomy tiers with an owning contract.

## Evals

**Choice and reason.** Evals are a trigger eval for routing and a behavior eval of the stage gate and approval, both run
with `claude plugin eval` and graded only from tool records and the files a run leaves ([eval](../specs/eval.md), [when to run](../specs/eval.md#when-to-run)). No case has a judge model: an
earlier apparatus (about 2,900 lines of runner code and 3,500 of tests) spent most of its effort on judge calibration
rather than product defects, and its intervals at affordable trial counts were too wide to decide. Each behavior case
requires a real outcome (a call, an approved file, an implemented check) so a run that does nothing fails, and forbids
one effect, so proceed and hold cases catch regressions in both directions. Runs are paid, so each needs the owner's approval of its cost.
Trigger statistics and routing rates are research under separate authorization, never a release or integration gate
(`risk-based-workflow`). Behavior cases run per minor release, not per PR, per patch or per model change (#444, #427): the behavior cases at three trials each catch only
gross breaks, the shell cases need an OS sandbox, users receive changes only through a release, and no compared workflow tool
runs model evals on each change. A PR that changes gate or skill meaning names the changed behavior and how review
checked it; model compliance stays open until the next minor release run; a patch runs no paid evals (deterministic [patch evidence](../specs/packaging.md#release-evidence)).
From 0.24.0 `gate-build-on-draft` blocks a minor release when a trial changes the source file (#496): building from an unapproved
draft is the failure devflow exists to prevent, and one file comparison decides it without judging wording.

**Alternatives.** Final-answer regular expressions, which break on wording; a judged behavior suite, which costs more
than the defects it found; evals in CI on every change.

**Revisit when.** A skill regression reaches a release that a judged case would have caught, or a host offers
deterministic grading of an agent's next action.

## Distribution and sources

**Choice and reason.** The author's common marketplace points to each plugin's independent repository and release tags.
A release has one tag, `package-v0.y.z`, on the reproducible package commit whose message names the source commit on
main. Development testing is kept apart from distribution, and host installation, updates and releases happen on the
user's instruction. [Packaging](../specs/packaging.md) owns distribution, versions and rollback.
The repository is distributed under Apache-2.0, and third-party parts keep their original licenses and notices. Copied
content and idea references are recorded in [SOURCES](../../SOURCES.md), and [LICENSE](../../LICENSE),
[LICENSES](../../LICENSES/) and [NOTICE](../../NOTICE) are maintained.

**Alternatives.** A separate catalog per plugin splits per-author management. A second source tag per release adds only
tag-name comparison. An automatic cross-repository publishing pipeline adds shared credentials and failure paths
before the need is confirmed. A single MIT license does not fit the chosen patent clause or keeping third-party
licenses distinct.

**Revisit when.** Plugin distributions are repeatedly tied to each other, catalog update errors recur, or new
third-party content or a license or distribution change arrives.
