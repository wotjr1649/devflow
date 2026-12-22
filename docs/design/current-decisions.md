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
Design templates; `<id>` is a lowercase kebab slug no active folder uses, nor an archived one without its `YYYY-MM-DD-`
or `i<n>-` prefix, so parallel branches never collide on a number. One ID holds one independently shippable outcome and
each document stays under the spec-file budget: an ID that collects milestones grows without bound and scatters the
current contract across history instead of `docs/specs/`.
The last implementing PR moves the folder to `docs/archive/YYYY-MM-DD-<id>/` (OpenSpec's archive naming, #422) and
settled contracts to `docs/specs/`: dated names sort by time without an Issue, and the archive's depth equals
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
approves a gate in the conversation (#420). `intent` binds `intent.md`; `design` binds `intent.md`, `plan.md` and
`spec.md` as one set, each by a SHA-256 digest of the sorted names and LF-normalized contents. Document bodies hold no
Status or hash line, so no session writes or checks a hash by hand (#417), and an intent approved again after design
leaves the design gate `stale`, which closes the gap where an approved plan outlived the intent it was written
against. `approval <folder>` reports each gate as `approved`, `missing`, `stale`, `unverified` or `invalid` and whether
Build may start ([checks](../specs/checks.md#approval)). The digest binds content, so approval survives a rebase or a
Git-free copy; the proof of source does not: in Git a `chat` approval counts only when the record was committed alone,
and a `PR #<n>` approval only when the helper sees that PR merged. Anything else is `unverified` and holds like a
draft until the user confirms the current content and the gate is approved again. A two-parent merge that brings a
side branch's record-only commit unchanged keeps the proof, since asking again for unchanged content after every merge
added questions and no evidence (#444); an octopus merge or a changed entry still proves nothing. The helper checks
content and proof, not authority; a trust or security change still needs a READY audit that names the design digest. Active folders were approved again once and archived folders keep their
Status lines, read by `approval <file>`.

Approval asks as little as the two gates allow (#444): routine changes and work within valid approvals ask none. Plan leaves a draft
intent, and Design exit asks once for every outstanding digest. Only an explicit approval of the shown proposal counts,
once. Re-approval asks once for every stale gate and shows the diff since the recording commit, or says
no approved copy is readable; Git-free, the approval turn is the confirmation, and a later session asks again only for
a folder not kept in the user's own working copy. A review stays valid across commits that only record approval or
move a change folder unchanged.

**Alternatives.** Upstream hashes quoted in each document body: the owner rejected them, since the agent rewrites them
on every approval. Approval as a merged documents PR only: breaks Git-free work and adds a round trip per gate. A
read-only `build-ready` over the old Status lines: leaves the stale-plan gap open. Ordering of approval commits: fails
Git-free and after a squash or cherry-pick. Approval through PR review alone: design approval, review and permission to
integrate are separate decisions.

**Revisit when.** Git-free approvals become common enough that one confirmation is a burden, a host offers its own
document approval record, or the record-only commit rule keeps failing after squash merges.

## Entry points and stages

**Choice and reason.** One model-invocable entry skill, `devflow`, keeps the routing description, targeting,
sizing, branch and approval gates, default push prohibition and helper path. It reads common guidance before
routing so the same details apply on both hosts. The always-on core is a separate file inside the devflow skill,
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
checklist for a multi-step gate). The resume stage is gone: continuing is answered from the artifacts.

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
hosts, and Codex never had these limits. Role limits hold by instruction. The helper's `delegation-check` before and
after each explorer and reviewer is a tripwire for the effects it can see, not isolation (#163); its contract and limits
are in [delegation check](../specs/delegation-check.md#delegation-check). Its cost on this repository (#424): `before` took 17.6 s and
`after` 10.7 s with a 3.55 MB manifest; with about 160 MB of old eval results and drafts in ignored folders `before`
took about 25 s, and moving them out of the work tree brought it to 21 s. The owner kept the check hashing ignored
files, where a delegate's write is still an effect, and set aside a lighter reviewer mode. Without a GitHub origin the
check is local-only and says the remote part is not applicable, rather than refusing every delegate there (#444); any
other failure to read `origin` still stops it. superpowers' fresh-context reviews and scoped briefs shaped the
[Delegation reference](../../skills/devflow/references/delegation.md).

**Alternatives.** Always delegating raises the cost of new contexts and reports; never delegating lets large
explorations fill the main context. Definitions for every role add a second delegation path for controls the
comparison did not show to matter. Pinning the after-check's git arguments in the skill text: git still reads planted
configuration, and a model drifts from exact arguments (#163).

**Revisit when.** Independent evidence confirms recurring gaps in a role, an after-check finds a delegated agent's
change or outside effect, or a call or spawn can set tool limits.

## Independent skills

**Choice and reason.** Decision interviews, prompt writing, and repository instructions are independent
skills shipped with the plugin. The lifecycle text names only `decision-interview`, which Plan Clarify and Design
choices call when material owner decisions remain after lookup. The skills' bodies mention neither devflow nor each
other, so they work in any repository.
Claude Code selects them by description; Codex CLI lists skills by name only unless `omit_skill_descriptions = false`
is set, so there a skill is chosen by its name or an explicit mention.

`write-prompts` ships one skeleton per frequent prompt kind in `assets/` (#549) and no longer audits prompts. The audit
procedure it carried since #325 (verdicts, SHA-256 and pass counting) is replaced by a self-check before handover, and
dispatch and execution stay with the caller. Trigger cases assert which sibling fires at the boundary between task
prompts and host-loaded instructions.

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
or host command rules ([host facts](../research/host-facts.md)). They start only when the user types them or configures
the host and differ between hosts, so delivery rules stay in the skills, the helper's `merge-impact` and GitHub server
protection, which both hosts share. Devflow's own ruleset requires zero approvals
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
(`risk-based-workflow`). Behavior cases run per minor release, not per PR, per patch or per model change (#444, #427): seven cases at three trials catch only
gross breaks, three need an OS sandbox, users receive changes only through a release, and no compared workflow tool
runs model evals on each change. A PR that changes gate or skill meaning names the changed behavior and how review
checked it; model compliance stays open until the next minor release run; a patch runs no paid evals (deterministic [patch evidence](../specs/packaging.md#release-evidence)).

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
