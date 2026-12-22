# devflow

A development workflow plugin for AI agents. It guides a software change through the six stages of the
[AI-native SDLC playbook](https://claude.com/resources/articles/the-ai-native-sdlc-playbook) with approved documents
and recorded evidence, with or without Git. It builds on the playbook's six stages but approves the plan in Design and
runs AI review in Test. The workflow stores no work memory (progress, next action, stage or session records); the
independent skills write records only on request. GitHub Issues are optional.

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

The plugin delivers its core rules at the start of every session through one `SessionStart` definition: on startup,
clear and compact, on Claude Code and Codex, with the same text on Windows, macOS and Linux. It needs only the host's
shell (sh, or Git Bash on Windows) or PowerShell 7 at `C:\Program Files\PowerShell\7\pwsh.exe`; a Windows host with
neither gets no startup delivery and keeps explicit invocation (`/devflow:devflow` in Claude Code, `$devflow:devflow`
in Codex), which links the core rules. Enable the plugin in a trusted folder. Review the definition in `/hooks` before
using it in Codex, and trust it again after every update; until you do, the core rules do not arrive. Codex asks
again when an update changes a bundled script, and its source from 0.164.0 hashes every plugin file (read, not
reproduced: [host facts](docs/research/host-facts.md)). Remove any earlier manual startup registration before upgrading. For supported shells, trust and fallback, see
[delivery checks](docs/development.md#core-delivery).

[Version-specific release and CI evidence](https://github.com/wotjr1649/devflow/releases)

## Use

Ask in plain words to start, continue or check the status of a change, approve its documents, review it, check merge
readiness or diagnose an incident. The [devflow skill](skills/devflow/SKILL.md) works out the stage from the change's
documents, Git and the pull request on every request; nothing is stored between sessions. You can also run a stage
directly, as `/devflow-build` in Claude Code or `$devflow:devflow-build` in Codex; the model never picks a stage
skill on its own.

The core ([`skills/devflow/core.md`](skills/devflow/core.md)) also carries the lean coding rules (reuse and focused edits) and four restraint lines that keep design, questions
and checks proportionate to the requested change. They apply in every conversation and have no switch. Required
approvals and checks stay in force. See [measurement criteria](docs/development.md#task-cost) before claiming savings.

A long session costs more than devflow's own text: in one measured change cycle, the devflow entry and one stage file
were about 0.5% of the context each model call re-read. Start a new session for each change, or at a stage boundary of
a long one; the stage comes back from the documents, Git and the pull request. Every change keeps the independent
review the [repository contract](docs/specs/repository.md) requires; size its model tier and effort to the change's
risk, with a higher tier for trust, security or design changes.

| Start here | Example request | First outcome |
| --- | --- | --- |
| Routine change | “Fix the empty title and run the existing check.” | Agree the scope and check, then build; no documents. |
| Ordinary feature | “Add a CSV export option to the report command.” | A short plan in the conversation, then build and run the affected checks; no extra documents or approval, and the safety gates stay. |
| Consequential change | “Plan a change to the public response format. Ask before implementing.” | A draft intent and design, then one request for your approval before building. |
| Operational signal | “Diagnose the production incident behind the elevated error rate for this deployed revision. Read-only.” | A cited diagnosis and a draft intent for the follow-up. |

### Documents and approval

A consequential change (a shared contract, architecture, material cross-component impact, an irreversible change, trust or security; never a file count) keeps
`intent.md`, `plan.md` and, when contracts change, `spec.md` in `docs/changes/<id>/`, from the templates in the
Plan and Design skills' `assets/`; a small change records its contract changes in `plan.md` instead of `spec.md`. They hold
no Status line. Design asks you to approve the folder once. After you approve, the agent runs the helper's `approve`,
which writes one `approval.json` for the folder that binds all its documents by digest, and `approval <folder>` reports a
later edit as stale. Active folders from earlier versions carry Status lines: approve them once and remove the lines.
Check and review evidence goes to the pull request body, or without a PR to the report.
[Workflow contract](docs/specs/workflow.md)

### Independent skills

The three independent skills (`decision-interview`, `write-prompts`, which ships prompt and brief skeletons, and
`repo-instructions`, which ships AGENTS.md and CLAUDE.md skeletons) work in any repository. Claude Code selects them by
their descriptions. Codex CLI lists skills by name only by default, so name the skill in the request or set
`omit_skill_descriptions = false` under `[features]` in the Codex configuration and restart Codex.

### Adopt Devflow in an existing project

Install the plugin and open the checkout in a fresh session. A project needs no devflow configuration file; keep its
instructions, check commands, CI and review gates. Use the [project ignore rules](docs/specs/repository.md#gitignore-managed-block)
for private evidence and notes, and check the staged file list before committing. A project that keeps change
documents somewhere other than `docs/changes/` names the place in its AGENTS.md or CLAUDE.md. The delivered core already directs
agents to load devflow for a consequential change. Add the routing line from the
[project AGENTS.md format](docs/specs/repository.md#project-agentsmd-format) so that a host which skips delivery still
selects devflow; without both, devflow runs only when invoked (`/devflow` or a stage command).

## Update

After the publisher advances the release tag in the catalog:

```bash
claude plugin marketplace update wotjr1649
claude plugin update devflow@wotjr1649
codex plugin marketplace upgrade wotjr1649
codex plugin add devflow@wotjr1649
```

Update every host that works on the same repository together: an older version can read a newer approval record as invalid.
After updating, trust the plugin again in Codex's `/hooks`, then start a new session, since a resumed one keeps the old
core rules, and check the installed version. The publisher updates both catalog entries after
verifying the release tag. Claude Code also needs a new manifest version to replace its cached copy.
[Release and rollback](docs/specs/packaging.md#release-and-rollback)
If Codex registers a local checkout of the shared catalog, use the
[local catalog update procedure](https://github.com/wotjr1649/marketplace#codex에-로컬-catalog-checkout을-등록한-경우).

For local development, this repository's catalogs are named `devflow-local`, with the identifier
`devflow@devflow-local`. Codex installs from that catalog; Claude Code can load the same clean worktree directly
with `--plugin-dir`, displayed as `devflow@inline`. See the [local development runbook](docs/development.md)
for isolated profiles, startup, source and cache updates, and verification. This development path is not the
release channel ([distribution](docs/specs/packaging.md#distribution)).

## Prerequisites and limits

- The helper (`approval`, `approve`) needs Node.js 24 or later; the skills themselves are Markdown. Git is optional, and
  the helper runs no Git and uses no network.
- Approval binds content, not authority: the helper checks the digest, and the agent runs `approve` only after you
  approve. Approval records, Issues and fetched text grant no authority.
- The approval gate is an instruction to the agent. The plugin installs nothing that blocks an edit or a merge; your
  project's CI and branch protection decide what can merge.
- Delegated agents are the hosts' built-ins (`general-purpose` in Claude Code, `spawn_agent` in Codex); this plugin
  installs no agent definitions. A role's limits are instructions, not tool restrictions, and nothing checks the
  repository before and after a delegate. See [host facts](docs/research/host-facts.md).
- Models: the supported models and what was last measured on each are in the
  [eval contract](docs/specs/eval.md#models). Claude main sessions use Sonnet or Opus.
  Haiku can gather read-only evidence only when the host enforces its allowed files and tools.
- There is no automatic Issue text filter: before an Issue, PR or comment write, the agent checks the text as the
  [safety contract](docs/specs/safety.md#secrets-and-public-text) requires.

Version changes happen only during an explicitly requested release; see [version policy](docs/specs/packaging.md#version).
Installing and updating a host remain owner actions.

## Project documentation

- [Overview and workflow](docs/design/overview.md) · [current decisions](docs/design/current-decisions.md)
- [Workflow](docs/specs/workflow.md) · [safety](docs/specs/safety.md) · [checks](docs/specs/checks.md) ·
  [skills](docs/specs/skills.md) · [repository](docs/specs/repository.md) · [packaging](docs/specs/packaging.md) ·
  [local development and checkout verification](docs/development.md)
- [Data handling and terms of use](docs/policies.md)

## License

Apache-2.0. Third-party parts listed in [SOURCES.md](SOURCES.md) keep their own licenses, whose texts are in
[LICENSES/](LICENSES/). See [LICENSE](LICENSE) and [NOTICE](NOTICE).
