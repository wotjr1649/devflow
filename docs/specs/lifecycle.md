# Lifecycle contract

Explains the workflow, the stages used for tracked work, and when a change returns to an earlier decision.
The rules the executor follows live in the devflow skill, which owns them: [SKILL.md](../../skills/devflow/SKILL.md)
routes each request to the applicable procedure in a stage skill (Plan, Design, Build, Test, Deploy, Maintain, Resume) or its Delegation reference when needed. This spec keeps the reasons and the stage
values the ledger and `devflow-state` check. How work runs inside a stage is explained by [orchestration](orchestration.md).

Contents: [Router](#router) · [Work from intent to follow-up](#work-from-intent-to-follow-up) ·
[Git-free walkthrough](#git-free-walkthrough) · [Stages](#stages) · [Stages by path](#stages-by-path) ·
[Loops](#loops) · [Going back](#going-back) · [eval](#eval) · [Learn and memory](#learn-and-memory) ·
[Operational follow-up](#operational-follow-up)

## Router

- The `devflow` skill routes consequential work, resumption, review, delivery and operational follow-up. A valid
  configured Issue card attaches tracked state. Local work uses identified project records or an operator assignment
  and the checks the project can run.
- Read the applicable section of the stage skill (`skills/devflow-<stage>/SKILL.md`) when the skill routes to it. A verification-evidence-only
  handoff can finish at the assignment gate when all declared checks are reusable and the request fits that proof.
  With the trusted tool, `change-check test <id> --verification-only` returns `reported` when all declared checks
  can be reused. Report that result and finish. Honor `verificationHold` on the ordinary review path. Use that path when
  reviewing code independently, checking drift outside the declared scope or rerunning explicitly requested checks.
  [Assigned evidence contract](change-evidence.md)
- A new work request goes through Plan's start step even when a card shows another Issue, because start decides the
  path; a spike, or work whose problem and acceptance criteria are not confirmed, is clarified first
  ([rationale](../design/current-decisions.md#entry-points-and-stages)).
- Issue I/O requires a tool explicitly authorized by the user or a valid host card. A discovered repository path does not
  supply that authority. [Issue I/O](issues.md#issue-io)
- A review-only request stays a review, because merging and deletion need their own request.
- After compaction or restart, recheck the current stage and reread its reference when needed. The host may retain
  only part of the previous instructions.

## Work from intent to follow-up

The [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) provides the six
user-facing stages. The router selects the steps a change needs. SKILL.md links one reference per stage, and each stage
is stored under its own lowercase name ([stages](#stages)):

| Stage | Devflow action | Handoff evidence |
| --- | --- | --- |
| Plan | Clarify the outcome and obtain decisions, then start the tracked work | Approved intent or a short note for bounded work |
| Design | Choose a design and approve the contract and implementation plan | Intent, spec and plan approved together. Trust or security boundary changes require audit before build |
| Build | Apply approved edits after recording the plan, then execute required checks or reuse current check evidence; use an isolated checkout when needed | Changes at the approved scope and observed results |
| Test | Review independently against the criteria | Separate review verdict |
| Deploy | Confirm readiness, then carry out authorized integration or delivery (ship) | Reviewed revision or artifact, and required checks |
| Maintain | Diagnose a project-supplied signal, then propose the next change | Signal tied to the deployed artifact and an intent for approval |

## Git-free walkthrough

Start with a folder whose title validator returns HTTP status 202 for an empty title and 200 for a nonempty one.
Its existing `verify.cjs` has an assertion that the empty title must return 400. Ask the agent to edit only the
validator, preserve the nonempty response and the check, and run `node --test verify.cjs` once as its own command.
Use the exit result captured by the host. A denied call produces no new test result.

Record the scope, exact command and observed exit status in one local note. Record any behavior inspected separately
from that check. Keep the validator and check identities and the relevant runtime and inputs with the evidence.
Give the next session the same folder, note and next action. A status request reports the result and any gaps.
A verification reuse request compares the inputs and conditions before using the result. Both work without Git
or a hosted CI job.

For a shared-contract change, the intent names clients and the outcome, the spec fixes the response status and body,
and the plan names affected files and maps empty and nonempty inputs to checks. Use the
[change document approvals](assigned-changes.md#assigned-change-directories) and the applicable independent audit.
Git projects with main-first planning record approved documents before
[creating the implementation worktree](repository.md#main-first-worktrees).

## Stages

Tracked work records its position in the ledger's `stage` and the Issue state block's `단계`. The stored values are
`plan`, `design`, `build`, `test`, `deploy` and `maintain`, then `done` after Deploy's ship step; the steps inside a
stage keep their reference headings. `ledger-update`, `state`, `create` and checkpoint heads take only these names
(#331). Until #333 removes them, the old values are read as aliases: discover and start as `plan`, verify as `build`,
review as `test`, ship and cleanup as `deploy`, learn as `maintain`. The card and doctor name the stage and the rewrite,
and a write of an old name is refused naming the new one. Old checkpoints stay history, close keeps its exact
`- 단계: done` rule, and an old `plan`, which meant Design, now reads as Plan without a warning ([stage
values](issues.md#stage-values)). The [skill](../../skills/devflow/SKILL.md) routes the work that applies to each
change. Git-free work records local proof and any authorized delivery without the PR, hosted Git CI and Git cleanup
steps.

Deploy's ship step writes the state block as done on the Issue branch and closes the Issue. `local-merge` and
`push-on-request` do this before integration, `pr-ci` after confirming the merged result. A partial integration with
scope left does not close the Issue and keeps the remaining scope in the state. After the branch is deleted, the Issue
can no longer be written, so Deploy's cleanup and any Maintain after it are recorded only in the ledger.

## Stages by path

Three paths (spike, bounded, architectural) run different subsets of the stages; the subsets are in
[Plan](../../skills/devflow-plan/SKILL.md#paths). When unsure, the heavier path is taken, and a design that
touches one or two files with no interface change moves down to bounded. Measurements show that on small changes the
heavier process does not improve results and only adds cost ([sources](../research/sources.md)).

For unassigned, bounded local work, use the named files and existing checks directly. If resuming from a named
checkpoint, reconcile the recorded effects before continuing. Use Resume when effects, handoff or approval are still
unresolved. An Issue, card, ledger task, plan, checkpoint or a request to do or continue it alone does not confer an
assignment, so such work neither runs nor asks for `change-check`. Uncertain authority or effects keep dependent work on
hold. Shared contract changes still require one approval of intent, spec and plan; trust or security boundary changes add a
pre-build audit.

## Loops

- **Task loop**: inside Build, each planned task is built and verified, plus task review in M2 and M3, and is committed
  with the ledger updated. Use a recorded handoff when switching sessions, and an implementer per task in
  [unattended runs](ledger.md#unattended-runs).
- **Wrap-up**: after the last task, Build's final verification (all acceptance criteria) → Test (final review) → Deploy.
- **Slice loop**: a partial integration does not close the Issue; the work returns to Build for the remaining criteria,
  or to Design when that work was not planned.

## Going back

New information sends work back to the stage that can absorb it, and the user is asked only for decisions only they can
make, changed intent or acceptance, and out-of-scope items proposed to them, because each question costs the user a turn
while a return for a self-made defect needs no permission. The destinations are in
[Build](../../skills/devflow-build/SKILL.md#going-back).

## eval

Trigger and behavior evals are optional; [eval](eval.md) defines when and how to run them.

## Learn and memory

Maintain's learn step runs only when there is a lesson, and a lesson goes where its nature fits: a test when a test can check it, the
document of the area it applies to, AGENTS.md Gotchas for a repeated repository-wide lesson, a skill for a procedure
shared across repositories, the user's global instructions (proposed only) for a personal preference, Issue checkpoints
and git for history, private notes for one machine. Safety floors stay as prose
([documents](documents.md#text-agents-read) item 10). The executor's rules are in the
 [Learn section in Maintain](../../skills/devflow-maintain/SKILL.md#learn). The relationship with memory tools is defined by
[documents](documents.md#memory-tools).

## Operational follow-up

The project supplies monitoring, detection policy, deployment, credentials and approved rollback. Devflow routes an
explicit incident diagnosis to Maintain. The evidence must identify the observed signal and affected revision or
artifact. Separate the observation from the diagnosis, and propose a linked intent for approval. A repeated event
reuses the change and intent; a distinct follow-up enters the normal workflow and retains a regression check when
the defect can be tested. Delivery uses the project's authorized artifact, health check and rollback.

The plugin provides routing and verification guidance. The environment controls monitor execution and deployment
permissions. See the [Maintain stage of Anthropic's SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook).

For example, a project's health observer reports an error for a deployed artifact. Its handler can start a read-only
diagnosis with the signal and artifact ID. A repeated report links to the same draft intent. After the owner approves
the follow-up, preserve a regression check for the failed health behavior and verify the project's rollout or rollback.
