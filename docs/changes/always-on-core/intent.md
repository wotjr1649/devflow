# Intent: Deliver one always-on devflow core at session start

## Problem
Users expect an enabled devflow plugin to load its working rules at the start of every session. Today only the lean advice arrives through `SessionStart`; the entry routing and the restraint rules load only when a skill is selected. Selection is unreliable on both hosts: Codex CLI 0.176 and later list skills by name and path without descriptions, and real-model trials on 0.22.2 showed missed or partial entry. The current contract tells users to invoke the skill explicitly, which the owner rejects. Three separate always-relevant texts (entry, lean, restraint) repeat each other and keep a conversation switch with its own state rules. Startup delivery also differs by platform and install: it is silent on macOS and Linux, on Windows without Node at `C:\Program Files\nodejs`, and for installs that ship no Node at all.

## Outcome
- One file, `skills/devflow/SKILL.md`, is the single source of the always-on core: entry routing and gates, the lean coding rules and a four-line restraint core (over-design, over-judgment, over-verification, over-implementation).
- A plugin `SessionStart` hook prints a committed, generated `hooks/core.json` that carries that body on startup, clear and compact, on Claude Code and Codex, on Windows, macOS and Linux, using only the host shell and, where needed, PowerShell 7 to print a static file; no Node or other separately installed runtime. Explicit `/devflow:devflow` or `$devflow:devflow` shows the same body, so it remains the fallback when a host skips the hook.
- `devflow-lean` and `devflow-restraint` are retired; their rules live once in the core or, for stage-only detail, in the Plan, Design and Test skills.
- The `devflow lean on/off` switch and its conversation-mode rules are removed.
- The plugin behaves the same on Windows, macOS and Linux: the same core bytes, the same guards and the same outcome for each input. Platform-specific code exists only where an OS needs it to reach that same behavior safely.

## Affected users and systems
Plugin users on Claude Code and Codex; `skills/`, `hooks/`, `scripts/`, `tests/`, `evals/serial-trigger.cjs`, `docs/specs/` (workflow, skills, packaging, eval as affected), `docs/design/`, `docs/development.md` and both READMEs.

## Constraints
- No gate, approval, branch hold, secret rule or required check is removed or weakened. Every rule atom of the current entry, `devflow-lean` and `devflow-restraint`, and the lean line of `references/common.md`, maps to a core line, a stage skill line or a deletion that only the retired switch needed.
- The hook starts no runtime other than the shell the host chose, `/bin/cat` and PowerShell 7 at its fixed install path: no Node, and no executable resolved through `PATH` or the working directory. It reads no event input, prints only the shipped `hooks/core.json` after checking the host-supplied plugin root and that no component from the root to the file is a link, and writes no file or log. The host-supplied `CLAUDE_PLUGIN_ROOT` is the trust basis for the plugin location.
- Subagents start through `SubagentStart`, so they get no startup context; delegation passes the core's work rules verbatim to implementers where it passed lean before. If a host does fire `SessionStart` for a child, the child receives the core, which grants nothing.
- No shipped skill or reference text gives OS-specific instructions. The helper keeps its platform normalization, which already yields one behavior per input.
- The skill name stays `devflow`. No alias skill.
- Deterministic checks only before merge; no paid or subscription model runs unless the owner approves them separately.

## Decisions
- Unify the three texts into the `devflow` entry rather than a new skill, because skills never load by themselves and an alias would duplicate the source or add a hop. Owner decision.
- Name stays `devflow`; "core" appears only in wording. Owner decision.
- Core cap 480 tokens (o200k_base, whole file with frontmatter, LF). The first Build attempt kept the frontmatter byte for byte and found no wording under about 460 tokens that carries every atom; drafts at 472 already blurred handoff, missing-helper and gate meanings. Adopt the smallest version found that carries every atom, judged by deterministic checks only: rule-atom map, full tests, budget script, routing fixture and independent review. The earlier 400 and 350 targets are dropped. Owner decision.
- Retire the lean on/off switch. Owner decision.
- Restraint: four core lines always on; Plan sizing, Design option comparison and Test check selection stay in their stage skills. Owner decision.
- Deliver a prebuilt `hooks/core.json` printed by the hook instead of running a Node handler, so delivery needs no Node or other separate runtime and yields identical bytes on every OS. This replaces the earlier Node launcher choice. Owner decision.
- The plugin must behave consistently regardless of OS. Owner decision.
- One hook `command` serves both shell families: a POSIX sh part (Linux, macOS and Git Bash on Windows) and a PowerShell part that launches PowerShell 7 at `C:\Program Files\PowerShell\7\pwsh.exe`; `commandWindows` carries the same PowerShell part for Codex. Supported shells: sh, Git Bash and PowerShell 7. Windows PowerShell 5.1 runs no devflow logic, so a Windows host with neither Git Bash nor PowerShell 7 gets no startup delivery and keeps explicit invocation; the READMEs list this. Owner decision.
- Drop the Node handler's self-location comparison and the fixed-drive check: the hook launches nothing from the plugin root and only prints text, and a party that can change the host's environment already controls the host. The link checks stay. Proposed.
- Codex re-trust after the update is documented in both READMEs, not automated. Proposed.

## Open questions
None.

## Acceptance criteria
- AC1: `skills/devflow/SKILL.md` is at most 480 tokens and is the smallest version the Build found that carries every atom; `atoms.md` records each attempt with its token count. The budget script reports it.
- AC2: A rule-atom map in the change folder links every atom of the retired and merged sources to its new location or a switch-only deletion; the reviewer confirms none is lost.
- AC3: `skills/devflow-lean/`, `skills/devflow-restraint/`, `hooks/lean.cjs` and `hooks/lean.json` are gone; no shipped file links them; the package builds without them.
- AC4: `hooks/core.json` equals the generator's output for the current `skills/devflow/SKILL.md`, and its `additionalContext` is a one-line header naming the body hash followed by the body.
- AC5: The hook prints `hooks/core.json` byte for byte for a valid plugin root through `/bin/sh` (Linux, macOS), Git Bash and PowerShell 7 (Windows, both the shared `command` and `commandWindows`), and prints nothing, exit 0, for a missing, relative or network-form root, a linked component (symlink or junction), a directory or linked `core.json`, or a Windows host without PowerShell 7 on the PowerShell path. Its matcher excludes resume and fork.
- AC6: The hook starts no runtime other than the host shell, `/bin/cat` and PowerShell 7 at its fixed path, runs no devflow logic in Windows PowerShell 5.1, and resolves no executable through `PATH` or the working directory.
- AC7: Specs, design notes, delegation reference, retired-terms list and READMEs describe the core delivery, name no lean switch, keep explicit invocation as fallback only and give no OS-specific instruction in shipped skill text.
- AC8: `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs` pass; route totals stay within 1,300.

## Scope, exclusions, dependencies and permissions
In scope: the files above on branch `change/always-on-core`. Out of scope: a `PreToolUse` edit guard, the parked `change/skill-entry` work and its README explicit-invocation advice, `change/routing-evidence`, independent skills, manifests other than package lists, and host configuration. The hook executes on the user's machine, so an independent read-only design audit with a READY verdict naming the design digest precedes the joint intent and design approval. Implementation is delegated to the Claude Sonnet implementer pane and review to the Codex reviewer pane after approval. Issue creation, push, PR, release, installation and real-model trials each need separate owner authority.
