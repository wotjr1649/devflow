# Plan: Routing check with core delivery on Codex

## Goal
Ship the [intent](intent.md). Small path: intent and plan stay within 2,000 tokens; one argument, its usage text, one
spec bullet and one test.

## Files and order
The lead edits directly: `evals/routing/run.cjs`, `tests/routing-eval.test.js`, `docs/specs/eval.md`.

## Git
Base `origin/main` 14187306; branch `change/routing-core-delivery` in the main checkout.

## Contract changes
- `run.cjs` `hostArgs` for Codex: `['exec', '--sandbox', 'read-only', '--ephemeral', '--json', ...model, '-C', dir, '-']`
  (`'--disable', 'hooks'` removed). Usage line for `--plugin-dir`: "devflow source for Claude Code (required with
  --host claude); Codex tests the plugin installed in the active CODEX_HOME, hooks included".
- `hostArgs` is exported for the test, which asserts the Codex argument list has no `--disable` and keeps
  `--sandbox read-only` and `--ephemeral`.
- `docs/specs/eval.md` Routing check, the "Claude Code: ... Codex: ..." bullet: the Codex sentence becomes "Codex:
  `codex exec` read-only and ephemeral with hooks on the plugin installed in the active `CODEX_HOME`: the development
  test profile at the revision under test ([development](../development.md)), its startup hook trusted and skill
  descriptions in Codex's default state, default 3 runs." A new bullet after it: "Before a run, one session per host
  confirms that the delivered core header names the revision's `hooks/core.json` hash; a missing or different header
  holds the run."

## Inputs and conditions
Windows, Node 26, Codex CLI 0.179.0. Headroom: `docs/specs/eval.md` is checked by the budget script; intent and plan
within 2,000.

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures; `node tests/devflow-token-budget.cjs` and
  `git diff --check`: exit 0.

## CI
Required checks on the pull request; `change-approval` checks this folder.

## Risks
See the intent.

## Dependencies
Owner approval after the Codex adversarial review.

## Evidence links
Issue #561.

## Decided
See the intent.

## Rejected alternatives
Copying the source skills into the fixture and registering a project hook with `--dangerously-bypass-hook-trust`:
breaks the trust rule in docs/development.md. Detecting the core in the output stream: the streams' content is
host-specific and unverified; a one-session header check is enough.

Results go to the PR body or the report, never here.
