# devflow overview

devflow is a development workflow for AI agents in Claude Code and Codex. It guides a change through the six stages of
the [AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook): each stage leaves an artifact the next stage reads, and a session works out where a
change stands from those artifacts, Git and the pull request every time. The workflow (entry skill, stage skills,
helper) stores and injects no work memory; the independent skills write records only when the user asks. Devflow
builds on the playbook's stages but approves the plan in Design and runs AI review in Test. One repository is the
source of the plugin. [Verified hosts and installation](../../README.md#install)

## Principles

1. **Artifacts, not memory.** Approved documents, commits, check evidence and the PR carry a change; nothing records
   progress or a next action. [Why](current-decisions.md#artifacts-without-work-memory)
2. **Approval binds content.** One helper-written record per change folder shows which content the user approved; one
   approval binds all its documents, and an edit makes it stale.
   [Why](current-decisions.md#folder-approval)
3. **One owner for decisions and integration.** The main session decides, writes externally and integrates; delegates
   report. [Why](current-decisions.md#execution-and-delegation)
4. **Instructions guide, code enforces.** Skills carry judgment; the helper, tests, CI, the pre-push gate and server
   protection decide what code can decide. Core delivery provides advice only.
   [Why](current-decisions.md#instructions-and-protections)
5. **Short instructions, measured routing.** Token caps per skill; hosts pick skills by description (Codex CLI by name unless its descriptions are turned on), load devflow automatically through
   the delivered core and the project routing line, and an authorized trigger eval and routing check can measure both. [Why](current-decisions.md#routing-without-a-session-start-card)
6. **People only at gates.** Once the scope is set, work proceeds and asks only about effects outside the user's
   existing authority and decisions only the user can make.

## Layers

| Layer | Holds | Claude Code | Codex | Enforcement |
|---|---|---|---|---|
| Global instructions | Safety, authority | `~/.claude/CLAUDE.md` | `~/.codex/AGENTS.md` | Guidance |
| Project AGENTS.md | Facts, commands, document map, boundaries | Imported by CLAUDE.md where needed | Loaded | Guidance |
| Skills | The entry and always-on core, six stages, references, templates and three independent skills | Plugin `skills/` | Same folder | Guidance |
| Helper | `approval`, `approve` | `skills/devflow/scripts/devflow-check.cjs` | Same file | Deterministic verdicts that hold the dependent step |
| Agents | Delegated research, review and implementation | `general-purpose` with the brief | `spawn_agent` with the brief | Role limits are instructions, not isolation |
| Specs | The contracts skills, helper and tests rely on | `docs/specs/`, not shipped | Same | Tests |
| Git pre-push, CI, server protection | Final gate | Common | Common | Deterministic |
| Eval | Routing and gate behavior | Optional plugin eval | Native trial | Measurement |

## Stages

Plan → Design → Build → Test → Deploy → Maintain. The [stage table](../specs/workflow.md#stages-and-artifacts) names the
artifact each leaves, and the [gate](../specs/workflow.md#stage-determination) maps the evidence (approval record, Git,
the PR) to the ready stage. A routine change skips the documents; new information returns work to the stage that can
absorb it ([going back](../specs/workflow.md#going-back-and-follow-up)).

## Components

- **Skills.** The model-invocable entry `devflow` identifies the change, chooses the stage and
  keeps the branch check and the approval gate. Users can invoke any of the six stages directly. The entry reads them
  by path. The always-on core `skills/devflow/core.md` holds the safety invariants and the lean coding rules and four restraint lines, and a `SessionStart` hook delivers it at every session start; the entry is a router. Plan, Design and Test keep their stage detail.
  Plan's `assets/` hold the intent template and Design's the spec, plan and REVIEW.md templates.
  [Why](current-decisions.md#entry-points-and-stages). The independent skills `decision-interview`, `write-prompts`
  and `repo-instructions` work in any repository. [Why](current-decisions.md#independent-skills)
- **Delegation.** The [Delegation reference](../../skills/devflow/references/delegation.md) defines scoped briefs for
  research, review and implementation. Models and effort follow the host or an explicit
  user override ([delegation](../specs/workflow.md#delegation-and-models)).
- **Helper.** `devflow-check.cjs` records and checks the approval digest of a change folder, and does nothing else
  ([checks](../specs/checks.md), [why](current-decisions.md#folder-approval)).
- **Development scripts.** `scripts/verify.sh` is the one gate for the pre-push hook and CI, `scripts/devflow-stage`
  prepares an exact reviewed commit for a local install, and `scripts/build-plugin-package.cjs` builds the reproducible
  package ([repository](../specs/repository.md#integration-and-ci), [packaging](../specs/packaging.md)).
- **Evals.** A trigger eval for routing and a behavior eval of the gate and approval ([eval](../specs/eval.md)).
- **Not shipped.** Any hook besides the `SessionStart` delivery, agent definitions, a state tool and Claude Workflows; the user runs Workflows directly.
- **Operational follow-up.** The project's monitoring and deployment tools supply signals and authorized actions;
  Maintain diagnoses and opens a new intent.

Reason for the layout and the single source: [Single source](current-decisions.md#single-source). The
[packaging contract](../specs/packaging.md#layout) lists the paths.
