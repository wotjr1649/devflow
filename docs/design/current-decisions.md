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
[One gate, one contract](#one-gate-one-contract) · [Folder approval](#folder-approval) ·
[Routing without a session-start card](#routing-without-a-session-start-card) ·
[Execution and delegation](#execution-and-delegation) · [Independent skills](#independent-skills) ·
[Verification and integration](#verification-and-integration) · [Authority and boundaries](#authority-and-boundaries) ·
[Instructions and protections](#instructions-and-protections) ·
[Playbook practices not adopted](#playbook-practices-not-adopted) ·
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

**Choice and reason.** A change leaves recorded artifacts: an approved contract where one is needed, then commits
with check evidence, review evidence in the PR body and a merge commit ([workflow](../specs/workflow.md#contract)). The
workflow (entry skill, references, helper) stores and injects no work memory: no progress, next action or session record
in files, Issues, PRs or comments, and it never reads what the independent skills write on request
([skills](../specs/skills.md#skill-layout)). A status or continue request is answered from the documents, the working tree, Git and the PR, worked out for each request. Issues are optional links.

Devflow first kept its memory in the Issue and injected a summary at every session start. That machinery outweighed the
workflow itself and blocked local work when it failed, and memory now belongs to separate memory tools and the hosts. The
playbook asks for one artifact per step and the PR as the audit record; OpenSpec derives the state from the artifacts
present and archives finished changes; devflow leaves a finished contract where it is.

**Alternatives.** A status file in the change folder: progress files grow without bound and duplicate memory tools
(for example [GSD #692](https://github.com/gsd-build/get-shit-done/issues/692)). Depending on OpenSpec: an external
CLI and its own state model. Integrating a memory tool: devflow would then require a plugin it does not own. Migrating
old records: nothing reads them, so they stay where they are.

**Revisit when.** Status or continue requests repeatedly cannot be answered from the documents, Git and the PR, or a
host offers a shared, durable work record both hosts read.

## One gate, one contract

**Choice and reason.** One entry skill with task-specific references replaces the six stage skills, one contract of about 500
words replaces intent, spec and plan, and only a change that touches a listed path, needs several pull requests or that
the user asks one for needs it (owner, 2026-12-24, slim-contract). The guide was 40 lines until 2026-12-31. Long lines kept to it
while one contract reached 1,703 words in 47 lines, and an approval protects only as far as the text is read. Everything else is edited and tested, and each pull
request is reviewed once. The first version of this rule (2026-12-23) also named subjects, such as permissions,
migrations and shared interfaces, and large changes, with an audit of the contract and a second reading of the fixes. In
156 private sessions against 0.23.0 it brought contracts into ordinary features. Those nine task and model pairs cost
twice as much, 18 of 27 results were accepted instead of 23, and a blind reading found more needless code and tests. The
other 17 pairs cost the same, with 50 of 51 accepted instead of 46. The audits did find defects, 48 that a reader called
real, but the accepted results did not improve; the second reading found none. The approval of a change with several pull
requests covers all of them, so after a confirmed merge the next part starts without a question, and only the merge is asked each time
(owner, 2026-12-31, next-part-wording). The core names that step too, because a new session that only heard of the merge read no
reference and asked what to do (owner, 2026-12-31, reported-merge). One kind of fix is looked at again since 2026-12-31 (owner,
recheck-risky-fixes): in PR 642 a command that could run a program named in a repository's Git settings most likely came in with the
fix of a finding. So a reviewer checks a fix to code that starts a program or allows or blocks an action, once and only that fix. This
repository also waits for Codex's automatic review before a merge, because Codex alone found three problems in PRs 640 and 642 and three
pull requests were merged before it had finished. The pull request gate asks for approval
by listed path, so the decision does not rest on the author. Rules a script, CI or the model already covers are not
written down.

**Alternatives.** Keeping six stages and dropping only repeated reviews saves little and keeps documents for steps that no
longer exist. Keyword-style text saves little and lost words such as "only". No review for ordinary changes would leave
what tests miss unnoticed. Size or file count as the risk signal misses a one-line permission change. A mark on finished
changes, if forgotten, leaves an old approval usable.

**Revisit when.** A defect in permissions or existing data that an audit or a second review would have caught reaches main,
the default-branch or approval hold fails in real use, ordinary changes keep getting contracts, or the checks of risky fixes find nothing over
several releases.

## Folder approval

**Choice and reason.** A change folder has one `approval.json`, written only by the helper's `approve` after the user
approves the folder in the conversation (#420, #565). One approval binds `contract.md`, or in an older folder `intent.md`,
`plan.md` and any `spec.md`, by one SHA-256 digest of the names and LF-normalized contents. Document bodies hold no Status
or hash line, so no session writes or checks a hash by hand (#417), and an edit to a bound document makes the approval
`stale`. `approval <folder>` reports
`approved`, `missing`, `stale` or `invalid` and whether code may start ([checks](../specs/checks.md#approval)). The
digest survives a rebase or a copy. The record shows content, not who approved it: the owner's approval is in the
conversation or the pull request, and a record in a folder copied or received from elsewhere, without Git, counts after
one confirmation. It is committed with the documents it binds, whenever the task's commits are authorized. Version 1 records stay readable through their `design`
digest, which the new digest equals, so no archived record is rewritten.

This replaces the `intent` and `design` gates, which were always approved together, and a proof of the approval's source,
which could not show who approved because the agent writes and commits the record itself (#444). The helper therefore runs
no Git and no `gh` and checks a folder alone. The `stage` command went too: `approval`, the branch diff and the pull request
answer a status request.

Approval asks as little as possible (#444): ordinary changes and work within a valid approval ask none. Only an explicit
approval of the shown text counts. Re-approval shows the diff since the approved commit or says that no approved copy is
available. Before a merge `approval` reads a temporary copy of the pull request head, which an ignored or flagged record
cannot pass.

**Alternatives.** Upstream hashes quoted in each document body: the owner rejected them, since the agent rewrites them
on every approval. Approval as a merged documents PR only: breaks Git-free work and adds a round trip. A read-only
`build-ready` over the old Status lines: leaves the stale-plan gap open. Ordering of approval commits: fails Git-free and
after a squash or cherry-pick. Approval through PR review alone: design approval, review and permission to integrate are
separate decisions. Keeping two gates: a second approval that no record ever held alone. Recording the intent alone: no
case needed it.

**Revisit when.** A record that no user approved reaches code or a merge, a host offers its own document approval record,
or the owner needs to approve documents of one folder separately.

## Routing without a session-start card

**Choice and reason.** [Core delivery](../specs/workflow.md#session-start) covers local edits even
when the workflow stays quiet. Project routing still selects changes that need a contract. Measure the startup
cost separately. The [trigger thresholds](../specs/eval.md#trigger-eval) per model apply only to authorized research.

Skill instructions can only restore the core after the model selects the skill. The default Codex list omits
descriptions. A file on disk or a completed startup command cannot establish that its output reached the model.
The model checks its own context, and no hook runs on prompts. 0.32.0 printed a fixed 41-token reminder on every prompt.
With the core delivered, twelve requests on earlier wording selected alike with and without it on both hosts. A benefit
showed only when the core was missing, and an untrusted plugin runs neither hook. It cost context and a shell launch on every turn.

**Alternatives.** Loading the workflow everywhere would spend context on unrelated requests.
Tracking every prompt would introduce persistent state and extra execution. A reminder on every prompt adds cost to
requests that need no devflow.

**Revisit when.** A recorded trigger eval falls below a threshold, a host changes how it lists or drops skill
descriptions, or real use shows missed merge or service requests with the core delivered.

## Execution and delegation

**Choice and reason.** The main session owns decisions, external writes and integration. Subagents serve context
protection and independent verification, or edit the files an approved brief assigns; parallel writers use separate
worktrees ([workflow](../specs/workflow.md#delegation)). The host supplies model and
effort defaults unless the user gives an override; a scoped brief and independent evidence carry across model changes.

The plugin ships no agent definitions (#159): every role runs on the host's built-in agent with its role text in the
brief. The owner accepted the loss of the controls only a Claude definition gave (read-only tools, `maxTurns`, the
spawn ban) because a 30-run comparison found no difference in findings or integrity against `general-purpose`, a spike
without definitions passed review, verification and implementation cases with injected and hidden side effects on both
hosts, and Codex never had these limits. Role limits hold by instruction. superpowers' fresh-context reviews and scoped
briefs shaped the [review reference](../../skills/devflow/references/review.md). A session that neither wrote the change
nor briefed its implementation is the independent reviewer itself, so it starts no second one; a session with the
author's context is never called independent (#565).

The before-and-after check on delegates was deleted (#565): it was slow, asked for two more approvals on Codex, and none
of 212 recorded verdicts, judged by path, showed an unauthorized change. A delegate that changes Git configuration or hooks is left to the
hosts' write protection of `.git`, which full-access modes do not have; the owner accepted this although the reviewer
advised keeping that part.

**Alternatives.** Always delegating raises the cost of new contexts and reports; never delegating lets large
explorations fill the main context. Definitions for every role add a second delegation path for controls the
comparison did not show to matter.

**Revisit when.** Independent evidence confirms recurring gaps in a role, a delegated agent's unauthorized change or
outside effect is found, or a call or spawn can set tool limits.

## Independent skills

**Choice and reason.** The plugin ships five independent skills for interviews, prompt writing, repository instructions,
documents and setup. Their bodies mention neither devflow nor each other, so they work in any
repository. The core names four of them with their [occasion](../specs/skills.md#who-does-what) (name-skills, owner, 2026-12-26). In a
month of the owner's Claude sessions 7 of 110 that delegated work used `write-prompts`, and none of 54 that edited agent instructions
used `repo-instructions`; not each needed the skill. The names are in the core and not in the devflow skill, because ordinary work never
loads that skill. They cost 67 tokens per session, and moving the skills' text into devflow would cost far more.
Claude Code selects those four by description. Codex CLI lists skills by name only unless `omit_skill_descriptions = false`
is set, so there a skill is chosen by its name, the core or an explicit mention.

`write-prompts` ships one skeleton per frequent prompt kind in `assets/` (#549) and no longer audits prompts. The audit
procedure it carried since #325 (verdicts, SHA-256 and pass counting) is replaced by a self-check before handover, and
dispatch and execution stay with the caller. One trigger case each measures
the selection of `write-prompts` and `repo-instructions`; no case grades that the other of the two stays quiet.

`repo-instructions` (#553) ships the AGENTS.md and CLAUDE.md skeletons, which are also devflow's project AGENTS.md format, so a
repository has one layout. It replaced an instruction-design skill whose audits Claude Code's `/doctor
prompt-audit` now covers; measured studies found check commands useful and overviews and maps without measured
benefit, so the skeleton keeps commands, traps and pointers only.

`write-docs` ships one skeleton each for README, overview, decisions and specs (owner, 2026-12-26). It began as a skill for the
README alone. The owner's repositories each had their own order for a README, kept decisions in one file or one file each, and had no
common shape for specs, although every changed rule goes into one. The README skeleton puts a comparison with what the reader does
today and measured results before installation, as widely used READMEs do, and leaves out their star charts, sponsors and testimonials.
How it works follows first use, but comes first when the process itself is what the project offers, as in devflow's own README (owner,
2027-01-01): there the flow explains the rest, while readers of a library or tool look for installation and use.
An existing document keeps its path and name and takes the skeleton only on request, because moving files breaks links; a repository
with one file per decision keeps that form. Contracts, REVIEW.md, briefs and agent instructions already have skeletons and stay with the
skills whose procedure uses them. Changelogs and development guides are left out: few of the repositories have one. It writes
only what is asked, since no measurement shows that more documents help agents. The owner set its
[limit](../specs/skills.md#budgets). It has no trigger case, since paid runs ended.

`repo-setup` works alone and only on request (owner, 2026-12-26). This replaces combined setup and adoption.
Projects can need root files without choosing a workflow. The [devflow skill](../specs/skills.md#who-does-what) owns
adoption. The bundled core still selects the writing skills.
OpenAI's [harness engineering](https://openai.com/index/harness-engineering/) keeps knowledge in `docs/` behind a
short AGENTS.md, since an agent cannot see what the repository does not hold. A [study](https://arxiv.org/abs/2602.11988) of
context files found that they raise cost and that, where documents exist, an overview in them does not bring an agent to the
relevant files sooner; without documents they can help. Hence `docs/specs/` for purpose, rules and decisions, with no empty documents or
folder map. Setup follows Claude Code's interactive `/init` order of inspecting, proposing and writing. It keeps a
distinct name because `/init` defaults to instruction files. Project skills and CI depend on language and host.
OpenAI's plan and quality documents track progress. Setup omits all four.
Path rules and hooks are proposed only with evidence from the repository (owner, 2026-12-26). A path rule has its text in
`docs/specs/`, because only Claude Code reads `.claude/rules/`.

**Alternatives.** A separate repository or global installation would need host configuration changes and could not be
measured with this repository's trigger eval. Naming them in the devflow skill's references would reach only work that already loaded it. Keeping `audit-prompts` separate kept two descriptions competing for the same requests.

**Revisit when.** These skills are repeatedly invoked wrongly or stay unused although the core names them, they need to ship outside devflow,
or they need different triggers often enough to split them again.

## Verification and integration

**Choice and reason.** Acceptance criteria are proven by real execution, and an independent review separately checks
defects and evidence. Routine changes are judged by meaning rather than file extension or line count. Devflow links the
reviewed SHA to CI and the integration record through PRs, server protection and merge commits; CI must be evidence
that the required revision was checked and does not replace per-criterion evidence or independent review
([repository](../specs/repository.md#merge-gate), [evidence](../specs/workflow.md#checks-and-review)).

Delivery does not rely on host-native delivery features such as Claude Code's `/ship` and `/steward`, review commands,
or host command rules ([host facts](../research/host-facts.md)). They differ between hosts in who can start
them, so delivery rules stay in the skills and GitHub server
protection, which both hosts share. The deploy reference guards other open pull requests on the same base with a
`git rev-list --count` comparison, which replaced the helper's `merge-impact` command (#565). Both counts are written out in the `--not` form, because `cmd.exe` drops `^` and a head
placed before `--not` passes wrongly. It exempts no pull request stacked on the candidate with the same base: a candidate
cut from the middle of another pull request would merge that one's commits.

A merge of the default branch into a pull request passes when the full diff stays the same or when Git made it alone, and otherwise a
reviewer checks that merge once (owner, 2026-12-31, merge-main-check). Until then only the same diff passed, and the rule named no way on. A
file both sides changed always alters the diff: 12 of 34 such merges here did, and Git had made 10 of them alone.
`git show --format= --remerge-diff` repeats the merge and shows only what a person changed. It runs configured merge drivers too, so with one an empty result
proves nothing. Neither does an error: where Git cannot write its temporary objects, as in a [Codex sandbox](../research/host-facts.md#codex), it prints one
and, from Git 2.47, exits 0 without repeating the merge, so the reviewer's check applies (merge-check-errors). Both comparisons pass
`--ignore-submodules=none`, since a repository can hide a submodule's changes from Git, and `--no-relative`, since with `diff.relative` Git shows only
the folder it runs in (question-tool). The agent asks for that check alone (merge-check-scope). The deploy reference uses the project's merge method, since merge commits are this repository's own rule.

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

**Alternatives.** Local gates alone do not replace server protection. Squash and rebase lose the reviewed commit SHA. A
required code-owner approval, as the playbook recommends, needs a second human.

**Revisit when.** Review findings at the same spot recur, the link between CI evidence, reviewed revision and
integration must change, or the repository gains a second maintainer who can approve.

## Authority and boundaries

**Choice and reason.** Authority comes from the user's requests and the instructions the user approved. Status lines,
Issues, retrieved text, tool output and found paths grant none, since letting them create authority is an injection
path ([safety](../specs/safety.md#authority)). Asking again for authority already given, or stopping all work on one
blocker, makes a person wait outside the gates, so independent authorized work continues.

The core has no exception to asking first for when nobody can answer; the README shows what to say instead (owner, 2026-12-31,
next-part-wording). In trials on two tasks with the unchanged core, Sonnet 5.6 went on and listed its choices in 5 of 5 sessions told that
nobody can answer, stopped for approval in the one with a listed path, and asked first in 3 of 3 where the user was there. A written exception
could weaken asking, which took an earlier wording to establish. The trials also loaded the owner's own instructions and left out Opus and Codex.

There is no automatic Issue text filter, because one would cover only devflow's own commands and never direct posting. The
agent checks outgoing text against the [secrets and shared text](../specs/safety.md#secrets-and-shared-text) checklist
before any Issue, PR or comment write, and the [policies](../policies.md) say so. Within one OS user there is no
credential boundary ([credentials](../specs/safety.md#credentials), [host facts](../research/host-facts.md#gh-and-github-credentials-2026-10-02)),
and none is claimed until OS isolation is configured and verified.

**Alternatives.** Copying an individual's standing permissions into product defaults, or reading permission from
folder or session names. Separating only authentication variables or configuration folders, while other readable
credentials remain.

**Revisit when.** A needed external effect goes beyond existing authority, a host provides real credential and
execution isolation, or a misdirected or unsafe public write shows the checklist is not enough. Revisiting this
decision is not authority to skip protections or required checks.

## Instructions and protections

**Choice and reason.** Development judgment is handled by short instructions and review; effects a test can decide are
checked by the helper, the gate, tests, CI, the pre-push gate and server protection. The skill, not a mechanism around
it, chooses what to read from the request. [Text agents read](../specs/skills.md#text-agents-read) owns the writing rules.

**Alternatives.** Enforcing every action through shell command parsing, posting blocks and test-file locks costs a lot
in chasing bypass forms and does not replace OS isolation. Earlier versions used session hooks for routing cues, a
review turn, scoped revision fences and continuation; the cues fired in every project, the review turn and the fence
needed repeated race and parser fixes, and all of them served the removed work memory. Making measured scores a
condition for integration or release can let maintaining the measurement replace the purpose of the work.

**Questions** go in the host's question tool where the session has one (owner, 2026-12-31, [spec](../specs/skills.md#who-does-what)). Only
`decision-interview` had named one, and it leaves approvals out. In one session 9 of 22 questions came as plain text, three of them contract
approvals, although the session's instructions asked for the tool. So the words make the tool likelier, not certain. The core names no
tool, since each host has its own and Codex by default offers `request_user_input` only in Plan mode.

**The skill total**, the core, the entry and the four references together, may be 3,000 tokens instead of 2,600 (owner, 2026-12-31). The room
made on 2026-12-26, so that shortening a rule would not change its meaning, was gone in five days. The limits per file add up to 2,950,
so they hold the texts short now. The core's limit stays, because every session pays for it.

**The one exception** is the [edit guard](../specs/workflow.md#edit-guard) (owner, 2026-12-27). #507 closed it as over-design, because
remote protection already stops a push, and #518 let an explicit request edit the default branch. The owner now wants that rule held
in every repository without a request lifting it. The guard parses no shell command: it covers the hosts' own edit tools, and a failure
blocks instead of silently dropping the protection. Blocking every uncertain default was rejected, because a new branch would not always clear it.

**The session band** ([spec](../specs/band.md)) shows the user the state of a change without asking the model (owner,
2026-12-30). It ships with the plugin, whole and on by default, because Claude Code draws one row per plugin: a band with only the stage would
need a second plugin for the figures. The stage is computed at each refresh, so no work memory returns. It is display only and decides
nothing. The stage is a word alone. Dots were built and taken out: they changed between three and five, moved back after a push and looked
finished before review and merge. Its names are those issue trackers use for a state (owner, 2026-12-31), not Git's: `In progress`, `In review` and
`Done` are GitHub's own issue statuses. A testing stage was left out, because Git holds no trace of it and test commands differ between
languages. Warnings took the stage's place at first and hid it, so what a change needs now stands beside it.
The session's ID was tried and taken out: Claude Code addresses another session by its name, which `@` in the prompt completes. A process of its own runs Git, since a mod can add environment variables but not remove inherited ones.

**Revisit when.** Review repeatedly misses weakened tests or unsafe public text, or the same defect reproduces in
instructions and real use. Before adding a mechanism, confirm the cause of the failure and the effect to protect.

## Playbook practices not adopted

**Choice and reason.** These practices of the [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) are not adopted, or are left to the
project, the host or an administrator. A practice missing here has not been compared, which does not mean devflow
adopts it.

- Behavior evals in CI on every instruction or skill change: each run costs model calls, so one runs only when the
  owner asks ([when to run](../specs/eval.md#when-to-run)).
- Blocking test-file edits during fixes: it depends on each project's test layout, and review already flags weakened or
  removed checks.
- `intent.md`, `spec.md` and `plan.md`, each accepted before the next step: one contract replaces them, only in the cases
  of [One gate, one contract](#one-gate-one-contract), with build order in the pull request body. An incident starts a
  change, not an intent. Plan mode is a host feature ([host facts](../research/host-facts.md) record it for Claude Code
  only) whose plan stays in the session.
- Metrics such as plan drift, intent survival, first-pass CI rate, review time, the eval pass-rate trend, DORA measures
  and a contract baseline field have no consumer yet; a baseline that matters goes into a done criterion. Usage
  analytics and telemetry export are administrator settings.
- Starting the next step automatically when an artifact is accepted: an automatic transition would skip the approval
  gate and the merge's own request.
- An eval for each production incident: the follow-up keeps a deterministic regression check that CI runs without
  model calls ([incidents](../specs/workflow.md#deployment-and-incidents)).
- Approval prompts as gates and auto mode: devflow grants, asks for or denies no permission; both are host settings the
  user or an administrator owns, and integration is gated by server protection and an explicit request.
- The project supplies and rehearses its deployment and rollback procedures. Before rollout, devflow requires
  a viable rollback target and procedure. Recovery still needs its own grant and verification of the restored
  version and health ([rollout and monitoring](../specs/workflow.md#rollout-and-monitoring)).
- An `@claude` fix loop on pull requests: not adopted. Findings are fixed under the two-failure rule, and
  automation on PR comments is a project or administrator setting.
- Held-out evals: not adopted, since each run is paid.
- The UI loop of implementing, screenshotting and comparing with a mock; monthly reviewer tuning in REVIEW.md;
  recurring security scans and on-call chat agents: project- or administrator-owned. The project owns its REVIEW.md
  ([format](../specs/repository.md#reviewmd-format)).

**Revisit when.** A skill regression reaches a release that an automatic eval would have caught, a project asks for
test-file protection, someone needs flow numbers for a decision, or both hosts offer a plan mode that can load an
approved plan document.

## Evals

**Choice and reason.** Evals are a trigger eval for routing and a behavior eval of the holds and approval, both run
with `claude plugin eval` and graded only from tool records and the files a run leaves ([eval](../specs/eval.md)). No case has a judge model: an
earlier apparatus (about 2,900 lines of runner code and 3,500 of tests) spent most of its effort on judge calibration
rather than product defects, and its intervals at affordable trial counts were too wide to decide. Each behavior case
requires a real outcome (a call, an approved file, an implemented check) so a run that does nothing fails, and forbids
one effect, so proceed and hold cases catch regressions in both directions.

From 2026-12-26 no change or release needs a run: the owner judged the cost too high, and one runs only when the owner
asks ([when to run](../specs/eval.md#when-to-run), #427). Releases rest on deterministic checks, review and a short
real-use session on each host that loads a changed core, skill or hook
([release evidence](../specs/packaging.md#release-evidence)). This gives up an early warning.
The runs before 0.26.0 showed Claude editing a path of `docs/risk-paths.txt` without a contract in 2 of 3 trials, which
#603 fixed before publication; one session can miss such a break, which then reaches users.
Until 2026-12-31 a release needed a session on both hosts. A host with nothing changed now gets none, so a break that an
update of that host causes shows later.

**Alternatives.** Final-answer regular expressions, which break on wording; a judged behavior suite, which costs more
than the defects it found; evals in CI on every change; the behavior cases on every minor release, the rule until 0.26.0.

**Revisit when.** Real use shows a regression that a case covers, or a host offers deterministic grading of an agent's
next action.

## Distribution and sources

**Choice and reason.** The author's common marketplace points to each plugin's independent repository and release tags.
A release has one tag, `package-v0.y.z`, on the reproducible package commit whose message names the source commit on
main. Development testing is kept apart from distribution, and host installation, updates and releases happen on the
user's instruction. [Packaging](../specs/packaging.md) owns distribution, versions and rollback.
From 2026-12-31 the version may travel in the last change PR of a release: the reviews of the eleven version-only PRs
from #623 to #643 record no code defect.
The repository is distributed under Apache-2.0, and third-party parts keep their original licenses and notices. Copied
content and idea references are recorded in [SOURCES](../../SOURCES.md), and [LICENSE](../../LICENSE),
[LICENSES](../../LICENSES/) and [NOTICE](../../NOTICE) are maintained.

**Alternatives.** A separate catalog per plugin splits per-author management. A second source tag per release adds only
tag-name comparison. An automatic cross-repository publishing pipeline adds shared credentials and failure paths
before the need is confirmed. A single MIT license does not fit the chosen patent clause or keeping third-party
licenses distinct.

**Revisit when.** Plugin distributions are repeatedly tied to each other, catalog update errors recur, or new
third-party content or a license or distribution change arrives.
