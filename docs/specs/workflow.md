# Workflow contract

This spec owns devflow's workflow rules: stages and artifacts, approval, stage determination, evidence, Issues and the
absence of work memory. The [devflow skill](../../skills/devflow/SKILL.md) states them for the executor; where the two
differ, fix the skill to match this spec.

Contents: [Contract owners](#contract-owners) · [Stages and artifacts](#stages-and-artifacts) · [Approval](#approval) ·
[Stage determination](#stage-determination) · [Issues, pull requests and evidence](#issues-pull-requests-and-evidence) ·
[No work memory](#no-work-memory) · [Session start](#session-start) · [Delegation and models](#delegation-and-models) ·
[Going back and follow-up](#going-back-and-follow-up)

## Contract owners

Each contract has one owner: workflow (this file), [safety](safety.md), [checks](checks.md) (the helper),
[skills](skills.md) (text agents read and its budgets), [repository](repository.md) (project files and the merge gate),
[packaging](packaging.md) (layout, manifests, distribution, release) and [eval](eval.md). The owner wins over other
files; fix a wrong owner rather than working around it.

## Stages and artifacts

The six stages follow the [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook),
except that the plan is approved in Design and AI review runs in Test. Each leaves a recorded artifact the next reads,
committed where Git exists; a change uses only the stages it needs.

| Stage | Artifact the next stage reads |
|---|---|
| Plan | the agreed request (small change) or a draft, then approved, `intent.md` |
| Design | approved `spec.md` (when contracts change) and `plan.md`; a READY audit for trust or security |
| Build | commits on a branch and check evidence |
| Test | independent review evidence and the handling of each finding |
| Deploy | the PR body, a merge commit, the archived change folder; for a deployment, its artifact and health evidence |
| Maintain | a diagnosis and a new draft intent, or a recorded lesson |

- A small change (named files and checks, no shared contract) has no documents: the request, the diff, the check
  evidence and the PR, or without a PR the report to the user, carry it.
- A consequential change (shared contract, architecture, several components, trust or security) has a change folder
  `docs/changes/<id>/`, `<id>` a lowercase kebab slug unused by any active or archived folder, holding `intent.md`,
  `plan.md`, and `spec.md` when contracts change, from the Design templates in
  [`skills/devflow-design/assets/`](../../skills/devflow-design/assets/). A project that keeps these documents elsewhere
  names the place in its AGENTS.md or CLAUDE.md.
- The intent's acceptance criteria are agreed before Build and change only through re-approval.
- The documents hold no progress, next action or log; results go to the evidence record. Revise each document in
  place; Git keeps the history. Each stays under 5,000 `o200k_base` tokens; split a draft into separate changes before
  approval rather than an approved document during Build.
- Committed change documents hold only publishable text: no secrets, local absolute paths, raw logs or private file
  contents. Check before the first commit, since history keeps it.
- Git-free work uses the same folders; approval binds by hash and evidence names file hashes instead of commits.

## Approval

- The first non-empty line after the title of intent, spec and plan is `Status: draft` or
  `Status: approved <YYYY-MM-DD> by <approver> (<source>); sha256 <hex>`. `<source>` is `chat` or `PR #<n>`; the hash
  covers the document's bytes without that line, line endings normalized to LF. The exact algorithm is in
  [checks](checks.md#approval).
- Only the user approves. The agent writes an approved line only after the user approves the current content of the
  named documents in the conversation, or merges a PR that holds it. An approval commit changes Status lines only.
- `devflow-check approval <file>...` reports each file as `approved`, `draft` or `stale` (hash mismatch, working tree
  included), or `invalid`. Stale counts as draft: dependent work and affected audits hold until the user approves again.
- Identical content keeps its approval across rebase, cherry-pick or a Git-free copy, since the hash, not the commit,
  binds it.
- A later session accepts a `chat` approval when the commit that wrote it changed Status lines only, and a `PR #<n>`
  approval when that merged PR holds the approved content. Without Git, a matching hash alone proves no approval: a
  later session asks the user once to confirm an approval it did not witness. Otherwise the approval is unknown and
  counts as draft. The helper checks content, not authority.
- Design approval, review of an implementation and permission to integrate are separate.

## Stage determination

Worked out for each request, never stored.

1. Target: the change the user names; else the active folder that the branch's diff from its merge base with the
   default branch touches; else the only active folder. If several remain and the choice matters, ask once.
2. Gate:

| Evidence (`devflow-check approval`, Git, PR) | Ready work |
|---|---|
| No intent, or intent not approved | Plan |
| Intent approved; spec (when needed) or plan not approved | Design |
| All needed documents approved (and, for trust or security, a current READY audit); criteria not all met | Build, then Test on the diff |
| A PR open for the change | Test (independent review) or Deploy readiness |
| Incident or regression signal | Maintain, ending in a new intent |

3. The gate binds only implementation and integration of a consequential change. A small change proceeds on the
   agreed request, scope and checks. Drafting documents and read-only audits and reviews work on drafts.
4. A merged PR completes the change only when every acceptance criterion is met; the last implementing PR moves the
   folder to `docs/changes/archive/<id>/` and settled contracts to `docs/specs/` before it merges. The archive is
   history: its links are not maintained.

## Issues, pull requests and evidence

- An Issue is optional: the intent links it (`Issue: #<n>`) and PR text uses `Refs #<n>`. devflow defines no Issue
  format, state section, progress comment or close rule.
- The evidence record is the PR body, or without a PR the report to the user. Per check: command, scope, revision (head
  SHA or file hashes), exit status and the conditions it depends on. Per review: reviewer, scope, the reviewed
  revision (head SHA, or the reviewed file set with content hashes without Git), findings and their handling. A review
  goes stale when the reviewed files or scope change. Raw logs stay in ignored `artifacts/`.
- Evidence that is incomplete, of unknown form, or whose command, assertions, inputs or conditions changed is not
  reused. A check proves only the criteria it exercises; a new regression assertion must detect the original defect.
- A PR body records evidence, never a current position or next action.

## No work memory

The devflow workflow (entry skill, stage skills, helper) stores no work state. It writes no progress, next action,
stage or session record, and determines stage and status only from the documents, the working tree, Git and the PR. A
status or continue request is answered from those. The independent skills write only on the user's request
([skills](skills.md#skill-layout)); the workflow never reads what they write. devflow names no memory tool and
requires none. Records written by earlier versions stay where they are; nothing migrates or reads them.

## Session start

The plugin ships no hooks and adds nothing at session start; hosts route by skill descriptions and, where the project
owner added it, the [routing line](repository.md#project-agentsmd-format) in the project's AGENTS.md. Routing below the
[eval](eval.md) threshold goes to the owner for a decision; nothing is added automatically.

## Delegation and models

- The main session owns decisions outside a brief, external writes, integration and final verification. Delegates
  report; the main session acts. The brief and the before-and-after check are in
  [Delegation](../../skills/devflow/references/delegation.md); the check's contract is in
  [checks](checks.md#delegation-check).
- Every role runs on a host's built-in agent with the role text in the brief: Claude Code's `general-purpose`, Codex
  `spawn_agent` with `fork_turns: "none"` (its default passes on the parent conversation). The plugin ships no agent
  definitions, so read-only and no-delegation limits hold by instruction. Claude Code's Explore and Plan agents are not
  used: they start without the project instructions.
- Subagents cannot ask the user, so a delegate stops with `NEEDS_DECISION` and the main session asks.
- Use the lowest model tier and effort expected to succeed; the host supplies defaults, an explicit user choice
  overrides them, and an escalation goes one step at a time after verification shows a shortfall. In Claude Code the
  call's `model` and `effort` win over the session's, except that `CLAUDE_CODE_EFFORT_LEVEL` overrides `effort`
  ([host facts](../research/host-facts.md)).
- Parallel writers use separate worktrees (Claude Code: `isolation: "worktree"`) with disjoint files, else run serially.
- Fix loop: reproduce the failure before editing; after a failed fix, trace the cause read-only. After two failed fixes
  for one finding, stop editing and return to Design or ask the user; changing workers does not reset the count.

## Going back and follow-up

- New information returns work to the stage that can absorb it: a self-made defect, failed check or review finding to
  Build; a wrong plan or broken design assumption to Design; changed intent or criteria to Plan. The user is asked only
  for decisions only they can make, because each question costs a turn.
- Maintain diagnoses a signal tied to the affected revision or artifact, separates observation from diagnosis and ends
  in a new intent for approval; a repeated event reuses its intent. The project supplies monitoring, deployment,
  credentials and rollback.
- A lesson goes where it can be enforced: a test, else the owning spec or project instruction, AGENTS.md Gotchas for a
  repeated repository-wide lesson, the user's global instructions (proposed only) for a personal preference.
