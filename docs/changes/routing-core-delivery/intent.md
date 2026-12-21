# Intent: Routing check with core delivery on Codex

Issue: #561

## Problem
The routing check runs Codex with `--disable hooks`, added with the harness (#414) before the always-on core existed.
Core delivery is now part of how devflow is loaded, so a Codex measurement without hooks cannot show whether the core
on main routes requests. The check also uses whatever plugin the active Codex profile has installed, which by default is
the everyday profile's released copy.

## Outcome
A Codex routing run receives the core from the installed plugin's startup hook, and the documented procedure measures the
revision under test in the development test profile, with its hook trusted and descriptions in Codex's default state.

## Affected users and systems
`evals/routing/run.cjs` (Codex arguments and usage text), `docs/specs/eval.md` (Routing check),
`tests/routing-eval.test.js`.

## Constraints
- Never bypass hook trust; never use or change the everyday profile for the check.
- The Claude Code arguments, requests, fixture, classification and cost rules stay as they are.

## Decisions
Owner, single-select UI, 2026-12-22: measure Codex on a main pre-release installed in the development test profile
(`devflow@devflow-local` under `.work/plugin-test/codex-home`, per docs/development.md), with the owner trusting the hook;
not by bypassing trust and not Claude Code only. The run itself is a paid run approved separately.

## Open questions
None.

## Acceptance criteria
1. Codex runs of `run.cjs` no longer pass `--disable hooks`; a test fails if they do.
2. `docs/specs/eval.md` says the Codex arm runs with hooks on the plugin installed in the active `CODEX_HOME`, which must be
   the development test profile at the revision under test with its startup hook trusted, that descriptions stay in
   Codex's default state, and that one session per host first confirms the delivered core header matches that revision.
3. `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs` pass.

## Scope, exclusions, dependencies and permissions
Out of scope: running the check, installing, trusting hooks, other harnesses. Pushing and opening the pull request
follow approval.

## Risks
A Codex hook that is not trusted is skipped silently, so the run would measure no core; the pre-run header check catches
it. Other hooks installed in the test profile would also run; the profile holds only devflow.
