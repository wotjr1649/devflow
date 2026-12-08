# devflow

A development workflow plugin for AI agents. Plan, verify and hand off software changes with or without Git.
GitHub Issue tracking is optional.

Contents: [Install](#install) · [Use](#use) · [Update](#update) ·
[Prerequisites and limits](#prerequisites-and-limits) · [Project documentation](#project-documentation) ·
[License](#license)

## Install

The [public marketplace](https://github.com/wotjr1649/marketplace) pins both catalogs to the same release of
`devflow@wotjr1649`. Use the commands for your host.

Codex:

```bash
codex plugin marketplace add wotjr1649/marketplace
codex plugin add devflow@wotjr1649
```

Claude Code:

```bash
claude plugin marketplace add wotjr1649/marketplace
claude plugin install devflow@wotjr1649
```

Open a new session. In Codex, review and trust this plugin's hooks in `/hooks` before running them.
If another Devflow installation is enabled, confirm the current installation and hook trust before disabling it.

**Verified hosts.** Release validation uses Codex and Claude Code in isolated Windows profiles for installation,
updates, rollback, and session hooks. Git and Git-free handoffs are checked in separate workspaces.
[Version-specific release and CI evidence](https://github.com/wotjr1649/devflow/releases)

## Use

Ask in plain words to plan, implement approved work, resume, review, or check delivery readiness.
The [devflow skill](skills/devflow/SKILL.md) routes eligible work to one stage skill per playbook stage (Plan, Design, Build, Test, Deploy, Maintain) or Resume, and to its Delegation reference. You can also run a stage directly, as `/devflow-build` in Claude Code, where it loads the devflow skill first, or `$devflow:devflow-build` in Codex, which prefixes plugin skills with the plugin name and whose loading #343 measures; the model never picks a stage skill on its own.

| Start here | Example request | First outcome |
| --- | --- | --- |
| Small local fix | “Fix the empty title and run the existing check.” | Confirm the scope and check. A Git-free project records local evidence. |
| Shared contract | “Plan a change to the public response format. Ask before implementing.” | Record and approve the intent, spec and plan before building. |
| Operational signal | “Diagnose the production incident behind the elevated error rate for this deployed revision. Read-only.” | Tie the signal to the artifact and propose a follow-up for approval. |

For PR readiness, identify the repository and reviewed commit, or provide the evidence to inspect. If the target
or required checks cannot be verified, the result is HOLD.

### First local change

Open a folder with an existing script and check. A Git repository and an Issue are optional. For example, ask
“Fix empty titles in this folder, run the existing title check, and leave a brief handoff.” The agent confirms the
scope, records the command and observed result in the project's local record, and notes the files and next step.
In a new session, give the new agent that record. It compares the inputs and conditions before reusing the result.
[Git-free walkthrough](docs/specs/lifecycle.md#git-free-walkthrough)

### Shared-contract change

For example, a shipped change `search-v1` added case-sensitive matching. A later request for case-insensitive
matching gets a new change ID. Link the `search-v1` delivery in its intent, plan from the current search contract,
and update that contract with the implementation and checks. For an empty-title HTTP 400 criterion, connect the
empty-title input, status assertion and actual check result. A check that only asserts that a response arrives leaves
the status criterion open. [Change lifetime](docs/specs/assigned-changes.md#change-lifetime)

Use [approved change records](docs/specs/assigned-changes.md#assigned-change-directories). For a Git project using
main-first planning, land the approved documents before creating any linked implementation worktree.
[Main-first worktrees](docs/specs/repository.md#main-first-worktrees)

### Optional GitHub Issue tracking

Every adopting repository has `.devflow.json`, written by `devflow-state init`; Issue tracking is decided at run
time. On an Issue branch with a GitHub origin, a valid SessionStart card supplies the Issue state, local ledger and
trusted `Tool:` path. [Profile](docs/specs/profile.md#devflowjson)

### Operational follow-up

The project's monitoring and deployment tools supply the signal, evidence and authorized rollback.
Devflow routes diagnosis and the proposed follow-up through the same approval and verification workflow.
[Lifecycle contract](docs/specs/lifecycle.md#operational-follow-up)

The three independent skills (`decision-interview`, `write-prompts`, which also audits prompts, and
`agent-instruction-design`) work in any repository. The host selects them by their descriptions.

### Adopt Devflow in an existing project

Install the plugin in the host and open the existing checkout in a fresh session. Keep the project's
instructions and check commands. Compare `git status --short --untracked-files=all` before installation and
after opening the session to confirm tracked and non-ignored paths are unchanged.

The [project layout](docs/specs/documents.md#project-layout) lists where documents go, with templates for intent, spec,
plan and REVIEW.md in the skill's `assets/`. Existing repositories may move files to the layout when the owner chooses;
doctor and change-check name the differences. Put the plan and spec of each change that needs a plan in its
[change folder](docs/specs/documents.md#change-folders), `docs/changes/<id>/`, with `intent.md` when no
Issue owns the intent; an assigned change always keeps `intent.md`, as the approval snapshot when an Issue owns it. For an
[operator-assigned change](docs/specs/assigned-changes.md#assigned-change-directories), also give each participating
session the exact trusted command.
Use the helper in each installed plugin: verify its path and authorize the exact standalone invocation in the
host, such as `node '<installed plugin>/bin/devflow-state' change-check <stage> <id>`.
Project checkouts only need their own tools and records.

Use the [project ignore rules](docs/specs/repository.md#gitignore-managed-block) for local records and check
the staged file list before committing. When the user asks, `devflow-state init` writes the
[profile](docs/specs/profile.md#devflowjson) `.devflow.json` from detected values, only when the file is absent; run it
after the full verification command runs from a fresh checkout and covers the project's required checks.
Keep the project's existing CI and review gates in effect.

For Git worktrees and handoffs, see [main-first worktrees](docs/specs/repository.md#main-first-worktrees).

## Update

After the publisher advances the release tag in the catalog:

```bash
claude plugin marketplace update wotjr1649
claude plugin update devflow@wotjr1649
codex plugin marketplace upgrade wotjr1649
codex plugin add devflow@wotjr1649
```

After updating, start a new session and check the installed version and hook activation. In Codex, use `/hooks` to
review and trust hooks when the host asks. The publisher updates both catalog entries after verifying the release tag.
Claude Code also needs a new manifest version to replace its cached copy.
[Release verification and rollback](docs/specs/release.md#release-and-rollback)
If Codex registers a local checkout of the shared catalog, use the
[local catalog update procedure](https://github.com/wotjr1649/marketplace#codex에-로컬-catalog-checkout을-등록한-경우).

For local development, this repository's catalogs are named `devflow-local`, with the identifier
`devflow@devflow-local`. Codex installs from that catalog; Claude Code can load the same clean worktree directly
with `--plugin-dir`, displayed as `devflow@inline`. See the [local development runbook](docs/development.md)
for isolated profiles, startup, source and cache updates, and verification. This development path is not the
release channel ([distribution contract](docs/specs/release.md#distribution)).

## Prerequisites and limits

- The installed plugin's hooks and `devflow-state` commands require Node.js 22, 24, or 26 (the CI matrix). The standalone
  Markdown skills and unassigned local workflow can run without `devflow-state`.
- Issue-tracked work also needs Git, an authenticated GitHub CLI (`gh`), a `github.com` origin and appropriate repository
  access. Local assignment checks can run without Git or `gh`.
- Installing the plugin does not configure a project. See [existing project setup](#adopt-devflow-in-an-existing-project).
  Valid local assignments can receive hook guidance without a project profile.
- Hooks resume work, track sessions and restrict supported editing tools during an assigned document revision.
  Host permissions govern other execution surfaces. `devflow-state` filters its own Issue writes, and review
  checks changes to tests.
- Delegated agents are the hosts' built-ins (`general-purpose` in Claude Code, `spawn_agent` in Codex); this plugin
  installs no agent definitions. A role's report-only or no-spawn limit is an instruction, not a tool restriction. The
  main session's check before and after each explorer and reviewer (`devflow-state delegation-check`) catches visible
  effects without running git after the agent; it is not isolation. See [host facts](docs/research/host-facts.md).
- Complete the [handoff and release](docs/specs/ledger.md#concurrent-sessions) before ending or switching tracked sessions.

Version changes happen only during an explicitly requested release; see [version policy](docs/specs/release.md#version).
Installing, trusting hooks and updating a host remain owner actions.

## Project documentation

- [Overview and workflow](docs/design/overview.md) · [current decisions](docs/design/current-decisions.md)
- [Documents](docs/specs/documents.md) · [lifecycle](docs/specs/lifecycle.md) · [repository](docs/specs/repository.md) ·
  [profile](docs/specs/profile.md) · [hooks](docs/specs/hooks.md) · [release](docs/specs/release.md) · [local development and checkout verification](docs/development.md)
- [Data handling and terms of use](docs/policies.md)

## License

Apache-2.0. Third-party parts listed in [SOURCES.md](SOURCES.md) keep their own licenses, whose texts are in
[LICENSES/](LICENSES/). See [LICENSE](LICENSE) and [NOTICE](NOTICE).
