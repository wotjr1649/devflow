# devflow overview

devflow is a development workflow for AI agents. One main session owns decisions and integration.
Independent review and the project's applicable checks verify the result. Configured GitHub work uses an Issue and
local ledger. Local work uses project records and can run without Git.
One repository is the source of the plugin. [Verified hosts and installation](../../README.md#install)

## Principles

1. **Preserve the evidence needed to resume.** Tracked state is in the Issue and local ledger. Local state comes from
   the project's approved artifacts and check evidence. A new session retrieves only the records it needs. [State and resume](current-decisions.md#state-and-resume)
2. **One owner for decisions and integration.** The main session owns shared state and integration. Workers can edit
   assigned files when mode and permissions allow it. Independent reviewers report their findings. Reason: [Execution
   and delegation](current-decisions.md#execution-and-delegation)
3. **Guide work and enforce scoped boundaries.** Skills guide the workflow. Hooks manage sessions and restrict
   tool calls during an assigned document revision. Host permissions govern the remaining execution surfaces. Independent review
   checks behavior and test preservation, and the project's integration method determines the final gate. Reason: [Instructions and
   protections](current-decisions.md#instructions-and-protections)
4. **Short instructions.** A router skill and references, size budgets. The trigger eval is run optionally when
   invocation fields change ([eval](../specs/eval.md)).
5. **People only at gates.** Once the scope is set, work proceeds to the end and asks only about effects not covered by
   existing user authority and decisions only the user can make.

## Layers

| Layer | Holds | Claude Code | Codex | Enforcement |
|---|---|---|---|---|
| Global instructions | Safety, authority | `~/.claude/CLAUDE.md` | `~/.codex/AGENTS.md` | Guidance |
| Project AGENTS.md | Facts, commands, document map, boundaries | Import via CLAUDE.md where needed | Loaded | Guidance |
| Skills | Procedures | Plugin `skills/` | Same folder | Guidance |
| Agents | Isolated work | `general-purpose` with the brief | `spawn_agent` with the brief | Role limits are instructions; the main session's before-and-after check around each explorer and reviewer catches visible effects and is not isolation |
| Hooks | Session state, owner pauses and assigned revisions | `hooks/hooks.json` | `hooks/hooks.json` | Tool hooks guard scoped revisions. The host controls permissions |
| Scripts | Ledger, Issue I/O, resume card, assignment and evidence checks | `bin/devflow-state` | Same tool | Scoped checks and CLI write rules |
| git hooks, CI | Final gate | Common | Common | Deterministic |
| eval | Regressions in skill invocation and stage behavior | Optional plugin eval or native trial | Native trial | Measurement |

## Stages

Plan → Design → Build → Test and independent review → Deploy → Maintain. The
[workflow map](../specs/lifecycle.md#work-from-intent-to-follow-up) ties each stage to its handoff evidence and
explains how it maps to the [tracked ledger stages](../specs/lifecycle.md#stages).
Small local changes use the applicable subset. Scope or contract changes may return to an earlier stage.
[Execution and review](../specs/orchestration.md) · [Document format and budgets](../specs/documents.md)

## Components

- **4 skills**, plus the seven stage skills of `devflow`
  - `devflow`: the one lifecycle skill. Its SKILL.md holds scope, Issue I/O, stop conditions, and routes actions to
    a playbook stage (Plan, Design, Build, Test, Deploy, Maintain) or Resume, each an explicit-only stage skill in
    `skills/devflow-<stage>/` that the entry reads by path and the user can run as a command, or to its Delegation reference. Every adopting project has
    `.devflow.json` ([profile](../specs/profile.md)); the start card decides Issue tracking at run time, and work
    without an Issue uses local records for consequential changes and handoffs. Choice and reason: [Entry
    points and stages](current-decisions.md#entry-points-and-stages).
  - Independent skills: `decision-interview`, `write-prompts` (writes and audits prompts), `agent-instruction-design`. Each can be used in any repository. The host selects them by description. Reason: [Independent skills](current-decisions.md#independent-skills).
- **Delegation**: the Delegation reference defines scoped briefs for research, review, and implementation. Each brief
  carries its task permissions, files, and verification criteria. Claude Code uses `general-purpose`,
  Codex on `spawn_agent` ([why](current-decisions.md#execution-and-delegation)).
  Models and effort follow the host or an explicit user override ([why](../specs/orchestration.md#models-and-effort)).
- **Claude Workflows**: devflow does not ship them and does not keep them as an execution mode. The user runs them
  directly outside devflow ([execution modes](../specs/orchestration.md#execution-modes))
- **Hooks**: SessionStart for resume or assignment context, UserPromptSubmit for owner pauses and assigned revisions,
  PreToolUse for scoped document revisions, Stop for bounded continuation, and SessionEnd for release. The [hook contract](../specs/hooks.md)
  describes what each event can enforce.
  Pre-integration verification follows the integration method in [repository](../specs/repository.md#integration-and-ci).
- **Scripts**: `devflow-state` handles the ledger, Issue I/O, resume cards and assigned-change verification.
  `devflow-stage` prepares an exact reviewed commit for a local plugin install.
- **Operational follow-up**: the project's monitor and deployment tools supply signals and authorized actions.
  Devflow routes diagnosis and subsequent work. [Lifecycle contract](../specs/lifecycle.md#operational-follow-up)
- **Templates and eval**: Issue intent, the skill's intent, spec, plan and REVIEW.md templates, AGENTS.md, ignore and attributes blocks, trigger eval

Reason for the layout and the single source: [Single source](current-decisions.md#single-source) and
[Project layout and profile](current-decisions.md#project-layout-and-profile). The [project layout](../specs/documents.md#project-layout) lists the paths.
