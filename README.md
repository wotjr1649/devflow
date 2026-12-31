<h1 align="center"><img src="docs/assets/banner.svg" alt="devflow" width="720"></h1>

<p align="center"><strong>Let AI agents handle everyday changes, and keep the risky ones waiting for your approval.</strong><br>A development workflow plugin for Claude Code and Codex on Windows, macOS and Linux.</p>

<p align="center">
  <a href="https://github.com/wotjr1649/devflow/releases/latest"><img src="https://img.shields.io/github/v/release/wotjr1649/devflow" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/wotjr1649/devflow" alt="License"></a>
</p>

<p align="center"><strong>English</strong> · <a href="README.ko.md">한국어</a></p>

## Why

An AI agent edits fast, but it can start on a guess, change a migration like any other file and call its own work done.
devflow gives every session the same short working rules and asks for paperwork only where a mistake is costly.

| Without shared rules | With devflow |
|---|---|
| A fix can start before the goal is clear | The agent settles what counts as done, then edits and tests |
| A risky file changes like any other | You approve a one-page contract before code, for the paths you list |
| Edits can land on `main` | File edits there are blocked and move to a task branch |
| The author judges its own work | Every pull request gets one independent review |

## How it works

![A change goes from agreeing on what counts as done, to building, to one review, to a merge you ask for. A contract you approve comes before building only for paths you list, work that needs several pull requests, or on request.](docs/assets/flow.svg)

devflow works with or without Git, GitHub Issues are optional, and the workflow stores no progress or session records.

## Install

You need [Node.js](https://nodejs.org) 24 or later on your PATH. On Windows, Claude Code also needs Git Bash or PowerShell 7, and
Codex needs [PowerShell 7](docs/guide.md#delivery-and-trust). The plugin runs hooks in every session, and one of them blocks file
edits on `main` in **every** Git repository you open ([limits](#limits)).

Claude Code:

```bash
claude plugin marketplace add wotjr1649/marketplace
claude plugin install devflow@wotjr1649
```

Codex, then review and trust both hooks in `/hooks`:

```bash
codex plugin marketplace add wotjr1649/marketplace
codex plugin add devflow@wotjr1649
```

To check it, start a new session and ask:

```text
Quote the first line of the devflow core you got at session start. Read no files, and say none if there is none.
```

The answer is `devflow core` and eight characters. If not, see [delivery and trust](docs/guide.md#delivery-and-trust).

## First use

Ask for changes as usual; the rules are already in the session. To set up a repository, paste this in Claude Code (in Codex, start
with `$devflow:devflow`):

```text
/devflow:devflow Adopt devflow here.
```

The agent proposes agent instructions, Git ignores and the risky paths you may want to list, and waits for your approval.

| To | Ask |
|---|---|
| Plan a risky change | “Draft a contract for CSV export.” |
| See where a change stands | “What is the status of this change, and what comes next?” |
| Check a pull request | “Review PR readiness without making changes.” |
| Investigate an incident | “Diagnose the error spike on this deployed revision. Read-only.” |

## Results

Not yet compared with working without devflow. The project measures only how reliably each supported model follows the rules, and
records the misses too, in the [evaluation results](docs/specs/eval.md#models).

## Limits

- Approval is an instruction to the agent, not a lock. Your CI and branch protection decide what can merge.
- The edit guard also covers notes or dotfiles repositories kept on `main`, and does not see shell writes. Without Node.js it
  blocks every file edit, and it cannot be turned off alone.
- In Codex, trust the hooks again after every update. Until you do, the rules do not arrive and patches may be blocked.
- Models: use Sonnet or Opus for Claude Code main sessions. The [eval contract](docs/specs/eval.md#models) lists every supported model.

[All prerequisites and limits](docs/guide.md#prerequisites-and-limits)

## Documentation

- [Guide](docs/guide.md): approval, other skills, [adoption and CI](docs/guide.md#adopt-devflow-in-an-existing-project),
  [updates](docs/guide.md#update) and the [session band](docs/guide.md#session-band-in-claude-code)
- [Design decisions](docs/design/current-decisions.md): why it works this way
- Specs: [workflow](docs/specs/workflow.md) · [safety](docs/specs/safety.md) · [checks](docs/specs/checks.md) ·
  [skills](docs/specs/skills.md) · [repository](docs/specs/repository.md) · [packaging](docs/specs/packaging.md) ·
  [session band](docs/specs/band.md)
- [Local development](docs/development.md): run and verify a checkout
- [Data handling and terms of use](docs/policies.md)

## License

[Apache-2.0](LICENSE), with a [NOTICE](NOTICE). Third-party parts listed in [SOURCES.md](SOURCES.md) keep their own licenses, whose
texts are in [LICENSES/](LICENSES/).
