# devflow

A development workflow plugin for Claude Code and Codex. Plan consequential work,
carry approvals and check evidence into new sessions, and review changes before delivery.
Use GitHub Issues and a local ledger for tracked work, or the project's local records for
work in a repository or directory without Issue tracking.

**Status:** in use. devflow runs its own development on Claude Code and Codex.

- What devflow is: [docs/design/overview.md](docs/design/overview.md)
- Current choices and reasons: [docs/design/current-decisions.md](docs/design/current-decisions.md)
- [Data handling and terms of use](docs/policies.md)
- What a session does: [the devflow skill](skills/devflow/SKILL.md) and its references
- Contracts: [documents](docs/specs/documents.md), [issues](docs/specs/issues.md), [ledger](docs/specs/ledger.md),
  [lifecycle](docs/specs/lifecycle.md), [orchestration](docs/specs/orchestration.md),
  [repository](docs/specs/repository.md), [eval](docs/specs/eval.md)

## Use

Ask in plain words to plan, implement approved work, resume, review, or check delivery readiness.
The `devflow` skill routes eligible work to Change, Resume, or Delivery.

| Start here | Example request | First outcome |
| --- | --- | --- |
| Small local fix | “Fix the empty title and run the existing check.” | Confirm the scope and check. A Git-free project records local evidence. |
| Shared contract | “Plan a change to the public response format. Ask before implementing.” | Record and approve the intent, spec and plan before building. |
| Operational signal | “Diagnose the production incident behind the elevated error rate for this deployed revision. Read-only.” | Tie the signal to the artifact and propose a follow-up for approval. |

For example, a shipped change `search-v1` added case-sensitive matching. A later request for case-insensitive
matching gets a new change ID. Link the `search-v1` delivery in its intent, plan from the current search contract,
and update that contract with the implementation and checks. For an empty-title HTTP 400 criterion, connect the
empty-title input, status assertion and actual check result. A check that only asserts that a response arrives leaves
the status criterion open. [Change lifetime](docs/specs/documents.md#change-lifetime)

- **Issue-tracked work.** A configured GitHub repository uses `.devflow.json`. A valid SessionStart card supplies
  the Issue state, local ledger and trusted `Tool:` path. [Repository contract](docs/specs/repository.md)
- **Local work.** Record consequential changes and checks in the project. Use a short note for bounded work and the
  approved intent, spec and plan for shared-contract changes. Git-free work uses local verification and artifact
  evidence. [Document contract](docs/specs/documents.md)
- **Operational follow-up.** A project's monitoring and deployment tools supply the signal, evidence and authorized
  rollback. Devflow routes diagnosis and the proposed follow-up through the same approval and verification workflow.
  [Lifecycle contract](docs/specs/lifecycle.md#operational-follow-up)

The four independent skills (`decision-interview`, `write-prompts`, `audit-prompts`, `agent-instruction-design`)
work in any repository. The plugin can cue the relevant skills for a decision or a delegation brief.

### Adopt Devflow in an existing project

Install the plugin in the host and open the existing checkout in a fresh session. Keep the project's layout,
instructions and check commands. Compare `git status --short --untracked-files=all` before installation and
after opening the session to confirm tracked and non-ignored paths are unchanged.

Keep permanent contracts and ordinary change records in the project's existing documentation. For an
[operator-assigned change](docs/specs/documents.md#assigned-change-directories), put `intent.md`, `spec.md`
and `plan.md` under `docs/changes/<id>/` and give both hosts the exact trusted command. Explicitly direct
status-only requests to run the standalone `change-check resume <id>` before reading work records or the diff,
then report without rerunning checks. Record the approved scope, observed checks and next step for handoff.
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
  CLAUDE.md                     # imports AGENTS.md when both hosts need it
  docs/changes/<id>/            # approved intent.md, spec.md and plan.md
  .work/
    worktrees/<id>/             # linked implementation checkout
    devflow/                    # private Issue state when Issue tracking is enabled
```

Existing projects keep their document and checkout conventions. Both hosts open the same absolute checkout
for a sequential handoff and confirm its branch, revision and change ID. Transfer write ownership at handoff.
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

## Install

Install `devflow@wotjr1649` from the publisher's shared
[marketplace](https://github.com/wotjr1649/marketplace). Its two host catalogs point at the same release tag in this
repository. Installation and updates are owner actions; see the [distribution contract](docs/specs/repository.md#distribution).

Claude Code:

```bash
claude plugin marketplace add wotjr1649/marketplace
claude plugin install devflow@wotjr1649
```

Codex:

```bash
codex plugin marketplace add wotjr1649/marketplace
codex plugin add devflow@wotjr1649
```

Start a new session after installation. In Codex, review and trust this plugin's hooks in `/hooks`; installation
alone does not trust them. When migrating from `devflow@devflow`, confirm the new installation and hook trust before
disabling the old plugin to avoid running duplicate hooks. Keep other plugins enabled.

To update after the publisher advances the release tag in the catalog:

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

## Verify a local checkout

Use this path to check a clone before installing anything. Steps 1 and 2 only read the repository and run its
checks. Step 3 runs against a scratch Claude Code profile, so it leaves your default profile, plugins and trust
choices alone.

1. Check that Node.js is version 22, 24, or 26 and that Git is available.

   ```bash
   node --version
   git --version
   ```

2. Clone this repository and run the repository checks from its root:

   ```bash
   git clone https://github.com/wotjr1649/devflow.git
   cd devflow
   node --test --test-timeout=120000 tests/*.test.js
   ```

   Check for `fail 0` and read any reported skip reasons. A skip does not prove the behavior.

3. Confirm Claude Code loads this checkout. `CLAUDE_CONFIG_DIR` points the command at an empty scratch profile,
   so nothing is written to your default one:

   ```bash
   scratch=$(mktemp -d)
   CLAUDE_CONFIG_DIR="$scratch" claude --plugin-dir "$PWD" plugin list
   rm -rf "$scratch"
   ```

   `devflow@inline` should show your checkout as its path and `loaded` as its status.

This confirms the checkout is sound and loads. It does not open a session, exercise hooks, or cover Codex and the
release channel. Opening a session with a dedicated profile, logging in, trusting hooks and installing are owner
decisions; the [local development runbook](docs/local-development.md) covers them, including isolated test
profiles and what to verify for each kind of change. A `.devflow.json` enables the Issue-tracked session card and
ledger behavior; see the [repository contract](docs/specs/repository.md).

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
- Before clearing a Codex session, complete the [handoff](docs/specs/ledger.md#concurrent-sessions): release its record last,
  then use `/clear`. Clearing alone can leave the previous session's warning until expiry.

Version changes happen only during an explicitly requested release; see [version policy](docs/specs/repository.md#version).
Installing, trusting hooks and updating a host remain owner actions.

## License

Apache-2.0. Third-party parts listed in [SOURCES.md](SOURCES.md) keep their own licenses, whose texts are in
[LICENSES/](LICENSES/). See [LICENSE](LICENSE) and [NOTICE](NOTICE).
