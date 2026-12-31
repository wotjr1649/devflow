# Contract: a faster start of the edit guard in PowerShell

## Goal
On Windows each edit in Codex, and in Claude Code where it runs hooks in PowerShell, waits about 0.1 seconds less for the edit guard. What the
guard allows and denies stays the same.

## Done when
1. The PowerShell launcher of the `PreToolUse` hook finds Node.js by looking through `PATH` itself instead of calling `Get-Command`. It takes the
   first folder that holds `node` with an extension of `PATHEXT`, in that order, and never a folder of that name.
   Check: tests through the registered commands, in PowerShell 7 and Windows PowerShell 5.1, that show which program starts: `node.cmd`
   before and after `node.exe`, both in one folder, a missing folder, a relative entry and no Node.js at all.
2. Two cases that block every edit today work: a quoted `PATH` entry, and a file `node` without an extension in an earlier folder.
   Check: a test of each, failing first.
3. Relative `PATH` entries still count for nothing, `NODE_OPTIONS` is still cleared, and a launcher that finds no Node.js or fails still blocks
   the edit with the same message and exit 2. Check: the existing guard tests, unchanged.
4. Over at least 25 alternating runs of the old and the new launcher on one Windows computer, the median in PowerShell 7 is at least 50 ms
   lower and the median in Windows PowerShell 5.1 is not more than 20 ms higher, with the same exit code each time.
   Check: the numbers in the pull request.
5. `guard.cjs`, the Git Bash and POSIX part, the matcher, the timeout, `onFailure`, `SessionStart`, the core and the band keep their bytes. The
   development guide tells how Node.js is found. Check: the diff and `sh scripts/verify.sh`.

## Out of scope
Starting Git Bash from PowerShell, the rules of the guard, core delivery, the version, the release and host updates.

## Decisions
- The owner asked for a faster hook and chose to do it after 0.35.0 (2026-12-31).
- Technical: Codex offers no field for a hook's shell, so Git Bash could only start inside PowerShell. That measured no faster than this
  change (314 against 317 ms) and would need Git Bash at a known place and a second path without it.
- Technical: other calls of PowerShell's command search (`-TotalCount 1`, `InvokeCommand.GetCommand`) measured nearly as slow as today.
- Technical: about 0.2 seconds of each run is the start of PowerShell itself and stays.

## Risks and undo
- A wrong search could start another program or block every edit. The tests of criteria 1 to 3 cover it, and a failure blocks, never allows.
- Codex asks for trust in the changed hook again after the update. Until then the guard may block every patch or not run.
- This changes a hook that Codex runs, so the reason for leaving out the Codex real-use session of 0.35.0 does not hold for the next release.
- Undo by reverting the pull request and releasing again. Nothing is irreversible.
