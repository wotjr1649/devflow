# Rules and hooks

Propose one only with evidence from the repository, name that evidence, and let the user pick each one.

## A rule for some paths
Evidence: a document, check or repeated correction shows a convention that binds only some paths. A rule for the whole repository goes in `AGENTS.md`; one that a linter or check already enforces needs no text.

1. Write the rule once, in `docs/specs/<topic>.md`, since only Claude Code reads `.claude/rules/`; the `rules` of Codex set command permissions instead.
2. Point to it from `AGENTS.md` under "Read what your task touches": `- <paths or task>: docs/specs/<topic>.md`.
3. For Claude Code add `.claude/rules/<topic>.md`, which loads when a matching file is opened. Check that each pattern matches an existing file.

```markdown
---
paths:
  - "src/api/**"
---
Read docs/specs/<topic>.md before you change these files.
```

## A hook
Evidence: the repository already has a formatter or a quick check for one file that people run by hand, or a generated file that must not be edited by hand. A hook runs code on every machine that uses the repository, so show the whole script and its registration in the plan.

1. Ask which hosts the repository is used with and register only for those: Claude Code under `hooks` in `.claude/settings.json`, Codex in `.codex/hooks.json`, or under `[hooks]` in `.codex/config.toml` if the project already uses that, since Codex runs both. If a hook already does the job, add none. Keep all other entries. Never write `settings.local.json` or user configuration.
2. Use `PostToolUse` to format or check after an edit, and `PreToolUse` to block one: exit code 2 with the reason on stderr. Match `Edit|Write` on both hosts, and in Claude Code also `NotebookEdit` where notebooks are covered.
3. Put one script in `.claude/hooks/`, in a language the repository already needs. It reads JSON from stdin: Claude Code gives the path in `tool_input.file_path` (`notebook_path` for a notebook), Codex a patch in `tool_input.command` that can add, update, delete and move (`*** Move to:`) several files. Find the script through `$CLAUDE_PROJECT_DIR` in Claude Code and `git rev-parse --show-toplevel` in Codex; without Git, leave out the Codex hook.
4. The script handles only files inside the repository, passes paths as arguments and never through a shell string, and installs, downloads and sends nothing.
5. Test the registered command itself, not only the script, in the host's shell and from a subfolder, with sample input: a matching file, another file, input without a path, and for Codex a patch of several files and a move into and out of the covered folder. A plain `pwsh -Command` can turn exit code 2 into 1, which Codex does not: if a sample that must be blocked gives 1, run it again with `; exit $LASTEXITCODE` at the end. A 2 then means that the registration works; anything else is a failure to fix. Fix and repeat until all behave.

Report that Codex skips a new or changed hook until the user trusts it in `/hooks`, and that a shell command can still change a file that an edit hook protects, so a rule that must never break also needs a check in CI.
