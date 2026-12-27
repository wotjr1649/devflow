# Contract: Correct development checks and reduce edit overhead after 0.29.0

## Goal
Developers on Claude Code and Codex get the same protection and reliable verification, with less avoidable work on Windows and no repeat requests for granted actions.

## Done when
1. The local gate runs in the intended checkout even with a competing CDPATH. Pre-push refuses a failed status or index check before verification. Test two distinct trees, errors, dirty and clean trees, hidden changes and deletion-only input without pushing.
2. The approval gate finds a unique risk list in each commit under the existing NFC, uppercase, lowercase comparison. Multiple matches on either side fail. Test mixed directory and file spellings, Unicode, collisions, malformed lists, absent lists and renames. The base still decides coverage. Check the guidance against these cases.
3. Edited PR titles and bodies get the existing Issue-closing check in the lightweight workflow without rerunning the matrix. Check the event and environment wiring, positive and negative examples, and preservation of commit, approval and platform checks.
4. With Git for Windows available but no sh, bash or cat on the parent PATH, check the development entry, direct tests, stdin wait and EOF controls, and offline scaffolds. Keep shell setup local to the process. Report missing dependencies. Preserve POSIX and actual runner requirements.
5. Compare the shipped edit launcher with any smaller-cost PowerShell path in alternating pairs. Record p50, p90, Git counts and file preservation for a normal branch, main, ignored files, mixed targets and non-Git paths. Keep an optimization only for a repeatable normal-path gain with the same decisions, failure reasons and safe lookup.
   Check both tool formats, PowerShell 7 and its 5.1 launcher, Git Bash, literal paths, wrapper order, missing Node and existing guard regressions. Preserve shell isolation, timeouts, failure blocking, SessionStart and all branch rules. No cross-call cache.
6. Walk through an unchanged merge grant, a changed target, refused or unavailable approval checks, a linked worktree and an unknown branch. Ask only for missing authority, hold dependent actions and continue permitted independent reads. Retain all evidence, approval and review requirements.
7. The development comparison catches a cache with only a stale hook. Check the example against matching and mismatched copies. Distinguish free checks, optional paid evaluations and required candidate real use. Preserve failed tasks and require direct evidence of any required tool action.
8. Cover fixes with failing reproductions, affected checks, sh scripts/verify.sh, the token budget and one independent review. Compare package inputs with the source. Report size changes, all skips and unresolved platform or release evidence. Recommend the version from the actual changes.

## Out of scope
New features, token splitting, a new dependency, new CI jobs, changing the risk list or server settings, live instructions or host changes, model trials, spending and publication. No repository commit, push, PR, merge, tag or version bump.

## Decisions
- The owner chose a unique equivalent spelling for compatibility and a stop on ambiguity. Keep the existing safety rules and token caps.
- Use one local change to the affected launcher, checks, tests, skill guidance and owning documents. Reuse existing commands and keep verification fixtures disposable. No previous host or release grant carries over.

## Risks and undo
A wrong directory or lost status can hide failure. Faster startup can select a different executable or block a valid edit. Vague wording can hide a required stop. Check failure and preservation cases together. Revert only these changes as a unit. No live data or external state should change. Elapsed test time cannot be recovered.
