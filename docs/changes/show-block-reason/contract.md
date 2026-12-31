# Contract: show why an edit was blocked, not the hook command

## Goal
When the edit guard blocks an edit in Claude Code, the first thing the user and the agent read is the reason, such as the default branch. Today the
whole hook command comes first: 1,127 characters that twice say to check Node.js, and the terminal folds the reason away.

## Done when
1. When `hooks/guard.cjs` denies an edit it still exits 2 with the reason on stderr, and also prints one JSON object on stdout: `permissionDecision`
   `deny` with the same reason. Claude Code documents that it then shows that reason instead of stderr.
   Check: tests through the registered commands in every shell, on `main` and for an unreadable input, that compare both texts.
2. A block never depends on the JSON. The exit code and stderr come first, and a closed or failing stdout changes neither.
   Check: a test with a closed stdout that expects exit 2 and the reason on stderr.
3. An allowed edit still prints nothing and exits 0. A guard that cannot start still blocks with today's message, which is the right cause there.
   Check: the existing tests.
4. Codex keeps showing the reason alone. Check: its source at `rust-v0.180.0` reads only stderr on exit 2; the pull request cites the line.
5. `hooks/hooks.json`, the core, the skills, the band, what the guard allows and denies, and every token limit stay. The edit guard section of
   `docs/specs/workflow.md` says in a few words that the reason goes to both, and the host facts name the documented behavior with its date.
   Check: the diff, `sh scripts/verify.sh` and the token budget in CI.

## Out of scope
Shortening the hook command, the message of a guard that cannot start, other hooks, the version, the release and host updates.

## Decisions
- The owner chose to fix the hidden reason after the merge rules (2026-12-31).
- Technical: exit 2 stays. A JSON denial with exit 0 alone would let the edit through if its output broke on an older host.
- Technical: the hook command stays, because the launcher for three shells is the riskiest part and shows only when the guard cannot start.
- Technical: no paid model run. The text on the screen is checked in the real-use session of the next release, which that release needs anyway.

## Risks and undo
- The documentation does not show the exact screen text, so the command could still appear before the reason. Then nothing is worse than today, and
  the command has to be shortened in a change of its own.
- After the update Codex asks to trust the plugin's hooks again, as after every update. Until then it may block every patch.
- Undo by reverting the pull request, and by a release if it was already published. Nothing is irreversible.
