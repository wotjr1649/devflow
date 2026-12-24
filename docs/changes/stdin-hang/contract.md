# Contract: Bash commands no longer wait two minutes for input nobody sends

## Goal
In Claude Code, a Bash command that reads standard input by mistake ends at once instead of hanging until the
120 second limit. Claude Code leaves standard input open when a command holds a heredoc, so `cat > a.py; cat > b.mjs <<'EOF'`
waits. In the 0.24.0 comparison this hit 12 of 39 Sonnet 5.6 sessions with devflow and 8 of 39 without a plugin.

## Done when
1. In a Claude Code session on Windows with the plugin, that command ends within 5 seconds after startup, `/clear` and
   resume. The same command with the 0.24.0 plugin still hangs, so the check can fail.
2. The `SessionStart` hook appends the one line `exec </dev/null` to the file that `CLAUDE_ENV_FILE` names. Without that
   variable, or when the file cannot be written, it writes nothing and still prints the core byte for byte.
3. Codex gets the same core as before, and its PowerShell command text does not change.
4. The core, the skills and the helper are unchanged. No token is added.
5. `docs/specs/workflow.md`, the host facts and the data handling page say what the hook writes, and where.
6. The change ships as 0.24.1 with the evidence that `docs/specs/packaging.md` asks of a patch release.

## Out of scope
- A hook that runs on every command, and any rewrite of a command.
- Codex, which needs no fix: it gives a command an empty standard input (seen in 0.180.0 on Windows).
- The PowerShell tool, and Windows without Git Bash.
- The cost of very small tasks, which is planned for 0.25.0, and any claim that devflow is faster.

## Decisions
- The owner chose a separate 0.24.1 over waiting for 0.25.0 (2026-12-25): the fix is small and needs no paid evaluation.
- Proposed: use the existing hook and the session environment file. A hook before every command would add a process start
  to each call and would have to touch the permission decision.

## Risks and undo
- When another plugin passes environment variables through the same mechanism, Claude Code hands them to PowerShell commands
  only if every line is an assignment. This line is not one, so PowerShell commands would lose those variables. Bash
  commands keep them. The release notes say so.
- The definition of the hook changes, so Codex users have to trust it again after the update.
- A command that is meant to read standard input from the session gets an empty one. Claude Code sends no input there.
- If Claude Code fixes the cause, the line does nothing and can go.
- Undo: revert the pull request and release a patch. The file belongs to one session, so nothing stays behind.
