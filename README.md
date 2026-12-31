<h1 align="center"><img src="docs/assets/banner.svg" alt="devflow" width="720"></h1>

<p align="center"><strong>Let AI agents handle everyday changes, and have them ask before they change the paths you mark as risky.</strong><br>A development workflow plugin for Claude Code and Codex.</p>

<p align="center">
  <a href="https://github.com/wotjr1649/devflow/releases/latest"><img src="https://img.shields.io/github/v/release/wotjr1649/devflow" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/wotjr1649/devflow" alt="License"></a>
</p>

<p align="center"><strong>English</strong> · <a href="README.ko.md">한국어</a></p>

## Why

An AI agent edits fast, but it can start on a guess, change a migration like any other file and call its own work done.
devflow gives every session the same short working rules. For the changes you choose, the agent first writes a **contract**: one page
with the goal, done criteria, scope, decisions, risks and undo, which you approve before it writes code.

| Without shared rules | With devflow |
|---|---|
| A fix can start before the goal is clear | The agent settles what counts as done and asks what only you can answer |
| A risky file changes like any other | You approve a contract first, for the paths you list |
| Edits can land on the default branch | File edits there are blocked, even if you ask, and go to a task branch |
| The author judges its own work | Another AI agent, which did not write it, reviews every pull request once |

## What it looks like

An agent that tries to edit a file on `main` gets this (shortened):

```text
devflow guard: no file was changed. "src/report.js": It is on the default branch "main" of its repository.
Create or reuse this task's named branch there (git switch -c) [...] then repeat the edit.
```

In Claude Code, a band above the prompt shows where your change stands, for example:

```text
🌿 fix/login │ 🔨 In progress │ 🧠 410K/1M │ 🕔 24% │ 📅 12% │ 🪙 908K │ 💰 $12.40 │ 🤖 Opus 5.6 high
```

A contract from this repository: [Bash commands no longer wait two minutes for input](docs/changes/stdin-hang/contract.md).

## What you get

| Part | What it does |
|---|---|
| Working rules | At most 700 tokens, loaded at the start of every session |
| Edit guard | Blocks file edits on the default branch |
| `devflow` skill | Contracts, reviews, merges, rollout checks and incident diagnosis |
| Session band | Stage, context, limits and estimated cost in Claude Code; turn it off in `/config` |
| `decision-interview` skill | Interviews you about open decisions |
| `write-prompts` skill | Briefs and handoffs for other agents and sessions |
| `write-docs` skill | READMEs, overviews, decision records and specs |
| `repo-instructions` skill | `AGENTS.md` and `CLAUDE.md` |
| `repo-setup` skill | Files a shared repository lacks, only when you call it |

## Results

devflow made agents ask first and stay off `main`, but they also missed more cases.

| Measure | No plugin | devflow 0.24.0 |
|---|---|---|
| Sessions that worked on a new branch | 1 of 78 | 78 of 78 |
| Sessions that asked about a missing decision before editing | 0 of 18 | 15 of 18 |
| Missed cases per change, counted by blind readers | 0.29 | 0.95 |

