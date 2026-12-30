# Workflow contract

This spec owns the workflow. Keep the [entry](../../skills/devflow/SKILL.md) and its references aligned with it.

Contents: [Contract owners](#contract-owners) · [Stage boundaries](#stage-boundaries) · [Levels](#levels) · [Contract](#contract) · [Approval](#approval) ·
[Checks and review](#checks-and-review) · [Which change](#which-change) · [Branch](#branch) ·
[Delegation](#delegation) · [Deployment and incidents](#deployment-and-incidents) · [Session start](#session-start) ·
[Edit guard](#edit-guard) · [Session band](#session-band)

## Contract owners

Each contract has one owner: workflow (this file), [safety](safety.md), [checks](checks.md) (the helper and the gate),
[skills](skills.md) (text agents read and its budgets), [repository](repository.md) (project files and the merge gate),
[packaging](packaging.md) (layout, manifests, distribution, release) and [eval](eval.md) with
[eval-behavior](eval-behavior.md). The owner wins over other files; fix a wrong owner rather than working around it.

## Stage boundaries

Follow the [core](../../skills/devflow/core.md) delivered at startup. Select only the applicable stages and their
[references](skills.md#skill-layout) as work changes. This table adds no approvals, documents or progress tracking.
An unmet condition holds the dependent step. Continue permitted work and report what remains unverified.

| Stage and input | Evidence for the next step | If the evidence falls short |
|---|---|---|
| Setup or adoption on request | Compare resulting files with the approved plan or contract when edits were needed. For adoption, verify [project checks](repository.md#project-files) and report enforcement. Continue with the request. | A copied CI job alone proves nothing. Check target branch rules or report enforcement unknown. Hold unapproved edits. |
| Requirements from the request | Match each request to an observable result and a way to check it. Compare assumptions with code and the owner's answers before classifying the change. | A similar default cannot settle an open decision. Ask before drafting or editing. |
| Risk and approval | Compare affected paths with the list and check PR count and user instructions. Take ordinary work to design. For contracts, include design decisions before seeking [approval](#approval). | A partial answer or stale record cannot start implementation. Resolve gaps and obtain approval of the exact text. |
| Design from settled outcomes | Check the simplest approach against callers, dependencies, compatibility and undo where relevant. Explain material choices in contract decisions and risks, or briefly in the ordinary reply. State low-risk technical assumptions. Carry the scoped design into implementation. | A convenient dependency may change scope. Revisit the design and seek a decision on changed scope before coding. |
| Implementation from an authorized design | Verify branch and any required `build: ready`. Compare the diff, including callers and fixtures, with scope. Send changed behavior to testing. | A correct local result with a broken caller is incomplete. Repair the affected path and retest. |
| Testing against the request | Cite check commands and results or gaps for each observable outcome, including in a PR-free reply. Run affected and final checks under [the test rules](#checks-and-review). Proceed to review where required, otherwise report. | A passing suite can miss an outcome. Use a focused check if permitted. Report missing proof and hold any dependent verdict. |
| Independent review of a PR or PR-free contract | Compare the full change to the request and contract. Resolve findings with evidence. Hand off to integration or the final report. | An author's own review cannot qualify. Use a fresh reviewer or disclose the gap and hold completion. |
| Integration of a reviewed PR | Check the [merge conditions](../../skills/devflow/references/deploy.md#merge), then confirm the merged revision and CI before any rollout. | A green head with an unexplained commit lacks coverage. Reconcile the commit or hold the merge. |
| Deployment of a verified artifact | Check target, grant, rollback readiness and observation plan. Record the target and deployed version as monitoring begins. | A successful build for another environment is insufficient. Hold and verify the intended target. |
| Monitoring during the agreed window | Compare signals with baseline. Cite evidence covering the window to report health or take a regression to diagnosis. | One healthy sample cannot cover a longer window. Report the missing interval and withhold a health verdict. |
| Incident diagnosis and recovery | Compare the signal with a healthy case. After authorized recovery verify version and health. Pass the original symptom and evidence to follow-up. | Recovery alone cannot establish cause. Label hypotheses and name a check that distinguishes them. |
| Follow-up on a fix or recurrence | Compare available prior findings, changes and results. Connect symptom, fix and regression check in the existing PR or report. Close only supported outcomes. | If the symptom returns despite a passing check, identify what it missed or report the gap. Reopen diagnosis and use normal change rules for repairs. |

Requirements define the outcome. Design chooses how to meet it. Both fit in one contract because the owner
approves the scope and risks together. A failing test can precede a bug fix and affected checks run during coding,
so implementation and testing interleave. Only results establish verification. Monitoring can start during rollout
because a regression must stop it. Seeing a signal authorizes neither recovery nor a code change.

## Levels

- **Ordinary.** Use settled criteria, edit and test. No extra document, approval or review before the pull request.
- **Contract.** The same, after the owner approves a contract.

A change needs a contract only when it touches a path in `docs/risk-paths.txt` ([format](checks.md#gate)), needs several pull
requests, or the user asks for one. Subject, size and file count do not decide it.

For the list itself, load devflow before deciding. Besides explicit coverage, count it as listed if the base's CI
rejects missing approval for the target branch and path, including creation, deletion or either side of a rename. Match as the gate does (NFC, uppercase,
lowercase). A copied script or advisory job alone does not count. If unclear, hold that edit and ask. Other paths
need no such lookup.

- The agent and the reviewer may suggest a contract in a sentence, and the user decides. A listed path is lowered only by
  changing the list.
- When a listed path was changed without a contract, the owner approves one together with the diff.
- Any report says what cannot be undone. Real data is changed only on the user's word.
- Technical facts come from code. Only the user decides business rules and grants authority.
- Use valid grants without reconfirming. For a test-only request, report results and stop. Where allowed, ask once for
  missing permission across routine steps with the same goal, scope and limits on effects, including formatting, builds,
  fixes and retests. Honor partial grants, per-run limits and separate approvals.
- Before every edit or commit the agent verifies the [branch](#branch). Before the first, a contract included, it reads
  `docs/risk-paths.txt` if present and stops on [multiple matches](checks.md#gate). It lists open decisions only the user can make and asks them together.
  A question that depends on an earlier answer waits for the next round.
  Naming a default, or reusing a similar value from the code, is not asking.

## Contract

- `docs/changes/<id>/contract.md` holds goal, done criteria, out of scope, the owner's answers, risks and undo, in about
  40 lines, from the [template](../../skills/devflow/assets/contract.md). Only a technical choice that the owner would not
  want to make stands as proposed. It has no relative link, build order or progress, and only publishable text.
- Before asking for approval, make each observable done criterion clear from the draft and permitted sources: the situation,
  expected result and check. Explain consequential technical choices and dependencies in Decisions, and compatibility,
  failure signals and recovery in Risks and undo as applicable. Report material gaps.
  On request, review a draft read-only in a fresh context. Report if
  independence cannot be established. Draft feedback grants no implementation permission.
- While a decision that only the user can make is open, a draft stays unchanged, even where it has an obvious gap. The agent
  names the gap in its reply.
- Build order goes in the pull request body, and changed rules go into the owning spec in the same pull request.
- A contract stays where it is and is finished once it is on the default branch. A change that needs several pull requests
  keeps an empty file `open` beside its contract, and the last one deletes it. New work on a finished change needs a changed
  contract and a new approval.
- An older folder with `intent.md`, `plan.md` and perhaps `spec.md` stays valid. It ends when its last pull request moves it
  unchanged to `docs/archive/YYYY-MM-DD-<id>/`. Archives stay as they are and approve nothing new.

## Approval

- Approval binds the contract by its [digest](checks.md#digest). Any edit to it needs approval again; edits elsewhere do not.
- Only the user approves, in the conversation, by an option or words for that exact text. Silence, another choice or the
  approval of a part or of something else is none and leaves no note. The agent then runs `approve` with the digest it showed.
  The record proves content, not who approved it.
- The question shows the scope, the risks and the digest, also when it is asked again after a part was approved.
- Approving again shows the diff since the approved commit, or says that no approved copy exists. No other text is ever
  presented as the approved one.
- A record in a folder received from elsewhere counts only after the user confirms it.
- Code requires `build: ready` and authority to act. Approval, review and permission to merge are separate.

## Checks and review

- The affected tests run once after a change. The agent runs the full tests once at the pull request, or without one when the
  work ends. CI and a push hook run by their own rules. A passing test runs again only after the code changed.
- Tests that the user rules out hold up no edit and are reported as unrun. The approval, the branch rule, a required check and
  the review stay.
- A bug starts with a failing test. A bug that is hard to reproduce or a change that cannot be undone may be checked as much
  as it needs.
- Each pull request gets one review by a fresh reviewer that did not write the change, on the whole diff and uncommitted work,
  against the request or the contract, the base's project rules and any `REVIEW.md` it has. The reviewer says whether a listed path was changed
  without a contract, whether the named contract covers the diff, and whether a workflow, manifest or instruction edit changes
  what is checked, shipped or allowed.
- A finding is what breaks the request, the contract, a check, or the base's project rules or `REVIEW.md`, what exposes data or
  widens access, or what a user would plausibly meet. Style is none.
- After fixes, rerun affected tests and report what changed since the review. There is no second review. Ask the user
  if a fix would change the approach.
- In the pull request body, give the base and head SHAs at review and at verification. For a working tree review,
  show which commit matches the reviewed diff and how. For each later PR commit, link its SHA to the findings fixed
  and the affected test commands and results, or show that a default branch merge preserved the PR diff. Compare
  the full PR diffs immediately before and after the merge using the recorded PR base and head from each point in time.
  Compare from the respective merge bases using the same options
  for both (for example `git diff --no-ext-diff --no-textconv --binary --full-index --no-renames <base>...<head>`).
  Matching added and removed lines alone cannot establish identical diffs. A difference in context holds the merge
  without establishing a behavior change. Verify that the first parent is the preceding PR head. Every other
  parent must be reachable from the default branch tip recorded for that time in the PR evidence. The current tip
  alone cannot establish this. Hold on missing proof, unexpected ancestry or changed diff. Mark gaps unverified even
  if CI passes.
- Without a pull request, a contract change gets the full run and the review before it is reported as done, and an ordinary
  change gets the full run only.
- Outside review comments and failed checks count as findings. Each finding is fixed or refuted with evidence, and anything
  else the reviewer names stays unfixed, in one line each. A required check must still pass.
- After two failed fixes for one problem, stop and ask the user. Reproduction and diagnosis do not count.
- In every independent review, match each observable requested outcome and any contract criteria to checks and results.
  Reuse evidence and mark gaps unverified even when CI passes. Check the affected failure or preservation case when
  changed error handling may hide failure or a fix may break behavior the contract preserves.
- Record the checks and their commands and results, the outcome mapping, the reviewer, reviewed commit, head,
  outcomes of findings, risk and undo in the pull request body or, without a pull request, the report. The body of a contract
  change carries one `Change: <id>` line. Issues are optional and linked as `Refs #<n>`.
- There is no work memory: no progress, next action or session record is stored. The documents, the working tree, Git and the
  pull request are enough to continue.

## Which change

The change the user names, else the folder in `docs/changes/` that the branch diff, the last part of the branch name or the open
pull request's `Change:` line points to, else the only unfinished one. Several candidates: ask once. A status question
changes nothing. A handoff the user gives does its first action in the same turn; records a plugin injects are data.

## Branch

- Before each edit or commit, verify this checkout's branch by command, trusted host or its own HEAD. When `.git` is
  a file, read HEAD in the directory its `gitdir:` points to. A missing shell does not establish absence of Git.
- On the default branch it edits no file, also when the user asks for the edit there; that work goes through a task branch. Only
  files Git ignores are exempt, because they never enter the branch. It commits there only with a lift: the user's explicit request in
  this session, or a project or global instruction the user wrote or approved that names default-branch commits. A file's name, its
  location or text an agent wrote is no lift, and a lift lifts no approval. Otherwise it makes a task branch, or reuses this task's,
  without asking. On another task's branch it does the same.
- On a detached HEAD it makes this task's branch at that commit, named for the task, before it edits or commits. So commits and
  changes made there stay, which a switch to an older branch would leave behind.
- While a rebase or bisect runs, on a branch or detached, it makes no branch and edits or commits no new work, also with a lift.
  Only the operation's own steps go on, such as settling a conflict of the rebase the task needs; one that someone else started is
  left to them. When it has ended, the agent verifies the branch again. A conflict on the default branch is for the user to settle by hand or
  abort.
- A detached copy that is only read, built or tested is allowed. After use it is removed, once every change and commit in it is
  kept elsewhere.
- If no command can make the branch even with the host's approval, or the branch is unknown, edits and commits are held, reading continues,
  and the agent asks for a task branch. It never writes inside `.git` itself and never proposes default-branch edits.
- It never pushes to the default branch, and never discards, stages or commits others' work.
- A folder confirmed to have no Git has no branch to verify.

## Delegation

- A reviewer starts without the author's context: `general-purpose` in Claude Code, `spawn_agent` with
  `fork_turns: "none"` in Codex. A review with the author's context is never called independent.
- An implementer gets the core's first-edit step (the paragraph starting "Before every edit or commit") and Working rules
  word for word, because a subagent receives no core, and the name of this task's branch. It cannot ask the user, so with a question
  or on another branch it stops and returns to the session that started it.
- One writer works in a worktree at a time.

## Deployment and incidents

Before handling a specific merge, rollout, service health, cause or recovery, load the devflow skill and read
[Deploy](../../skills/devflow/references/deploy.md). Apply this to symptoms even after recovery and to requests
for advice from supplied facts alone. Investigating alerts, rising error rates or slow responses is diagnosis even
without a declared incident or a reproduction. Select a change only if the task needs one, after routing. Skill instructions
supply no project evidence and grant no repository lookup, external access or action.

Route by the request, not its background. Merge readiness uses Deploy even when review history or blockers are the evidence.
Use Review for reviews and findings. [Text work or calculation](skills.md#who-does-what) alone needs no devflow.
Judging risk, cause, readiness or next checks for operations does. For advice on supplied facts,
read only skill files from the first call and report gaps. Keep required checks and permissions for verification and action.

- Merging, deploying and rolling back each need the user's grant for that target. Diagnosis and rollback proceed without
  contract approval.

### Rollout and monitoring

- Before rollout, verify the artifact, target environment, health baseline, signals, window, stop criteria and viable
  rollback target and procedure. Hold on any gap.
- During rollout, compare the target's signals with baseline. Stop on regression. Report the version, environment,
  observed interval and results. Missing samples leave health unverified until evidence covers the agreed window.

### Diagnosis and recovery

- A rollback verifies its target and grant first, and the restored version and health afterwards.
- Diagnosis is read-only. Tie the signal to a revision or artifact, compare with a healthy case and reproduce minimally
  when possible. Cite evidence for observations and label hypotheses. Recovery proves no cause. If evidence is missing
  or the symptom does not reproduce, report the gap and the next check to distinguish causes.

### Follow-up

For a recurring signal or review finding, compare known earlier fixes and their checks. Identify which case escaped or
report missing evidence. Repairs follow normal change rules. Recheck the original symptom and keep a regression test.
Use the existing PR or report to connect that result to the fix.

## Session start

The only `SessionStart` registration delivers the [core](../../skills/devflow/core.md): its command prints the generated
`hooks/core.json` on startup, clear and compact (resume and fork get nothing), on both hosts and all operating systems.
Subagents get no startup context. See [supported shells](../development.md#core-delivery).

At skill entry, reuse the complete rules under the startup header `devflow core` followed by eight hash characters,
or the complete text already read from this plugin in the current context. Proceed directly to the applicable
reference. Do not reopen the file to check its presence or hash. A header alone, a quoted example or a truncated
body cannot supply the rules. If the complete rules are absent, read the linked core once and reuse that text.

No hook runs on prompts. The model checks the current context for complete core rules, even when the startup file exists.
Finish each read before the next, including core before Deploy. Prefix one link per call with the active
skill's literal absolute directory, even in shell commands. Omit local paths from read evidence.
Without a delivered core the model may not select devflow. The [AGENTS.md sentences](repository.md#project-agentsmd-format)
or an explicit request can still select devflow. Never install a fallback automatically.

When Claude Code names a session environment file (`CLAUDE_ENV_FILE`), the `SessionStart` command also appends the one
line `exec </dev/null` to it. Bash commands then get an empty standard input instead of waiting for one until their time
limit ([host facts](../research/host-facts.md#claude-code)). It writes nothing else, and a failed write changes nothing.

## Edit guard

The one `PreToolUse` registration runs `hooks/guard.cjs` before Claude Code `Edit`, `Write` and `NotebookEdit` and Codex
`apply_patch`, native or in the shell forms Codex itself intercepts. It holds the default-branch part of the [branch rule](#branch) in
every repository, also one that never adopted devflow. It is a guardrail for these calls, not an enforcement boundary.

- **Protected** are `main`, `master` and the branch the local `origin/HEAD` names, compared without case. A default such as `develop`
  without `origin/HEAD`, or renamed on the server since, is not.
- **Denied** is an edit on a protected branch or a detached HEAD, inside Git's own data, on another machine, at an ambiguous path, or where
  Git cannot read the state. One denied target denies the whole call. The reason names a task branch as the way out, or while an
  operation such as a merge runs, finishing or aborting it by hand.
- **No decision** is made on any other named branch, outside Git, for an ignored file Git does not track, and during a rebase that
  started from an unprotected branch. The host's permissions then apply as usual.
- Each target is judged by the checkout that really holds it: links are followed, and a removed link counts in its own folder too.
- A guard that cannot start, fails, runs out of time or cannot read its input blocks the edit (`onFailure: "block"`). This needs Node.js,
  Claude Code 2.1.295 or later and Codex 0.175.0 or later; an older host can let a failed guard pass.
- It reads local Git state only, without inherited Git variables or programs the repository supplies, writes nothing, and names in its
  reason only the path and the branch.

It does not see other shell writes, Git commands, MCP or other tools that write files, manual edits or cloud sessions, and does not run
where the host skips the plugin's hooks or they are untrusted. There is no switch for it alone. [Checks and limits](../development.md#edit-guard).

## Session band

Claude Code 2.1.304 or later draws one line above the prompt, in the terminal and the desktop app. Codex has none. It informs the user only:
the model does not see it, and no gate, approval or review relies on it.

- **Stage.** On a task branch of a project with `docs/risk-paths.txt` or `docs/changes/`: `📝 Draft`, `👍 Approved`,
  `🔨 In progress`, `📦 Committed`, `🚀 Pushed`. `In progress` means that files differ from the default branch and something is not committed,
  not that the model is editing now. A change without a contract shows the last three. The default branch and an unchanged branch show none.
  The stage is worked out from Git and the [helper](checks.md) at each refresh and never stored.
- **Problem.** `🚨` takes the place of the stage: edits on the default branch, a contract not approved once work began, changed after
  approval or with an invalid record, listed paths without a contract, several contracts, or a state that cannot be read. A helper that
  is missing or fails never reads as approved.
- **Figures.** The branch 🌿, the context 🧠, each plan limit the account has 🕔 📅 with its reset time 🔄 from 70%, and the tokens 🪙 since the
  band loaded or `/clear`, without cache reads. The cost 💰 is the host's estimate at list price, marked `~`: not a bill, and no charge
  inside a subscription. Both show from zero on. Context and limits change colour at 70% and 85%. `🧊` appears once the prompt cache has
  expired, with the tokens to be cached again. The terminal adds the name of the project folder 📁 and the model 🤖, which the
  desktop app shows itself.
- **Width.** A line that is too wide drops the model, then the folder.
- **Switch.** The plugin option `band`, on by default and listed in `/config`, turns off the band alone. It hides no status line, setting or other plugin's row.
- **Limits on itself.** It writes no file and uses no network. Model responses pass on unchanged even when counting them fails. Only in a
  devflow project does it start a process, at most once a second: the plugin's own `hooks/band/state.cjs`. That runs Git like the
  [edit guard](#edit-guard), without inherited Git variables or programs the repository configures (fsmonitor, clean filters), and the
  plugin's own helper, never a project's copy.

It is a hint. `Pushed` relies on the local `origin/<branch>`, a merge shows only after a fetch, and changes made outside the session show at
the next message. A Git LFS file whose filter only the repository configures can read as edited. A narrow window can wrap the line, and
another plugin's band adds its own. The contract is not named, so one whose name differs from the branch shows only by its state.
[Checks](../development.md#session-band).
