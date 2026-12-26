# devflow

A development workflow plugin for AI agents. An ordinary change goes from its done criteria to the edit and its tests
without documents. A change gets a one-page contract that you approve before code only when it touches a path you list,
needs several pull requests or you ask for one. Every pull request gets one independent review. It works with or without
Git, and the workflow stores no work memory (progress, next action or session records); the independent skills write
records only on request. GitHub Issues are optional.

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
clear and compact, on Claude Code and Codex, with the same text on Windows, macOS and Linux. macOS and Linux need only sh.
On Windows, Codex needs PowerShell 7 at `C:\Program Files\PowerShell\7\pwsh.exe`, even when Git Bash is installed; Claude
Code needs Git Bash or that PowerShell 7. Without it the rules are missing and no error appears. Then invoke the skill
yourself (`/devflow:devflow` in Claude Code, `$devflow:devflow` in Codex), which links the core rules.

To check delivery, ask in a new session: “Quote the first line of the devflow core you got at session start. Read no
files, and say none if there is none.” From 0.27.0 on, compare it with
the line in the [release notes](https://github.com/wotjr1649/devflow/releases) of your version, `devflow core` and eight
characters. If it differs, is missing or the answer is unclear, check the installed version, that the session started after
the update, that the plugin is enabled, the shell above and, in Codex, its trust in `/hooks`.

Enable the plugin in a trusted folder. Review the definition in `/hooks` before
using it in Codex, and trust it again after every update; until you do, the core rules do not arrive. Codex asks
again when an update changes a bundled script, and its source from 0.164.0 hashes every plugin file (read, not
reproduced: [host facts](docs/research/host-facts.md)). Remove any earlier manual startup registration before upgrading. For supported shells, trust and fallback, see
[delivery checks](docs/development.md#core-delivery).

[Version-specific release and CI evidence](https://github.com/wotjr1649/devflow/releases)

## Use

Ask in plain words. The [devflow skill](skills/devflow/SKILL.md) finds the change from its folder, Git and the pull
request on every request; nothing is stored between sessions. An ordinary change does not load it.

The core ([`skills/devflow/core.md`](skills/devflow/core.md)) says when a change needs a contract and carries the branch
safety lines and the working rules. It applies in every conversation and has no switch. Required approvals and checks stay
in force.

| Start here | Example request | First outcome |
| --- | --- | --- |
| Ordinary change | “Add a CSV export option to the report command.” | Agree what is done when, edit, run the affected tests; no documents or approval. |
| Change with a contract | “Write a contract for the change to the public response format.” | A draft contract, then one request for your approval before code. |
| Operational signal | “Diagnose the production incident behind the elevated error rate for this deployed revision. Read-only.” | A cited diagnosis that keeps observation apart from cause. |

### Contract and approval

A change needs a contract only when it touches a path in `docs/risk-paths.txt`, needs several pull requests, or you ask
for one. List there the paths whose changes need your approval, such as permissions, migrations or deployment; without
the list such a change starts without a contract, and only a pull request brings its review. The contract is
`docs/changes/<id>/contract.md`, from the [template](skills/devflow/assets/contract.md). After you approve it, the agent
runs the helper's `approve`, which writes `approval.json` bound to the file's digest, and `approval <folder>` reports a
later edit as stale. The record shows what was approved, not by whom: anyone who can write the file can make a valid one.
Where you must prove the approver, use your host's required reviews and branch protection. Folders with `intent.md` and `plan.md` from earlier versions stay valid. Check and review evidence
goes to the pull request body, or without a pull request to the report. [Workflow contract](docs/specs/workflow.md)

### Independent skills

The four independent skills (`decision-interview`, `write-prompts`, which ships prompt and brief skeletons,
`repo-instructions`, which ships AGENTS.md and CLAUDE.md skeletons, and `write-docs`, which ships skeletons for a README in
each language you name, an overview, decisions and specs) work in any repository. The core tells
an agent when to use each. Claude Code also selects them by their descriptions. Codex CLI lists skills by name only by default, so name the skill in the request or set
`omit_skill_descriptions = false` under `[features]` in the Codex configuration and restart Codex.

### Adopt Devflow in an existing project

Install the plugin, open the checkout in a fresh session and run `/devflow:repo-setup` in Claude Code or
`$devflow:repo-setup` in Codex; it runs only when you invoke it. It checks the root files every repository shares, shows one
plan with what is missing, and writes after you approve: README.md, AGENTS.md and CLAUDE.md, `.gitignore`, `.gitattributes`,
`docs/risk-paths.txt` with paths you pick, `docs/specs/` with an overview and decisions, and a check command. It proposes rules
for certain paths and hooks only where the repository shows a need. Existing text stays.

A project needs no devflow configuration file; keep its
instructions, check commands, CI and review gates. Use the [project ignore
rules](docs/specs/repository.md#project-files) for private evidence and notes, and check the staged file list before
committing. A project that wants CI to hold a listed path without approval also adds the
[gate](docs/specs/checks.md#gate). The delivered core already directs agents to load devflow for a change that needs a
contract. Add the two sentences of the [project AGENTS.md format](docs/specs/repository.md#project-agentsmd-format) so
that a host which skips delivery still selects devflow and checks the branch; without both, devflow runs only when
invoked (`/devflow`).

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
core rules, and check the installed version. In an open Claude Code, `/clear` alone keeps the old version: run
`/reload-plugins` first, or restart it. The publisher updates both catalog entries after verifying the release tag.
Claude Code also needs a new manifest version to replace its cached copy.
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
  installs no agent definitions. A role's limits are instructions, not tool restrictions. See
  [host facts](docs/research/host-facts.md).
- Models: the supported models and what was last measured on each are in the
  [eval contract](docs/specs/eval.md#models). Claude main sessions use Sonnet or Opus.
  Haiku can gather read-only evidence only when the host enforces its allowed files and tools.
- There is no automatic Issue text filter: before an Issue, PR or comment write, the agent checks the text as the
  [safety contract](docs/specs/safety.md#secrets-and-shared-text) requires.

Version changes happen only during an explicitly requested release; see [version policy](docs/specs/packaging.md#version).
Installing and updating a host remain owner actions.

## Project documentation

- [Current design decisions](docs/design/current-decisions.md)
- [Workflow](docs/specs/workflow.md) · [safety](docs/specs/safety.md) · [checks](docs/specs/checks.md) ·
  [skills](docs/specs/skills.md) · [repository](docs/specs/repository.md) · [packaging](docs/specs/packaging.md) ·
  [local development and checkout verification](docs/development.md)
- [Data handling and terms of use](docs/policies.md)

## License

Apache-2.0. Third-party parts listed in [SOURCES.md](SOURCES.md) keep their own licenses, whose texts are in
[LICENSES/](LICENSES/). See [LICENSE](LICENSE) and [NOTICE](NOTICE).
