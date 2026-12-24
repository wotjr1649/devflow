# Host facts

Claude Code and Codex behavior that the implementation needs, recorded as confirmed in the official documentation and in
real installations. The first versions checked were Claude Code 2.1.286 and codex-cli 0.159.1. Later observations carry
a date, and entries where the version matters carry the version too (for example, 2026-10-01 is codex-cli 0.159.3 and
2026-10-03 is 0.160.0). An entry marked "(observation date)" is a result actually run in a throwaway repository or
installation. Behavior can change when versions rise, so if this document differs from actual behavior, check the
original in [sources](sources.md) again and fix this document.

Contents: [gh and GitHub credentials (2026-10-02)](#gh-and-github-credentials-2026-10-02) ·
[Claude Code](#claude-code) · [Codex](#codex)

## gh and GitHub credentials (2026-10-02)

- `GH_TOKEN`, then `GITHUB_TOKEN`, take precedence over stored credentials. The Windows default of `GH_CONFIG_DIR` is
  `%AppData%\GitHub CLI` ([gh environment](https://cli.github.com/manual/gh_help_environment)).
- The keyring is not split per `GH_CONFIG_DIR` ([cli/cli#14370](https://github.com/cli/cli/issues/14370)). So even with
  separate config folders, processes of the same OS user can retrieve the same token.
- On a machine where `gh auth setup-git` was run, git authenticates to github.com through `gh auth git-credential`, so
  push also uses the gh token.
- `gh api --include` separates the status line, headers and blank line with CRLF. With an OAuth or classic token, even a
  GraphQL response carries `X-Oauth-Scopes` (the scope list) and `X-Oauth-Client-Id`.

## Claude Code

**Instruction loading**
- If no `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` exists in the working folder or above it, `AGENTS.md` is
  read (default setting `claude-md-or-agents-md`). `~/.claude/CLAUDE.md`, managed CLAUDE.md and `.claude/rules/` do not
  enter this decision and are loaded alongside.
- Direct reading is supported from 2.1.277. The first session right after upgrading from 2.1.276 or earlier may not
  read it.
- It reads `AGENTS.md` and `.claude/AGENTS.md`. It does not read `AGENTS.override.md`, `AGENTS.local.md` or anything
  under `.agents/` (unlike Codex).
- The InstructionsLoaded hook does not fire for an `AGENTS.md` read directly through the setting. It fires for an
  `AGENTS.md` imported by `CLAUDE.md`.
- If an `@` import inside an `AGENTS.md` read directly through the setting points outside the working folder, it loads
  without asking only when the project has already approved external imports. The same import in `CLAUDE.md` raises an
  approval dialog.
- Subagents load the same instructions. The built-in Explore and Plan, and agents with `omitClaudeMd: true`, are
  exceptions.

**Skills**
- Frontmatter: `name`, `description`, `when_to_use`, `argument-hint`, `arguments`, `disable-model-invocation`,
  `user-invocable`, `allowed-tools`, `disallowed-tools`, `model`, `effort`, `context: fork`, `agent`, `background`,
  `hooks`, `paths`, `shell`, `metadata`, `license`, `compatibility` (checked 2026-12-08). Unknown fields are ignored
  without error.
- `paths` limits automatic invocation to when files matching the glob are being handled. It does not guarantee
  invocation. It does not block direct invocation (`/name`).
- In a skill body, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PROJECT_DIR}` are substituted. Codex has
  no documented path-variable substitution and tells the model the skill file path, so skills read by both hosts use
  relative links.
- The skill listing budget is 1% of the context, and one entry (description + when_to_use) is cut at 1,536 characters.
  When it overflows, descriptions of the least-used skills are dropped first.
- After compact, skill descriptions are rebuilt and re-injected (v2.1.304+). The bodies of skills that were invoked are
  re-attached, the first 5,000 tokens of each skill up to 25,000 tokens in total, oldest dropped first
  ([context window](https://code.claude.com/docs/en/context-window), checked 2026-12-07).
- Plugin skills are not affected by `skillOverrides`. Find unused skills with `/skill-doctor`.

**Plugins**
- The manifest `.claude-plugin/plugin.json` is optional: without it, Claude Code loads the components of the standard
  layout and takes the name from the marketplace entry or folder. In a manifest, only `name` is required. Components are
  named `<plugin>:<name>` (checked 2026-12-08).
- `marketplace.json`: `name`, `owner{name,email}`, `plugins[{name, description, source}]`. `source: "./"` can point a
  plugin at the marketplace root, so the root itself is the plugin.
- A relative-path plugin in a local directory marketplace is loaded in place. Edits take effect with `/reload-plugins`
  and the version need not be raised. `--plugin-dir` replaces an installed copy of the same name for that session only.
- Cached marketplace installs fetch a new copy when the computed version changes. The plugin manifest takes precedence
  over the marketplace entry. Use a cached install to verify distribution updates and rollbacks.
  [Claude Code release versions](https://code.claude.com/docs/en/plugins/host-marketplace#release-a-new-version)
- Observation (2026-10-01): for a plugin installed at user scope in the middle of a session, running `/reload-plugins`
  in that session makes its skills and agents usable at once. Before that, calling them by name gives "Unknown skill".
- Observation (2026-10-01, temporary `CLAUDE_CONFIG_DIR`): installing with `source: "./"` creates a copy (excluding
  `.git`, including ignored private folders) under `plugins/cache/<marketplace>/<plugin>/<version>/`, and `installPath`
  also points there. In a temporary config folder, installation works without authentication.
- Observation (2026-12-09, 2.1.340, claude-haiku-5-5, `claude -p` then `claude -p --resume`, `--plugin-dir`), measured
  for devflow's former session-start card: after the first resume the session record still held one card attachment,
  and the resumed request carried it once. In two
  rounds, the request input (input, cache creation and cache reads) with the plugin was 1,115 tokens above the same
  request without it, both at startup and on the first resumed request; that gap covers the whole plugin, not the card
  alone. Interactive `/resume` was not measured.
- A hook's `additionalContext` and its plain stdout are each capped at 10,000 characters. Longer text is saved to a file, and
  the model gets the path and a preview of at most 2,000 characters without being asked to read the file, so the core must
  stay below the cap ([hooks](https://code.claude.com/docs/en/hooks), checked 2026-12-24).
- Observation (2026-12-25, 2.1.358, Windows, Git Bash): when a Bash command holds a heredoc, its standard input stays open, so a
  `cat > file` without input in the same command waits until the 120 second limit. Without a heredoc it ends at once.
- Each Bash command first runs the file that a `SessionStart` hook filled through `CLAUDE_ENV_FILE`. PowerShell commands get
  its variables only when every line in it, across all hooks, is a plain assignment
  ([hooks](https://code.claude.com/docs/en/hooks#persist-environment-variables), checked 2026-12-25).
- Path variables: `${CLAUDE_PLUGIN_ROOT}` (installed location, changes with each version), `${CLAUDE_PLUGIN_DATA}`
  (persists across updates).
- `CLAUDE.md` at the plugin root is not loaded. Validate with `claude plugin validate <dir>`.
- `claude --plugin-dir . plugin list --json` shows the load as `devflow@inline` (scope `session`) without calling the
  model (2026-10-01).

**Plugin agents**
- Supported fields: `name`, `description`, `model`, `effort`, `maxTurns`, `tools`, `disallowedTools`, `skills`, `memory`,
  `background`, `omitClaudeMd`, `isolation: worktree`, `color`
- Ignored fields: `permissionMode`, `hooks`, `mcpServers`, `initialPrompt`
- Worktree isolation can also be given per Agent call as `isolation: "worktree"`. The isolated worktree is a new branch
  under `.claude/worktrees/`, by default branched from the remote default branch (from the current HEAD if
  `worktree.baseRef: "head"` is set); it is removed if nothing changed and kept if something changed
  ([Subagents](https://code.claude.com/docs/en/sub-agents), [Worktrees](https://code.claude.com/docs/en/worktrees)).
  Observation (2026-10-03): after a subagent worktree was created, the shared `core.hooksPath` had changed from
  `.githooks` to an absolute path of the main checkout. While an isolated subagent was running, the recorded `gitBranch`
  of the parent session and of other subagents was the branch of that subagent worktree, not the real branch of the main
  work tree. Do not attribute work by the recorded branch alone. Neither is documented behavior.
- Placing an agent in a subfolder such as `agents/review/x.md` names it `<plugin>:review:x`.
- The call's `subagent_type` and the run record's `agentType` also carry the plugin name as `<plugin>:<agent>`.
  Hooks of other plugins that filter by agent type (for example ponytail's `PONYTAIL_SUBAGENT_MATCHER`) also see this
  name (2026-10-01).

**Subagents**
- Subagents spawned from the main conversation start in the background by default: the Agent tool returns
  `status: "async_launched"` and the result arrives later as a completion notification.
  `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` turns automatic backgrounding off (2026-12-04,
  [sub-agents](https://code.claude.com/docs/en/sub-agents), [env vars](https://code.claude.com/docs/en/env-vars)).
- `AskUserQuestion` is removed from all subagents.
- Resume: sending with `SendMessage` keeps the whole conversation history and the model given at the call. The built-in
  Explore and Plan cannot be resumed.
- The model is decided in this order: the call's `model` parameter (aliases only), the definition's `model`,
  `CLAUDE_CODE_SUBAGENT_MODEL`, the main model. Effort is in this order: `CLAUDE_CODE_EFFORT_LEVEL`, the call's `effort`
  (v2.1.292+, not for fork, kept after resume), the definition's `effort` (2026-11-01,
  [sub-agents](https://code.claude.com/docs/en/sub-agents)).
- `ultrathink` raises only a turn typed directly in the terminal to `xhigh` (v2.1.311+, not on Bedrock). Observation
  (2026-11-01, v2.1.316, haiku): placed in a subagent prompt, the run record's `effort` and `perTurnEffort` stayed at
  the definition's `medium` and no extra instruction was attached.
- Observation (2026-11-01, v2.1.316): six call `model` and `effort` combinations (explorer+haiku,
  explorer+haiku+`high`, explorer+sonnet, explorer+`high`, implementer+opus+`high`, reviewer+sonnet) all matched the run
  record's `message.model` and `effort`. The call's `effort` took precedence over the definition's `effort`. Each
  combination was checked once, with a small task of counting files.
- Observation (2026-11-04): `general-purpose` called with `model: opus` and with `model: sonnet` ran as
  `claude-opus-5-5` and `claude-sonnet-5-5` in the run record, once each.
- Tool limits (`tools`, `disallowedTools`) and `maxTurns` exist only in an agent definition; a call can set `model` and
  `effort` but no tool list (2026-11-04, [sub-agents](https://code.claude.com/docs/en/sub-agents)). Built-ins:
  `general-purpose` has every tool a subagent can have; Explore and Plan deny Write and Edit, the docs do not say whether
  they have Bash, and they start without the CLAUDE.md files and the git status snapshot; `claude` is a catch-all with
  every tool. Local v2.1.317.
- A subagent that has `SendMessage` is given `main` and a list of named agents (v2.1.206+).
- Nesting is up to 3 levels by default (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`), and up to 20 run concurrently.
- In an interactive session, the default is background execution, and in the background fewer tools are available.
- The run record is `~/.claude/projects/<project>/<session>/subagents/agent-<id>.jsonl`. Each line has the actual model
  (`message.model`) and `effort` and `perTurnEffort`, and the adjacent `.meta.json` has `agentType`, the requested
  `model` and `spawnDepth` (2026-10-01). The `tools` of the `prompt_snapshot` entry is the list of tools actually
  received, and the `instructions` entry is the list of loaded instruction files. If a plugin agent's `tools` names a
  tool absent from that session (a disabled `PowerShell`), it is dropped without error.

**compact**
- Re-injected: the project root CLAUDE.md, auto memory, the plan of plan mode
- An AGENTS.md of a parent folder read directly through the setting is also re-inserted. The built-in `agents-md` plugin
  finds AGENTS.md on disk each time the engine builds the context and inserts it as `project` instructions, and this
  recomputation also happens after compact and `/clear`. An AGENTS.md in a subfolder is attached when a file of that
  folder is read again.
- From v2.1.345 Claude gets only the paths of up to five of the most recently modified files, so it can read them again
  ([context window](https://code.claude.com/docs/en/context-window), checked 2026-12-22).

**effort**
- Opus 5.5, Sonnet 5.5 and Haiku 5.5 support `low` to `max`, and the default is `medium`. Haiku 4.5 does not support
  effort. If an unsupported level is chosen, the highest supported level below it is used (2026-11-01).
- The aliases `haiku`, `sonnet`, `opus` and `fable` resolve to the latest version on the Anthropic API. On Bedrock,
  Google Cloud and Foundry `opus` and `sonnet` do too, while `haiku` is Haiku 4.5, except that Bedrock with Mantle
  or a region that keeps an older version can give an earlier one (checked 2026-12-22). An alias of the same
  family as the main model runs as the main's exact model (2026-11-01, [model-config](https://code.claude.com/docs/en/model-config)).
- Changing effort in the main session invalidates the cache.

**Plugin eval** (v2.1.269+)
- Create cases with `claude plugin eval init` and run with `claude plugin eval .`.
- Each case runs 3 times with the plugin and 3 times without. The trigger is measured on the `tool_used: Skill` verdict.
- Results are saved in `evals/results/` unless `--output-dir` names another directory (2.1.345 `--help`, 2026-12-11), and
  the run consumes usage. If the account supports it, an HTML report (scores,
  prompts, verdicts) is published to claude.ai by default, and `--no-publish` keeps it local (2.1.289 `--help`,
  2026-10-05).
- Each run is isolated. Only the target plugin is loaded, with no user settings, hooks, CLAUDE.md, other plugins, memory
  or personal skills. So even without turning off a personal copy of a skill, it is measured without that copy. Child
  runs use the user's authentication, so inside a session where authentication variables are removed they stop with
  "Not logged in" (2026-10-01).
- The graders are `regex`, `tool_used`, `tool_order`, `file_exists`, `llm` and `baseline`. The `input_match` of
  `tool_used` matches against the JSON string of the tool input. Observation (2026-11-01, 2.1.316, test plugin):
  `tool: Read` graded the reference path that was read, and a Windows path was escaped like
  `"file_path":"D:\\...\\references\\target.md"`, so the pattern `[\\/]+` matched. In a 2-arm run the Skill grader was
  dropped from the score, and the Read grader was scored on both arms and failed on the arm without the plugin (use
  `arm: with-only` to keep only the metric). One run cost about 0.05 dollars with sonnet
  ([plugin evals](https://code.claude.com/docs/en/plugin-evals)).
- Grants and file graders (2026-12-10, [plugin evals](https://code.claude.com/docs/en/plugin-evals)): a run pre-approves
  only the read-only tools a case lists; `Bash`, `Write`, `Edit`, `WebFetch` and `WebSearch` need `--allow-tools`,
  which applies to every case in the run, else they are removed. A shell grant runs every command under the OS sandbox
  (writes confined to the run's workspace); with no sandbox backend, native Windows included, each such run is refused.
  A `regex` grader's `target` can be `{ source: file, path: <path> }` (a workspace file's content after the run) or
  `files` (paths created during the run, not files the scaffold made or Claude only modified); `file_exists` also
  counts only created files.
- A new pane opened in a terminal multiplexer such as herdr inherits authentication, so eval and `claude -p` run
  (2026-11-01).
- Observation (2026-12-08, 2.1.339): `claude -p --safe-mode --system-prompt <text>` still gives the model its own
  environment lines (working directory, `Is a git repository`, platform, OS version, date);
  `--exclude-dynamic-system-prompt-sections` does not remove them either. A model asked to quote them did so.
- Observation (2026-11-02, 2.1.316): `claude plugin eval .` also found plugin copies in an ignored folder
  (`.work/plugin-test/`) under the target path and ran the cases of those copies that matched `--tag`. Confirmed from the
  result JSON's `suite.plugins` and the case `dir`.
- Even when a run fails, a `tool_used` verdict with `min: 0` and `max: 0` is scored as a pass. Read the result of a case
  that must not be invoked with the errored runs excluded (2026-10-01).
- Host built-in skills (`code-review`, `verify`, `debug` and so on) exist even in an isolated run. A run in which the
  target skill was not invoked may have gone to a built-in skill, so look at the run record before changing the
  description. The run record is kept only with `--keep-temp` (`out/trace.jsonl`), and `aggregate-result.json` does not
  record which skill was invoked or the run model (2026-10-01). On Windows the kept folder cannot be locked by
  permissions, so every run prints a warning. Anything outside `out/` and `config/` may have been written by the
  evaluated target, so do not run commands such as git in that area, and delete the folder after reading `out/` (2.1.289,
  2026-10-05).
- Fixture exposure (2026-12-07, 2.1.337, Windows 11, one owner-run probe on Claude, about 0.11 dollars; fields per the
  [plugin evals](https://code.claude.com/docs/en/plugin-evals) case.yaml reference):
  - `context.*` is accepted only in `case.yaml`; a `context` key in the front matter of `prompt.md` is rejected. A
    `case.yaml` beside `prompt.md` with `schema_version: "1.1"`, `name` and `context` works, and `prompt.md` and
    `graders/*.md` stay as they are.
  - `context.scaffold_script` with `--scaffold` works: the script emitted by `node evals/eval-fixture.cjs emit <case>`
    built the pinned HEAD in the run's working folder, and the model read files and `.git/HEAD` there. On Windows the run
    needs the bin folder of Git for Windows on PATH; otherwise it fails with "Executable not found in $PATH: bash".
  - `context.add_dirs` only adds Read, Glob and Grep permission rules. The model is not told the path, so it cannot be
    used without a machine-specific absolute path. Not used.
  - A Read outside every granted root was denied (dontAsk mode). With `allowed_tools` set to Read, Glob and Grep the
    session still exposed Task, Skill, TaskStop and ToolSearch (see the next group for what removed them).
- Eval runs (2026-12-07, 2.1.337, Windows 11, run model claude-sonnet-5-5 with claude-haiku-5-5 as judge; the pilots and a
  375-trial baseline of #341):
  - The `--json` result has `claudeVersion`, `partial`, `suite.modelOverride`, `suite.judgeModel` and
    `suite.plugins[].path`. Each run is under `cases[].arms.with` or `.without` (a list) with `score`, `passed`,
    `turns`, `costUsd`, `judgeCostUsd`, `durationSeconds`, `error`, `skippedPaidGraders`, `tracePath` (a temp path
    that no longer exists once the kept folder is deleted) and `graders[]` with `name`, `passed`, `weight`,
    `explanation`, `withOnly`, `scored`, `judgeVotes` and `evidence`.
  - The first event of `out/trace.jsonl` that matters is `type: system`, `subtype: init`: `tools` (the exposed tool
    names), `cwd` (the run's working folder, under a `claude-eval-*` temp folder), `plugins` and `mcp_servers`. The
    final `result` event holds the answer in `result`.
  - `--disallow-tools Agent Task TodoWrite TaskCreate TaskGet TaskList TaskUpdate TaskStop ToolSearch` left exactly the
    `allowed_tools` (Glob, Grep, Read, Skill) in the init event. Without it Task, TaskStop and ToolSearch stayed
    exposed. The trace names the subagent tool Task.
  - In the without arm a Skill call of the plugin's skill returned the tool error "Unknown skill"; a tool outside the
    exposed set (Bash, Write) was refused by the host with an error result.
  - Cost per trial, run plus judge: mean about 0.03 dollars and a maximum of about 0.15 (0.146 in the #341 baseline) for sonnet-5-5 runs with a
    haiku judge.

**Permissions and subprocess environment**

- The permissions documentation says a Bash rule matches command text and is not a security boundary around the program
  (`bash -c` and absolute paths pass through). The OS sandbox supports only macOS, Linux and WSL2, and not native
  Windows.
- On Windows, by default the environment of Bash, PowerShell and hook subprocesses has `ANTHROPIC_API_KEY`,
  `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_OAUTH_TOKEN` and `CLAUDE_CODE_OAUTH_TOKEN` removed
  (`CLAUDE_CODE_SUBPROCESS_ENV_SCRUB`). So a `claude -p` started inside a session has no authentication. Run checks that
  call the model in the user's terminal.

**sandbox** (2026-10-02, [sandboxing](https://code.claude.com/docs/en/sandboxing))
- It works on macOS, Linux and WSL2, and on native Windows commands run without a sandbox.
- The network is allowed through the proxy's `allowedDomains` (empty at first). Subprocesses are under the same
  restriction.
- `excludedCommands` run outside the sandbox with full permissions. They match by command text, and all chained commands
  must match. With a redirect, `cd` or `$(...)`, the whole call stays inside the sandbox.
- `credentials.files` and `envVars` can block reading credential files and environment variables.
**Delivery features** (2026-12-04, 2.1.336, [permissions](https://code.claude.com/docs/en/permissions),
[permission modes](https://code.claude.com/docs/en/permission-modes))
- The built-in `/ship` and `/steward` skills push or watch a pull request for up to 7 days and are told never to
  merge. Only a line the user types starts them (2026-12-04, session skill list).
- Auto mode blocks commands that discard local work, such as `git reset --hard` and `git clean -fd`, only in auto mode.
- `permissions.deny` rules match command prefixes and are not a security boundary: `Bash(git push *)` does not
  match `git -C . push`.

**Working directory and Windows directory locks** (2026-12-04, 2.1.336, Windows 11, Git for Windows;
[tools reference](https://code.claude.com/docs/en/tools-reference))
- A Bash `cd` that exits 0 and ends inside the project directory carries over to later commands, so a linked
  worktree under the project becomes the session's working directory. A separate `cd` back to the main checkout
  moves it out again, and the session reports the move.
- Observation: each command starts in the session's working directory. While that is a worktree, `git worktree remove`
  of it fails with `Permission denied` even after a `cd` earlier in the same command; Git has then already
  deregistered the worktree and emptied the folder. Three removals failed this way.
- The same removal succeeded after a separate `cd` to the main checkout, and from another terminal while no session
  command ran, so the session process itself does not hold the folder. Probably the command's own processes keep it as
  their current directory, which Windows does not let anyone delete (inferred). A similar report:
  [claude-code#92342](https://github.com/anthropics/claude-code/issues/92342). Codex was not tested; the same Windows
  rule should apply to any process whose current directory is the folder (inferred).
- Observation: on 2026-12-04 a removal started from the main checkout failed the same way while a
  `gh pr checks --watch`, started in the worktree about 12 minutes earlier, still ran; Git had again deregistered the
  worktree and emptied the folder. The running command probably held the folder as its current directory (inferred).
- 8dot3 short names can be disabled per volume ([fsutil 8dot3name](https://learn.microsoft.com/windows-server/administration/windows-commands/fsutil-8dot3name)),
  so the short-name test in `evals/tests/eval-fixture.test.js` skips where the temp folder gets none (2026-12-05: the user temp folder on one Windows 11 machine had them).

## Codex

**AGENTS.md**
- The global one is read first (`~/.codex/AGENTS.override.md` if it exists, otherwise `AGENTS.md`).
- Then one per folder is appended, from the project root down to the working folder.
- The total size is limited by `project_doc_max_bytes`. The default is 32KiB.

**Skills**
- Locations: `.agents/skills` from the working folder up to the repository root, `$HOME/.agents/skills`,
  `/etc/codex/skills`, and built-in skills. Symbolic links are followed.
- `name` and `description` are required. From 0.176.0 the initial listing gives only names and locations by default, so
  a skill is invoked implicitly when its name matches the task; with `omit_skill_descriptions = false` under `[features]`
  and a restart, the listing includes descriptions again and a matching description also invokes it.
- The initial listing takes up to 2% of the context window for names, locations and any descriptions together, or 8,000
  characters when the window size is unknown; `skills.max_context_tokens` sets another limit. When it overflows,
  descriptions are shortened first, and if it still overflows, skills are dropped
  ([skills](https://developers.openai.com/codex/skills), checked 2026-12-22).
- `agents/openai.yaml`: `interface` (for display), `policy.allow_implicit_invocation` (default `true`), `dependencies`.
- Observed once (2026-12-08, devflow 0.12.0 install): on Codex v0.174.0 the explicit mention `$devflow:devflow-build`
  loaded a skill with `allow_implicit_invocation: false`, while `$devflow-build` found no such skill. Claude Code
  v2.1.339 resolved `/devflow-build` to `/devflow:devflow-build`. The v0.174.0 release notes list
  [openai/codex#64805](https://github.com/openai/codex/pull/64805), "Honor the skill installation named in an explicit
  mention"; the Codex skills documentation does not describe the `$<plugin>:<skill>` form.
- To turn one off, put `enabled = false` under `[[skills.config]]` in `config.toml`.
- Even with Claude-only frontmatter (`when_to_use`, `allowed-tools`, `model`, `effort`, `context`, `agent`, `hooks`,
  `paths` and so on), the skill is listed with `name` and `description` without error (2026-10-01).

**Inspection tools and shell**
- `codex debug prompt-input` shows, as JSON and without calling the model, the input the model would receive. Use it to
  check the skill listing and instruction loading.
- `codex debug models` shows the effort per model. `gpt-6-luna` supports `low` to `max` (including `xhigh`) and its
  default is `medium` (2026-10-01).
- Observation (2026-10-01, codex-cli 0.159.3, PowerShell 7.6.6): the shell in the Windows environment context was shown
  as `powershell`, and commands ran with PowerShell 7 (`pwsh.exe -Command`). Do not extend this observation to a
  guarantee about the child shell in other versions or execution paths.
- Observation (2026-10-01, codex-cli 0.159.3): because of the command network restriction of the default sandbox
  (`workspace-write`), a command that calls `gh` failed.
- Observation (2026-11-05, codex-cli 0.166.0, `[windows] sandbox = "elevated"`, #167): sandboxed commands run as a
  separate local user in a `CodexSandboxUsers` group. `lstat` of `~/.config`, whose inherited ACL grants that group
  nothing, failed with `EPERM` (`~/.gitconfig` granted it read), and `gh api` failed for lack of network, so
  `delegation-check` (then part of the former state tool) printed `UNVERIFIED` inside the sandbox and a token and `UNCHANGED` outside it.
  Other hosts' ACLs may differ.
- Running `codex exec` in an untrusted folder can add a `trust_level = "trusted"` entry for that folder to the global
  `config.toml` (2026-10-01). The 0.160.0 source records it only when trust is undecided and the run can write to the
  working folder
  ([thread_processor.rs](https://github.com/openai/codex/blob/rust-v0.160.0/codex-rs/app-server/src/request_processors/thread_processor.rs)).
  A `--sandbox read-only` run does not record it (0.160.0, checked with the hash of config.toml before and after the
  run). The working folder path is shown to the model as it is, as `<cwd>` in the environment context (0.160.0,
  `debug prompt-input`).
- In Git Bash, `codex exec` may wait without starting if stdin is open. Close it with `< /dev/null`.
- Observation (2026-10-01, codex-cli 0.159.3, PowerShell 7.6.6): when the output of an external command was received
  into a variable or a pipe, it was read in the console encoding (`ks_c_5601-1987`) and UTF-8 Korean was garbled, while
  direct output was intact. If it must be received, first set `[Console]::OutputEncoding = [Text.UTF8Encoding]::new()`.
  Do not generalize this observation to every PowerShell environment.
- Observation (2026-10-14, Codex 0.162.1 normal TUI): the `Get-Content` output of a Korean link anchor was corrupted and
  matched the result of encoding the original as CP949 and decoding it as UTF-8. The actual child shell version and the
  process that chose the encoding were not captured. Comparing a JSON string with non-ASCII escaped in an explicit
  PowerShell 7.6.6 matched the original. In a diagnostic that also specified the same `pwsh.exe` and `login=false` in the
  normal TUI, child shell major 7 and a full match with the original were confirmed. Follow the procedure in
  [Windows shell and read output](../development.md#windows-shell-and-read-output). Keep environment correction and skill
  efficiency improvement separate.

**Plugins**
- Put `skills` and `interface` in `.codex-plugin/plugin.json`.
- The marketplace is `.agents/plugins/marketplace.json`. A plugin in the same repository is pointed at with
  `source: {"source": "local", "path": "./..."}`, and `installation` and `authentication` under `policy` are required.
- Installing copies to `~/.codex/plugins/cache/<marketplace>/<plugin>/<version>/`. The whole work tree goes in,
  including `.git` and ignored private folders (2026-10-01, temporary `CODEX_HOME`; marketplace registration and
  installation work without authentication). If `CODEX_HOME` is inside the original folder, the copy copies itself again
  and never finishes.
- A marketplace in the working folder is not picked up automatically. To appear in `codex plugin marketplace list`, it
  must be registered with `codex plugin marketplace add <root>` (2026-10-01).
- What a plugin can contain is skills, MCP servers, browser extensions and hooks. The documentation has no agents item.
- A plugin's hooks run only after the user trusts them in `/hooks`, and a plugin update that changes a bundled script needs
  a new review even when the definition stays the same ([hooks](https://developers.openai.com/codex/hooks), checked
  2026-12-22). From 0.164.0 the source binds that trust to a hash over the plugin's files (`plugin_fingerprint.rs`, read at
  `rust-v0.179.0`). Not reproduced on an installed plugin.
- Codex limits each hook-output message the model sees to about 2,500 tokens unless the handler sets
  `additionalContextLimit`. It saves longer text to a file and gives the model a head-and-tail preview with the path, so the
  core must stay below the limit ([hooks](https://learn.chatgpt.com/docs/hooks), checked 2026-12-24).
- `request_user_input` works only in Plan mode by default. The feature `default_mode_request_user_input`, off and under
  development, adds Default mode (`config_types.rs`, `tool_config.rs` and `features/src/lib.rs` at `rust-v0.180.0`; the
  documentation pages read on 2026-12-24 do not say it). Without a question tool an agent asks in its reply.
  `request_user_input_async` is a separate tool, offered when the model catalog lists it,
  `experimental_request_user_input_enabled` is on and the session is not restricted (`spec_plan.rs`).
- In the CLI, install with `/plugins` and start a new session for it to take effect. From the shell,
  `codex plugin add <plugin>@<marketplace>` also installs (0.159.3). Observation (2026-10-03, 0.160.0, five times):
  reinstalling the same plugin made the cache equal to the deployment worktree. If a worktree is registered as the
  marketplace, the cache's `.git` is a file pointing to that worktree's gitdir. For the current development install
  command, follow [Running and testing a local development build](../development.md#installing-and-running-codex).
- The portable manifest is now a root `plugin.json` with `extensions.com.openai`; `.codex-plugin/plugin.json` is a
  compatibility fallback (2026-12-04,
  [build plugins](https://developers.openai.com/plugins/build/plugins)).
- On Windows, Codex Desktop helper processes can keep a finished task's managed worktree as their current directory,
  so it cannot be deleted ([openai/codex#61602](https://github.com/openai/codex/issues/61602)); no CLI report was found
  (2026-12-04).
- Observation (2026-12-09, codex-cli 0.174.0, `codex exec` on gpt-6-luna, then `codex exec resume`, which ran the
  default gpt-6.2-sol), measured for devflow's former session-start card: on resume the card was added again and the
  history kept the first one, so the resumed turn carried it twice. Per-turn input (`last_token_usage` in the session record) with devflow enabled
  was 810 tokens above the disabled plugin at startup and 1,151 on the first resumed turn; the 341-token gap is close
  to the card (about 330 tokens). Only one resume per thread was measured, and the model changed between start and
  resume. The `turn.completed` usage that `exec --json` prints is the thread total. Resume in the TUI was not measured.

**Subagents**
- They are spawned when asked for directly, or when AGENTS.md or a skill instruction asks.
- The built-in agents are `default`, `worker` and `explorer`.
- Custom agents are placed in `~/.codex/agents/*.toml` or `.codex/agents/*.toml`. The required entries are `name`,
  `description` and `developer_instructions`, and `model` and `model_reasoning_effort` can also be used. `sandbox_mode` and
  `approval_policy` there do not override the parent
  ([subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents), checked 2026-12-22).
- A subagent inherits the parent's sandbox.
- A value given at spawn takes precedence over `agents.default_subagent_model` and
  `agents.default_subagent_reasoning_effort`. However, the 0.160.0 `spawn_agent` tool description says a subagent
  inherits the current model by default and "do not set `model` unless the user explicitly requests a different model"
  (2026-10-04, strings in the installed binary). Observation (2026-11-01, 0.166.0): four explicitly requested
  combinations (gpt-6-luna `high`, gpt-6.1-terra `medium` and `high`, gpt-6.1-sol `high`), and an execution check that
  had the subagent read only the spec's role table without a model name (gpt-6.1-terra `high`), matched the subagent
  rollout's `turn_context.model` and `effort`. Each combination was checked once. The concurrent thread cap is
  `agents.max_concurrent_threads_per_session`.
- `fork_turns` of `spawn_agent` defaults to `"all"` and passes on the parent conversation, and `"none"` starts without the
  parent history (tool definition in a Codex session). Observation (2026-11-01, `collaboration.spawn_agent` of that
  session, once per condition; the installed CLI is 0.166.0 but its correspondence with the tool environment is
  unconfirmed): a `"all"` child answered a marker that existed only in the parent conversation, and a `"none"` child
  could not find it. The `"none"` child said it could see a summary of the earlier conversation, but that content was not
  checked.
- Observation (2026-11-01, 0.166.0, comparison on past devflow tasks): for 3 mechanical implementations from the same
  brief, gpt-6.1-terra `medium` and gpt-6.1-sol `high` both passed the original PR's regression tests and the full tests.
  In the review of 3 diffs with 4 planted defects (both at `high`), both found all 4 every time over 3 repetitions, and
  false findings were 2 for terra (the same precision finding from an ambiguous phrase in the plan summary) and 0 for
  sol. In 2 execution checks with one failure criterion each, both were right in all 3 runs (0 false passes). Terra's
  cost was 20-50% of sol's by role, total tokens 53-154% (only implementation was more than sol), and time 45-78%
  (Standard pricing; cached input is 5% of the input price for both models). Implementation was run only once.
- Observation (same day, 3 implementation briefs with one decision removed, terra `medium` and sol `high`): when the
  brief only mentioned a case without deciding the behavior, and when the fork in the road was not visible, both models
  silently chose the same side and finished with `DONE`. When the list of editable files and the acceptance criteria
  disagreed, both reported the contradiction without editing files outside the list (terra `DONE_WITH_CONCERNS`, sol
  `NEEDS_DECISION`).
- Model IDs have no alias that follows the latest version. `gpt-6.1-terra` requires Codex CLI 0.159.0+ (2026-11-01,
  [models](https://learn.chatgpt.com/docs/models), local 0.166.0).
- The documentation says a custom agent can be chosen by name, and that a custom agent takes precedence when it has the
  same name as a built-in agent.
- Observation (2026-11-04, a Codex session, installed CLI 0.166.0; correspondence with the tool environment
  unconfirmed): `collaboration.spawn_agent` took `message` and `task_name` (required) and `fork_turns`, `model` and
  `reasoning_effort` (optional), with no parameter choosing an agent type, built-in or custom; it said a spawned agent
  has the parent's tools, file system and working folder and can spawn its own subagents. Neither `.codex/agents` nor
  `~/.codex/agents` existed. This differs from the 2026-10-01 observation below, where a custom agent was chosen by
  name; type selection depends on the host version and tool environment.
- A running subagent can be steered, stopped or closed.
- Observation (2026-10-01, project `.codex/agents/*.toml`): a custom agent can be chosen by name, and the definition's
  `model` and `model_reasoning_effort` apply. `sandbox_mode = "read-only"` did not apply. It inherited the parent's
  `workspace-write` as it was and file writes succeeded. Sending follow-up work to a finished agent is received by the
  same agent, which continues.
- Run records: rollouts are in `~/.codex/sessions/YYYY/MM/DD/` and `archived_sessions/` (2026-10-02 observation).
  `session_meta.source.subagent.thread_spawn` holds the parent thread, depth and `agent_role`. The model and effort are
  in `turn_context.model` and `turn_context.effort` for each turn.
- Observation (2026-12-18, source tag `rust-v0.179.0`, default OpenAI provider, model catalog `multi_agent_version: v2`
  with feature flag `multi_agent_v2` off): the `message` of `spawn_agent` is an encrypted property
  (`core/src/tools/handlers/multi_agents_spec.rs`) and reaches the child as ciphertext (`multi_agents_v2.rs`,
  `core/src/tools/router.rs`). The SubagentStart hook input has no prompt field (`hooks/src/schema.rs`), inter-agent
  input runs no prompt hook (`core/src/hook_runtime.rs`), and the agent communication log prints the encrypted content
  (`core/src/agent_communication.rs`). Rollouts, hooks, `RUST_LOG`, OTEL, app-server events and rollout traces therefore
  hold no plaintext payload; the rollout-trace point is inferred from the source and not observed. The source types a
  code-mode call or a direct plaintext message as plaintext (`multi_agents_v2.rs`, `router.rs`); whether a release trial
  spawns that way is not established, so each trial checks the form of its spawn arguments.
- On Windows, a rollout file's modification time stays at its creation time (2026-10-03, 5 files, the last record up to
  1 hour 40 minutes later). The source sets the modification time itself when opening a new file. The modification time
  cannot show whether a record was newly written.

**Shell environment and sandbox** (2026-10-02, [config reference](https://learn.chatgpt.com/docs/config-file/config-reference))
- `shell_environment_policy`: `inherit` (all, core, none), `set`, filters. By default variables whose names contain KEY,
  SECRET or TOKEN are removed.
- `sandbox_mode` (read-only, workspace-write, danger-full-access), `sandbox_workspace_write.network_access`,
  `windows.sandbox` (unelevated, elevated, mxc).
- In `workspace-write` a writable root's `.git`, and the Git directory a `.git` file points to, stay read-only
  ([approvals and security](https://developers.openai.com/codex/agent-approvals-security), checked 2026-12-22).

**Delivery features** (2026-12-04 documentation, [rules](https://learn.chatgpt.com/docs/agent-configuration/rules),
[code review](https://learn.chatgpt.com/docs/code-review))
- No built-in command ships, watches or merges a pull request. The user types `/review`; `codex review` runs from a
  shell.
- Rules (`prefix_rule`, experimental) match exact command prefixes and load only from a trusted config layer. A
  wrapper script with redirection or substitution is evaluated as one command.
