# Devflow plugin distribution

Devflow is a development workflow plugin for AI agents. An ordinary change is edited and tested. A change waits for your
approval of a one-page contract only when it touches a path you list, needs several pull requests or you ask for one.
Each pull request gets one independent review. It works with or without Git. GitHub Issues are optional.

Install Node.js 24 or later on your PATH for the helper's approval check and the edit guard. Install and update
`devflow@wotjr1649` through the [shared marketplace](https://github.com/wotjr1649/marketplace).
Use a host that supports the marketplace's `git-subdir` source. See the release notes for the verified host versions.
See the [Devflow source repository](https://github.com/wotjr1649/devflow) for usage, development and verification
documentation, and [GitHub Releases](https://github.com/wotjr1649/devflow/releases) for versioned release notes.

The plugin delivers its core rules at the start of every session through one `SessionStart` definition, on startup, clear
and compact, on Claude Code and Codex, with the same text on Windows, macOS and Linux. macOS and Linux need only sh.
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

An edit guard, one `PreToolUse` definition, blocks the hosts' file-edit tools on `main`, `master` and the branch `origin/HEAD` names,
and on a detached HEAD, in every Git repository, even when you ask for the edit there; use a task branch. Ignored files stay editable, and
shell writes are not covered. It needs Claude Code 2.1.295 or later and Codex 0.175.0 or later. Without Node.js every such edit is blocked,
also outside Git. Claude Code cannot turn off this hook alone: disabling the plugin or all hooks also removes the core rules. In Codex an update
may block every patch until you trust the hooks again.

In Claude Code 2.1.304 or later a session band above the prompt shows the stage of your change (`Planning`, `Approved`,
`In progress`, `In review` once pushed, `Done` once merged), what it needs next, the context, the plan limits your account has, the session's tokens and its cost. The cost is Claude Code's
estimate at list price, not a bill. A narrow terminal or desktop window gets two rows or more. The band reads local Git state and figures Claude Code already holds, writes no file and uses no network. To turn off the band alone, set **Session band** to
false in `/config` in a terminal session. Codex has no band.

Enable the plugin in a trusted folder. Review `SessionStart` and `PreToolUse` in Codex
with `/hooks`, and trust it again after every update; until you do, the core rules do not arrive. Codex asks again when an
update changes a bundled script, and its source from 0.164.0 hashes every plugin file (read, not reproduced). Remove any manual startup registration before upgrade.

Update every host that works on the same repository together: an older version can read a newer approval record as invalid,
so update instead of deleting the record. After updating, trust the plugin again in Codex, then start a new session; a resumed one keeps the old core rules.
If Codex asks to review hooks when it starts, review and trust them. After `Continue without trusting (hooks won't run)`,
or closing that question, the edit guard's hook can still block every patch until you trust it, with a message that names
neither devflow nor a branch.
In an open Claude Code, `/clear` alone keeps the old version: run `/reload-plugins` first, or restart it.

The core also carries the working rules. They apply in every conversation and have no
switch. Required approvals and checks stay in force. An approval record shows what was approved, not by whom: where you
must prove the approver, use your host's required reviews and branch protection.

To enforce approvals in CI, run the gate script on every pull request, taken from the base commit, and list the workflow file and
both scripts in `docs/risk-paths.txt`, or one pull request can switch the gate off for the next. The gate cannot judge the pull request
that adds it. The [guide](https://github.com/wotjr1649/devflow/blob/main/docs/guide.md#adopt-devflow-in-an-existing-project) has the steps.

The package commit identifies its source. License and source credits accompany the package.
