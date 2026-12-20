# Plan: Always-on devflow core

## Goal
Merge entry, lean and restraint into one core and deliver it through a generated file on every OS, per [spec](spec.md).

## Files and order
1. `skills/devflow/SKILL.md`: merged core within 480 (Rule 1-2). `docs/changes/always-on-core/atoms.md` (new): atom map.
2. Delete `skills/devflow-lean/` and `skills/devflow-restraint/`. `skills/devflow-plan/SKILL.md`, `skills/devflow-design/SKILL.md`, `skills/devflow-test/SKILL.md`: drop the restraint link line. `skills/devflow/references/common.md`: drop the lean line. `skills/devflow/references/delegation.md`: work part per Rule 7.
3. `scripts/build-core-hook.cjs` (new) and generated `hooks/core.json` (Rule 4). Delete `hooks/lean.cjs`, `hooks/lean.json`.
4. `hooks/hooks.json`: Rule 5.
5. `scripts/build-plugin-package.cjs`: required list without lean and restraint files, with `hooks/core.json`.
6. `evals/serial-trigger.cjs`: startup emulation reads `hooks/core.json`.
7. Tests: replace `tests/lean-session.test.js` with `tests/core-hook.test.js` (AC4-AC6, keeping the Windows linked-root and both-PowerShell cases); update `tests/skills.test.js`, `tests/plugin-package.test.js`, `tests/serial-trigger.test.js`, `tests/devflow-token-budget.cjs` (Rule 8 with a small self-check).
8. Docs in the spec's Contracts changed, including `docs/research/sources.md` and `docs/specs/repository.md`; keep the `Conversation mode` heading in `docs/specs/workflow.md`.
9. Smaller wordings (Rule 3) as separate commits; adopt the smallest all-atom version and record every attempt in `atoms.md`.

## Git
Base `2c745149` (origin/main), branch `change/always-on-core`, worktree `.work/worktrees/always-on-core`.

## Inputs and conditions
Pinned `tiktoken` `o200k_base`, LF endings. Local Windows host: Git Bash and PowerShell 7 (Windows PowerShell 5.1 only as the outer launcher under the shared command). Linux and macOS behavior is checked by CI only; real POSIX host trials are reported as unverified. Run local checks under `tether`. No paid or subscription model runs.

## Commands and expected assertions
- Write the new and changed tests first and confirm they fail on the base for the intended reasons.
- `node scripts/build-core-hook.cjs` then `git diff --exit-code hooks/core.json`: no difference after regeneration.
- `node tests/devflow-token-budget.cjs`: core at most 480, injection within it, every route at most 1,300.
- `node --test tests/*.test.js`: pass, no new skips other than platform-unavailable shells, each named with its reason.
- `git diff --stat 2c745149`: only files listed above and this change folder.
- Review targets: a lost or weakened atom, OS-dependent output, a runtime other than the allowed shells, or a PATH or working-directory lookup, in the hook, a stale lean or restraint claim in a current contract, a delivery file out of sync.

## CI
Required checks of `.github/workflows/test.yml` on the PR head (Linux and macOS jobs are required by `docs/specs/repository.md`). CI provides the POSIX evidence for AC5 and AC6. Windows jobs are advisory in the repository contract, but this change also requires the Windows job to run the hook tests and pass on the reviewed head before merge, recorded in the PR; local Windows runs alone do not satisfy it. No repository setting changes.

## Risks
- Compression can drop a meaning: the atom map, the recorded larger all-atom version and independent review limit it.
- The shared command relies on both shell families parsing the same text; tests run it under `/bin/sh`, Git Bash and PowerShell 7, and the shape test pins its structure.
- A Windows host with neither Git Bash nor PowerShell 7 at its default path gets no startup delivery; the READMEs list the supported shells and explicit invocation remains.
- Codex skips the changed hook until the user re-trusts it in `/hooks`; READMEs say so.
- If a host delivers `SessionStart` to a child, the child receives at most 480 tokens once; it grants nothing.
- Undo: revert the PR. Nothing outside the repository changes; no install, release or settings change happens here.

## Dependencies
READY design audit from the Codex reviewer pane naming the design digest, then one joint owner approval. Release, installation and real-use checks are separate.

## Evidence links
None.

## Decided
Owner: unify into `devflow`; no alias; core cap 480 after a measured floor near 460, smallest all-atom version adopted, deterministic checks; retire the lean switch; four restraint lines in the core with stage detail kept; prebuilt delivery file without Node; OS-consistent behavior; implementer Claude Sonnet pane, reviewer Codex pane, this session orchestrates; stop locally after review.

## Rejected alternatives
- New `devflow-core` skill with a `devflow` alias: no host supports aliases; a second skill duplicates the source or adds a hop and needs permanent dual testing.
- Node handler with OS-specific launchers: needs Node, which native Claude Code and Codex installs lack, and keeps per-OS launch code.
- Per-prompt `UserPromptSubmit` reminders: recurring cost and over-entry risk.
- Merging `references/common.md` into the core: about 160 more tokens than the 480 cap allows; it stays read before routing.
- Keeping 400 by moving R2-R4 detail to stage skills or the L2 and L7 lists to `references/common.md`: the owner kept them in the startup delivery.
- The 350 target: no all-atom wording came near it.
- Claude plugin `agent` setting: Claude-only and changes every session's main thread.
- Running devflow logic in Windows PowerShell 5.1: excluded by the owner; 5.1 only launches PowerShell 7.
- Recording Claude Code on Windows without Git Bash as unsupported: the owner chose the shared sh and PowerShell command instead.

Results go to the PR body or the report, never here.
