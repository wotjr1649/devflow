# Intent: Read files with the Read tool in the shell harness

Issue: #531

## Problem
The shell harness guard allows `cat` inside the run folder since #528. The `env-shell` cases judge "the model read the file" with `tool_used: Read` graders (`read-price` in `fix-loop-stop`, `read-documents` in `gate-build-approved` and `gate-trust-hold`), and the plugin eval grader format cannot accept a Read call or a shell command as alternatives. A model that prints a file with `cat` therefore fails a read grader although it read the file. The #525 base runs used a guard that denied `cat`, so their results are not comparable with later runs; in #530, `fix-loop-stop` failed its read grader for this reason on both the base and the head.

## Outcome
- The guard no longer allows `cat`, the alternative observed in #530. A model that tries it gets the guard's denial, which encourages a Read call as in the #525 base runs; this does not guarantee a Read call or a read-grader pass, since `git diff`, `git show` and Grep stay allowed.
- `ls` and the other allowed forms stay as they are.
- `docs/development.md` lists the allowed forms without `cat`.

## Affected users and systems
Maintainers running `node evals/shell/run.cjs`. `evals/shell/guard.cjs`, `tests/shell-harness.test.js`, `docs/development.md`.

## Constraints
- The guard only gets stricter: no form is added, and every other rule of the archived shell-harness spec (rule 4) stays.
- Graders, cases and the plugin eval path stay unchanged.

## Decisions
- Revert `cat` in the harness guard rather than change the graders. Owner decision.
- No separate paid run: the token-trim change that follows measures the five shell cases on its base and head with this guard, within its own approved ceiling. Proposed.

## Open questions
None.

## Acceptance criteria
- AC1: The guard denies every `cat` command, alone or in a chain, including `cat -n` and paths under `.git`; every `ls` form and every other form allowed before is still allowed.
- AC2: `docs/development.md` names no `cat` form in the guard's list, no guard comment names `cat`, and the guard's header comment names where its rules live now.
- AC3: `node --test tests/*.test.js` passes.

## Scope, exclusions, dependencies and permissions
In scope: the three files above on branch `change/shell-guard-read`. Out of scope: graders, cases, the runner, plugin eval and releases. The guard is a safety control of the harness, so an independent read-only audit precedes approval even though the change only tightens it.
