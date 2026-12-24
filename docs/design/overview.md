# devflow overview

devflow is a development workflow for AI agents in Claude Code and Codex. An ordinary change goes from its done criteria
to the edit and its tests; a change waits for the user's approval of one contract only when it touches a listed path,
needs several pull requests or the user asks for one; each pull request gets one independent review. A session works out
where a change stands from the contract, Git and the pull request every time. The workflow (entry skill, references,
helper, gate) stores and injects no work memory; the independent skills write records only when the user asks. One
repository is the source of the plugin. [Verified hosts and installation](../../README.md#install)

## Principles

1. **Artifacts, not memory.** The approved contract, commits, check evidence and the PR carry a change; nothing records
   progress or a next action. [Why](current-decisions.md#artifacts-without-work-memory)
2. **Approval binds content.** One helper-written record per change folder shows which content the user approved, and an
   edit to the contract makes it stale. [Why](current-decisions.md#folder-approval)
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
| Skills | The entry and always-on core, three references, two templates and three independent skills | Plugin `skills/` | Same folder | Guidance |
| Helper | `approval`, `approve`; the pull request gate | `skills/devflow/scripts/devflow-check.cjs`, `devflow-gate.cjs` | Same file | Deterministic verdicts that hold the dependent step |
| Agents | Delegated research, review and implementation | `general-purpose` with the brief | `spawn_agent` with the brief | Role limits are instructions, not isolation |
| Specs | The contracts skills, helper and tests rely on | `docs/specs/`, not shipped | Same | Tests |
| Git pre-push, CI, server protection | Final gate | Common | Common | Deterministic |
| Eval | Routing and gate behavior | Optional plugin eval | Native trial | Measurement |

## Flow

The [workflow](../specs/workflow.md#levels) has two levels, ordinary and contract. The pull request gate holds a listed
path without an approved contract, the review covers the whole diff, and merge, deployment and incidents have their own
[rules](../specs/workflow.md#deployment-and-incidents).

## Components

- **Skills.** The model-invocable entry `devflow` identifies the change, routes to the contract, review or deploy
  reference and keeps the approval gate and the branch check. The always-on core `skills/devflow/core.md` says when to use
  devflow and holds the safety lines and working rules; a `SessionStart` hook delivers it at every session start.
  [Why](current-decisions.md#one-gate-one-contract). The independent skills `decision-interview`, `write-prompts` and
  `repo-instructions` work in any repository. [Why](current-decisions.md#independent-skills)
- **Delegation.** A fresh reviewer and, when the user wants one, an implementer run on the host's built-in agents with a
  brief from the [review reference](../../skills/devflow/references/review.md). Models and effort follow the host or an
  explicit user override ([delegation](../specs/workflow.md#delegation)).
- **Helper and gate.** `devflow-check.cjs` records and checks the approval digest of a change folder, and `devflow-gate.cjs`
  judges a pull request ([checks](../specs/checks.md), [why](current-decisions.md#folder-approval)).
- **Development scripts.** `scripts/verify.sh` is the one gate for the pre-push hook and CI, `scripts/devflow-stage`
  prepares an exact reviewed commit for a local install, and `scripts/build-plugin-package.cjs` builds the reproducible
  package ([repository](../specs/repository.md#pre-push-and-ci), [packaging](../specs/packaging.md)).
- **Evals.** A trigger eval for routing and a behavior eval of the holds and approval ([eval](../specs/eval.md)).
- **Not shipped.** Any hook besides the `SessionStart` delivery, agent definitions, a state tool and Claude Workflows; the user runs Workflows directly.
- **Operational follow-up.** The project's monitoring and deployment tools supply signals and authorized actions; a
  diagnosis is read-only and its fix is a change like any other.

Reason for the layout and the single source: [Single source](current-decisions.md#single-source). The
[packaging contract](../specs/packaging.md#layout) lists the paths.
