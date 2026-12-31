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

The skill reuses the complete core in context or reads it once if missing. Without the core at session start the model
may not select the skill for a merge or service question, so use the explicit invocation above.

To check delivery, ask in a new session: “Quote the first line of the devflow core you got at session start. Read no
files, and say none if there is none.” From 0.27.0 on, compare it with
the line in the [release notes](https://github.com/wotjr1649/devflow/releases) of your version, `devflow core` and eight
characters. If it differs, is missing or the answer is unclear, check the installed version, that the session started after
the update, that the plugin is enabled, the shell above and, in Codex, its trust in `/hooks`.

Enable the plugin in a trusted folder. Review both hook definitions in `/hooks` before
using it in Codex, and trust it again after every update; until you do, the core rules do not arrive. Codex asks
again when an update changes a bundled script, and its source from 0.164.0 hashes every plugin file (read, not
reproduced: [host facts](docs/research/host-facts.md)). Remove any earlier manual startup registration before upgrading. For supported shells, trust and fallback, see
[delivery checks](docs/development.md#core-delivery).

[Version-specific release and CI evidence](https://github.com/wotjr1649/devflow/releases)

### Session band in Claude Code

Claude Code shows one line above the prompt with the stage of your change and what the session uses, in two rows or more where the window is
narrow. The desktop app names the branch and model itself, so its line leaves them out. Codex has none.

```text
🌿 fix/login │ 🔨 In progress │ 🧠 410K/1M │ 🕔 24% │ 📅 12% │ 🪙 908K │ 💰 $12.40 │ 🤖 Opus 5.6 high
```

The stages are `📝 Planning`, `👍 Approved`, `🔨 In progress`, `🔍 In review` (pushed) and `✅ Done` (merged). What the change needs next
stands beside them, such as `📝 Planning · needs approval`. The cost is Claude Code's estimate at list price, not a bill. The
[band spec](docs/specs/band.md) lists every part. The band needs Claude Code 2.1.304 or later (from its documentation; run on 2.1.358 only). To turn off the band alone, set
**Session band** to false in `/config` in a terminal session. The core rules and the edit guard stay on.

## Use

| Task | Example request | First result | When you approve |
|---|---|---|---|
| Ordinary change | “Fix the typo in the report header.” | Agree on the expected header, edit and test | No contract for this unlisted fix in one pull request (PR) |
| Contract change | “Draft a contract for CSV export.” | One page of scope and checks | Before implementation |
| Work while you are away | “Finish this. Nobody can answer until tomorrow, so pick what is easiest to undo and list it in the report.” | The work and a list of its choices (tried with Claude Sonnet) | Approval of contracts, as for listed paths or several PRs, real data, permissions and merges still wait for you |
| [First setup](#independent-skills) | `$devflow:repo-setup` in Codex or `/devflow:repo-setup` in Claude Code | Missing shared files and proposed edits | Once for the plan or required contract. None if complete |
| [Adoption](#adopt-devflow-in-an-existing-project) | `$devflow:devflow` “Adopt devflow here.” | Instructions, ignores and optional risk paths | Once for any changes, even with setup |
| Incident | “Diagnose the error spike on this deployed revision. Read-only.” | A cited diagnosis separating observations from possible causes | A recovery action needs its own permission |

The [core](skills/devflow/core.md) applies in every session and has no switch. It handles ordinary edits, branch rules
and checks. For a contract, review or merge, the [devflow skill](skills/devflow/SKILL.md) finds the change afresh from
its folder, Git and the PR.

### Contract and approval

A contract is required only for a listed path, several PRs or a request for a contract. List paths such as permissions,
migrations or deployment in `docs/risk-paths.txt`. The list itself also counts when the target branch's CI requires
approval for it, even on first creation.

For CSV export the agent drafts `docs/changes/csv-export/contract.md` from the [template](skills/devflow/assets/contract.md).
After you approve it, `approve` records its digest in `approval.json`. Editing the contract makes the record stale.

- **Content.** The [helper](docs/specs/checks.md#running-it) command `approval docs/changes/csv-export` reports
  `build: ready` for a matching record. Anyone with write access can create one.
  Use host reviews and branch protection to verify the approver.
- **PR gate.** Put `Change: csv-export` on its own line. The [gate](docs/specs/checks.md#gate) can pass a PR
  containing only that draft without checking approval. A finished contract cannot cover new work unchanged.
- **Merge readiness.** Check the committed PR head, required checks and independent review. A local record alone
  is insufficient. Record evidence in the PR body or, without a PR, in the report.
- **Permission.** [Merging](skills/devflow/references/deploy.md#merge) still needs your explicit request.

[Earlier contracts](docs/specs/workflow.md#contract) with `intent.md` and `plan.md` stay valid.

### Independent skills

[repo-setup](skills/repo-setup/SKILL.md) works from its folder alone. Invoke `$repo-setup` (Codex) or `/repo-setup` (Claude Code).
Use the [prefixed commands](#use) with the plugin. It checks the README, agent instructions, Git files, check command,
license, overview and decisions. Path rules and hooks need evidence.

The core names four other independent skills. `decision-interview` structures questions, `write-prompts`
drafts briefs and handoffs, `repo-instructions` writes AGENTS.md and CLAUDE.md, and `write-docs` writes READMEs in the
requested languages, overviews, decisions and specs. Claude Code also uses descriptions. Codex CLI lists names by
default. Name the skill or set `omit_skill_descriptions = false` under `[features]` and restart Codex.

### Adopt Devflow in an existing project

Ask `$devflow:devflow` (Codex) or `/devflow:devflow` (Claude Code) to adopt devflow. Setup is independent.
Request both together for one plan.

Review the [two AGENTS.md sentences](docs/specs/repository.md#project-agentsmd-format) for sessions missing the core,
[Git ignores](docs/specs/repository.md#project-files) for private notes and evidence, and any risk paths you pick.
Keep your checks and review gates. Inspect staged files. No config file is needed.

To enforce approvals in CI, run the [gate](docs/specs/checks.md#gate) on every pull request into the default branch, as
[this repository's job](.github/workflows/change-approval.yml) does:

- Copy `devflow-gate.cjs` and `devflow-check.cjs` from `skills/devflow/scripts/` into one folder of your repository.
- Check out the pull request's merge commit with full history (`fetch-depth: 0`). Take both scripts from the base commit
  `HEAD^1`, not from the pull request, and run `node <copy>/devflow-gate.cjs HEAD^1 HEAD` with the body in `PR_BODY`.
- Start the job on `opened`, `synchronize`, `reopened` and `edited`, so an edited body is judged again.
- List the workflow file and both scripts in `docs/risk-paths.txt`. Otherwise one pull request can switch the gate off
  without approval, and the next ones pass.

The gate cannot judge the pull request that adds it, because the base has no scripts yet, so the job fails there. Review and
merge that one yourself, then make the job a required check. A pull request that edits the workflow file can still avoid the job, so review such edits.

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
core rules, and check the installed version. If Codex asks to review hooks when it starts, review and trust them. After
`Continue without trusting (hooks won't run)`, or closing that question, the edit guard's hook can still block every patch
until you trust it, with a message that names neither devflow nor a branch. In an open Claude Code, `/clear` alone keeps
the old version: run `/reload-plugins` first, or restart it. The publisher updates both catalog entries after verifying the release tag.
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
- The approval gate is an instruction to the agent. The plugin installs nothing that blocks a merge; your project's CI and
  branch protection decide what can merge.
- An [edit guard](docs/specs/workflow.md#edit-guard) blocks the hosts' file-edit tools on `main`, `master` and the branch
  `origin/HEAD` names, and on a detached HEAD, in every Git repository, even when you ask for the edit there. The work goes to a
  task branch. Ignored files stay editable. This includes notes or dotfiles repositories kept on `main`. Shell writes are not covered.
- The guard needs Node.js 24 or later on your PATH, Claude Code 2.1.295 or later and Codex 0.175.0 or later. Without Node.js every
  such edit is blocked, also outside Git. Claude Code cannot turn off this hook alone: disabling the plugin or all hooks also removes the core rules.
  In Codex an update may block every patch until you trust the hooks again.
- The [session band](docs/specs/band.md) is a hint: it proves no review, merge or deployment, and shows a merge only after a fetch. It
  reads the figures Claude Code already holds, writes no file and uses no network.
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
  [skills](docs/specs/skills.md) · [repository](docs/specs/repository.md) · [packaging](docs/specs/packaging.md) · [session band](docs/specs/band.md) ·
  [local development and checkout verification](docs/development.md)
- [Data handling and terms of use](docs/policies.md)

## License

Apache-2.0. Third-party parts listed in [SOURCES.md](SOURCES.md) keep their own licenses, whose texts are in
[LICENSES/](LICENSES/). See [LICENSE](LICENSE) and [NOTICE](NOTICE).
