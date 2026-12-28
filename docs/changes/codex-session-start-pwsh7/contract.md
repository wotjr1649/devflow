# Contract: Run Codex Windows SessionStart in the current PowerShell 7 process

## Goal

On Codex Windows, reuse the PowerShell 7.x process for SessionStart so startup delivers the same devflow core without
starting a second PowerShell process. Keep the Windows PowerShell 5.1 launcher behavior.

## Done when

1. For a valid local plugin root and payload, with the fixed PowerShell 7 executable present, the registered
   `SessionStart.commandWindows` runs the delivery body once in the current PowerShell 7.x process and starts no child.
   Windows PowerShell 5.1 runs the body once in one PowerShell 7 child at the same fixed executable path with the existing
   arguments. Test both shells with a launch count and body PID. Run the unmodified commands and compare stdout with
   `hooks/core.json` byte for byte. Check exit status, no signal, and empty stderr.
2. Keep the existing successful exit with no output if the fixed executable is absent, in either shell. The original
   path checks and silent cases for invalid or missing roots, network paths, linked components, junctions, and missing,
   linked or non-file payloads still pass for both Windows shell versions. Keep one registration, the event matcher,
   timeout, common `SessionStart.command`, core payload and `PreToolUse` unchanged. Existing Git Bash and POSIX delivery
   checks pass. Offline edit guard tests still show the expected `main` denial, task branch pass-through, and unchanged
   target bytes. Document the two Windows startup paths in `docs/development.md`.
3. In an isolated Codex 0.180.0 Windows profile with one candidate package, use `hooks/list` to confirm the enabled,
   trusted plugin registration and its selected candidate `commandWindows` text. Confirm that Codex actually launches the
   hook with PowerShell 7.x. Complete one fresh startup turn with one request to a fixed loopback Responses endpoint and
   no unexpected model requests. Correlate one successful SessionStart hook completion with the same turn. The parsed
   request input contains exactly one copy of `hookSpecificOutput.additionalContext` decoded from `hooks/core.json`.
   The fixed response contains no tool calls.
4. On the same Windows host, alternate 25 matched runs of the baseline and candidate with PowerShell 7.x. Record process
   launch-to-exit times, paired differences, medians, p95 and failures. Require a lower candidate median and no p95
   regression, with correct output on every run. Run the affected tests and `sh scripts/verify.sh`.

## Out of scope

Changes to the common startup command, core content, `PreToolUse` registration, edit guard, Bash selection, daily host
configuration, and publication.

## Decisions

- The owner chose to reuse PowerShell 7.x and keep the PowerShell 5.1 launcher and edit guard unchanged. Retain the
  existing fixed-path presence check for both Windows shell versions as specified in the reviewed plan.
- The owner requires verification without model inference or paid checks. Use local tests, offline timing and a
  predetermined loopback response with a credential-free isolated profile. Allow no upstream model traffic.

## Risks and undo

A quoting, path-check or shell-version regression can suppress delivery or alter its bytes. Compare both Windows paths
and exercise the silent cases. A changed hook may require renewed Codex trust. Check that only in the isolated profile.
Undo by reverting the Windows startup command and its matching test and documentation changes together.