Time, cost and passed hidden tests (69 against 63 of 78) differed no more than chance can explain. The [comparison](https://github.com/wotjr1649/devflow/releases/tag/package-v0.24.0) of
December 2026 ran 13 tasks three times each with Claude Sonnet 5.6 and Opus 5.6 on Windows; devflow's author wrote the tasks and
picked the first two rows after seeing the results. The [missed cases](docs/changes/trim-dated-wording/contract.md#decisions) led to new
rules, and the comparison has not been repeated since.

## Install

You need:

- [Node.js](https://nodejs.org) 24 or later and, for work in Git repositories, Git, both on your PATH
- Claude Code 2.1.295 or later, or Codex 0.175.0 or later
- On Windows, a shell for the hooks: Codex needs PowerShell 7 at `C:\Program Files\PowerShell\7\pwsh.exe`, and Claude Code needs that
  or Git Bash. If the shell is missing, the rules do not arrive and no error appears

Automated tests run on Windows and Linux, not on macOS. The edit guard works in **every** Git repository, not only where you adopt
devflow: it blocks file edits on `main`, `master`, the branch `origin/HEAD` names and a detached HEAD.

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

Then review and trust both hooks in Codex's `/hooks`, and look there again after every update. Until you trust them the rules do not
arrive and edits may be blocked.

To check either host, start a new session and ask:

```text
Quote the first line of the devflow core you got at session start. Read no files, and say none if there is none.
```

The answer is `devflow core` and an eight-character fingerprint of the rules, as in the
[release notes](https://github.com/wotjr1649/devflow/releases) of your version. If not, see
[delivery and trust](docs/guide.md#delivery-and-trust).

To remove devflow:

```bash
claude plugin uninstall devflow@wotjr1649
codex plugin remove devflow@wotjr1649
```

## First use

Ask for changes as usual; the rules are already in the session. To make changes wait for your approval, list their paths in
`docs/risk-paths.txt`, one per line. A folder covers everything in it, and wildcards do not work:

```text
migrations
.github/workflows
```

Or let the agent suggest the paths, `AGENTS.md` lines and Git ignores. It changes files after you approve. In Codex, start with
`$devflow:devflow` instead:

```text
/devflow:devflow Adopt devflow here.
```

| To | Ask |
|---|---|
| Plan a risky change | “Draft a contract for CSV export.” |
| See where a change stands | “What is the status of this change, and what comes next?” |
| Check a pull request | “Review PR readiness without making changes.” |
| Investigate an incident | “Diagnose the error spike on this deployed revision. Read-only.” |
| Leave it working while you are away | “Finish this. Nobody can answer until tomorrow, so pick what is easiest to undo and list it in the report.” |

## How it works

![A change goes from agreeing on what counts as done, to building, to one review by another AI agent, to a merge you ask for. A contract you approve comes before building only for paths you list, several pull requests, or on request. After a merge the next part of an approved contract starts by itself.](docs/assets/flow.svg)

- **Contract.** Any edit to an approved contract needs your approval again.
- **Several pull requests.** One approval covers all parts. After each merge and passing checks the agent starts the next part without
  asking, unless you tell it to wait. Every merge still needs your word.
- **No pull request.** An ordinary change ends after its tests. A contract change still gets the review.
- **Records.** The workflow stores no progress or session records. It works without Git, and GitHub Issues are optional.

## Limits

- devflow does not judge risk itself. Until you list a path, a change to it needs no approval, whatever it contains.
- Approval is an instruction to the agent, not a lock. Your CI and branch protection decide what can merge; an
  [optional CI check](docs/guide.md#adopt-devflow-in-an-existing-project) can require the approval.
- The edit guard does not see writes by shell commands or MCP tools. Without Node.js it blocks every file edit, and without Git every
  edit in a repository. Claude Code cannot turn it off alone.
- Models: devflow supports Claude Sonnet 5.6 and Opus 5.6, and GPT-6.2 Sol in Codex. How often each followed the rules is in the
  [eval contract](docs/specs/eval.md#models).

[More limits](docs/guide.md#prerequisites-and-limits)

## Documentation

- [Guide](docs/guide.md): approval, skills, [adoption and CI](docs/guide.md#adopt-devflow-in-an-existing-project),
  [updates](docs/guide.md#update) and the [session band](docs/guide.md#session-band-in-claude-code)
- [Design decisions](docs/design/current-decisions.md): why it works this way
- Specs: [workflow](docs/specs/workflow.md) · [safety](docs/specs/safety.md) · [checks](docs/specs/checks.md) ·
  [skills](docs/specs/skills.md) · [repository](docs/specs/repository.md) · [packaging](docs/specs/packaging.md) ·
  [session band](docs/specs/band.md)
- [Local development](docs/development.md): run and verify a checkout
- [Data handling and terms of use](docs/policies.md)
- Problems and questions: [GitHub Issues](https://github.com/wotjr1649/devflow/issues)

## License

[Apache-2.0](LICENSE), with a [NOTICE](NOTICE). [SOURCES.md](SOURCES.md) lists where files and ideas come from.
