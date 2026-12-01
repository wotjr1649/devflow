# devflow

A development workflow plugin for AI agents. Plan, verify and hand off software changes with or without Git.
GitHub Issue tracking is optional.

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
If migrating from `devflow@devflow`, confirm the new install and hook trust before disabling the old plugin.

**Verified hosts.** Public `v0.6.0` was verified on Windows with Codex and Claude Code for fresh installation,
update from `v0.5.1`, and startup and shutdown hooks.
Git and Git-free handoffs were tested with both hosts in isolated Windows projects.
[Release and CI evidence](https://github.com/wotjr1649/devflow/releases/tag/v0.6.0)

## Use

Ask in plain words to plan, implement approved work, resume, review, or check delivery readiness.
The [devflow skill](skills/devflow/SKILL.md) routes eligible work to Change, Resume, or Delivery.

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
the status criterion open. [Change lifetime](docs/specs/documents.md#change-lifetime)

Use [approved change records](docs/specs/documents.md#assigned-change-directories). For a Git project using
main-first planning, land the approved documents before creating any linked implementation worktree.
[Worktree layout](#worktree-layout-for-handoffs)

### Optional GitHub Issue tracking

A configured GitHub repository uses `.devflow.json`. A valid SessionStart card supplies the Issue state, local
ledger and trusted `Tool:` path. [Issue profile](docs/specs/repository.md#devflowjson)

### Operational follow-up

The project's monitoring and deployment tools supply the signal, evidence and authorized rollback.
Devflow routes diagnosis and the proposed follow-up through the same approval and verification workflow.
[Lifecycle contract](docs/specs/lifecycle.md#operational-follow-up)

The four independent skills (`decision-interview`, `write-prompts`, `audit-prompts`, `agent-instruction-design`)
work in any repository. The plugin can cue the relevant skills for a decision or a delegation brief.

### Adopt Devflow in an existing project

Install the plugin in the host and open the existing checkout in a fresh session. Keep the project's layout,
instructions and check commands. Compare `git status --short --untracked-files=all` before installation and
after opening the session to confirm tracked and non-ignored paths are unchanged.

Keep permanent contracts and ordinary change records in the project's existing documentation. For an
[operator-assigned change](docs/specs/documents.md#assigned-change-directories), put `intent.md`, `spec.md`
and `plan.md` under `docs/changes/<id>/` and give each participating session the exact trusted command.
For status-only requests, run the authorized standalone `change-check resume <id>` and report its result without
opening work records or the diff or rerunning checks. An assigned independent review runs its own standalone
`change-check review <id>` and follows the Change reference before inspecting the approved scope.
Record the approved scope, observed checks and next step for handoff.
Use the helper in each installed plugin. Verify its path and authorize the exact standalone invocation in the
host, such as `node '<installed plugin>/bin/devflow-state' change-check <stage> <id>`.
Project checkouts only need their own tools and records.

Use the [project ignore rules](docs/specs/repository.md#gitignore-managed-block) for local records and check
the staged file list before committing. Add the optional [Issue profile](docs/specs/repository.md#devflowjson)
after the full verification command runs from a fresh checkout and covers the project's required checks.
Keep the project's existing CI and review gates in effect.

#### Worktree layout for handoffs

In a new Git project using main-first planning, open the primary checkout for decisions, design and plan approval.
Land the approved documents in `main` through the project's normal approval path. When isolation or parallel writes
are needed, create a change branch and worktree from that exact document commit before implementation.
Set the document line endings before approval (for example, `docs/changes/**/*.md text eol=lf` in `.gitattributes`).
Verify the new checkout has the approved document bytes.

```text
project/                         # primary checkout, normally on main
  .git/
  .gitattributes                # preserves approved document bytes across checkouts
  .gitignore                    # ignores /.work/
  AGENTS.md
  CLAUDE.md                     # imports AGENTS.md when needed
  docs/changes/<id>/            # approved intent.md, spec.md and plan.md
  .work/
    worktrees/<id>/             # linked implementation checkout
    devflow/                    # private Issue state when Issue tracking is enabled
```

Existing projects keep their document and checkout conventions. For a sequential handoff, each participating
session opens the same absolute checkout and confirms its branch, revision and change ID. Transfer write ownership
at handoff.
Use separate worktrees for concurrent writers. Git-free projects hand off the approved local documents and check evidence.
See [workspace records and cleanup](docs/local-development.md#workspace-records-and-cleanup) for what to retain before
removing a worktree.

Keep the optional [delegation state directory](docs/local-development.md#release-smoke-checklist) outside the
primary and linked checkouts and their Git metadata. Allow writes there only for the approved comparison.
Pass the same canonical `--state-dir` to `before` and `after`, and use the original token for `after`.
A nested worktree can be included in a snapshot of its parent checkout even when Git ignores it.
Compare in a quiet interval when no other writer can change the snapshot or shared Git state.

### Moving from v0.4.0

Update any saved prompts or project instructions that use the old slash commands.

| Previous command | Current route |
| --- | --- |
| `/development-start`, `/pr-review-workflow`, `/workspace-cleanup` | In a repository with `.devflow.json`, ask in plain words to start work, check PR readiness, or clean up. |
| `/grilling` | `decision-interview` for unresolved decisions. |
| `/prompt-generator` | `write-prompts` to draft a prompt. Ask for `audit-prompts` when the draft needs independent review. |
| `/writing-for-agents` | `agent-instruction-design` for persistent agent instructions. |

A project without Git proves changes and authorized local delivery with local checks and artifact identities.

Replace references to Claude Code's former `devflow:explorer`, `devflow:reviewer`, and `devflow:implementer` roles with
scoped `general-purpose` briefs. Review their permissions and attempt limits when migrating existing subagent rules.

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
[Release verification and rollback](docs/specs/repository.md#release-and-rollback)
If Codex registers a local checkout of the shared catalog, use the
[local catalog update procedure](https://github.com/wotjr1649/marketplace#codex에-로컬-catalog-checkout을-등록한-경우).

For local development, this repository's catalogs are named `devflow-local`, with the identifier
`devflow@devflow-local`. Codex installs from that catalog; Claude Code can load the same clean worktree directly
with `--plugin-dir`, displayed as `devflow@inline`. See the [local development runbook](docs/local-development.md)
for isolated profiles, startup, source and cache updates, and verification. This development path is not the
release channel ([distribution contract](docs/specs/repository.md#distribution)).

## Prerequisites and limits

- The installed plugin's hooks and `devflow-state` commands require Node.js 22, 24, or 26 (the CI matrix). The standalone
  Markdown skills and unassigned local workflow can run without `devflow-state`.
- Issue-tracked work also needs Git, an authenticated GitHub CLI (`gh`), a `github.com` origin and appropriate repository
  access. Local assignment checks can run without Git or `gh`. Shared finding records require a Git repository with a
  verifiable main worktree.
- Installing the plugin does not configure a project. See [existing project setup](#adopt-devflow-in-an-existing-project).
  Combined brief requests and valid local assignments can receive hook guidance without a project profile.
- Hooks resume work, track sessions and restrict supported editing tools during an assigned document revision.
  Host permissions govern other execution surfaces. `devflow-state` filters its own Issue writes, and review
  checks changes to tests.
- Delegated agents are the hosts' built-ins (`general-purpose` in Claude Code, `spawn_agent` in Codex); this plugin
  installs no agent definitions. A role's report-only or no-spawn limit is an instruction, not a tool restriction. The
  main session's check before and after each explorer and reviewer (`devflow-state delegation-check`) catches visible
  effects without running git after the agent; it is not isolation. See [host facts](docs/research/host-facts.md).
- Complete the [handoff and release](docs/specs/ledger.md#concurrent-sessions) before ending or switching tracked sessions.

Version changes happen only during an explicitly requested release; see [version policy](docs/specs/repository.md#version).
Installing, trusting hooks and updating a host remain owner actions.

## Project documentation

- [Overview and workflow](docs/design/overview.md) · [current decisions](docs/design/current-decisions.md)
- [Documents](docs/specs/documents.md) · [lifecycle](docs/specs/lifecycle.md) · [repository](docs/specs/repository.md) ·
  [hooks](docs/specs/hooks.md) · [local development and checkout verification](docs/local-development.md)
- [Data handling and terms of use](docs/policies.md)

## License

Apache-2.0. Third-party parts listed in [SOURCES.md](SOURCES.md) keep their own licenses, whose texts are in
[LICENSES/](LICENSES/). See [LICENSE](LICENSE) and [NOTICE](NOTICE).
