# Intent: Codex routing arms in trusted folders

Issue: #561

## Problem
The routing check builds its arms in a new temporary folder per run. Codex 0.179.0 ran no startup delivery there: in the
development test profile with the definition trusted, two `codex exec` sessions in such a folder carried no core body,
while one in a fixed folder the owner had trusted carried the exact body (hash8 `cd43a75a`) once, before the first
input. Exec sessions in trusted folders on 2026-12-20 also carried it. So the Codex arm as merged in #562 measures no
core.

## Outcome
A Codex routing run builds its arms afresh in fixed folders that the owner trusted once in the test profile, so the run
receives the core; Claude Code arms stay in a temporary folder.

## Affected users and systems
`evals/routing/run.cjs` (a Codex option, arm location and cleanup), `tests/routing-eval.test.js`,
`docs/specs/eval.md` (Routing check), `docs/development.md` (the routing commands).

## Constraints
- Never bypass trust and never grant folder trust from the runner; the owner trusts the folders.
- The runner removes only the arm folders it created in that run; it never removes a folder it found.
- Claude Code arguments, requests, fixture, classification and cost rules stay as they are.

## Decisions
Owner, single-select UI, 2026-12-22: fixed folders trusted once by the owner (not a per-call trust override, not Claude
Code only). The owner trusted `.work/plugin-test/routing-arms/A` and `B` in the test profile.

## Open questions
None.

## Acceptance criteria
1. `--host codex` requires a nonempty `--arms <dir>`, resolved once to an absolute path that every later step uses. If
   `<dir>/A` or `<dir>/B` exists, the runner refuses before it creates, removes or runs anything; otherwise it builds
   both, runs, removes both afterwards (also after a failure) and keeps `<dir>`. Tests cover a missing option, a
   relative path, an existing A or B left untouched, and cleanup.
2. `docs/specs/eval.md` says the Codex arms live in fixed folders the owner trusted once in that profile, because
   Codex delivered no core in an untrusted folder; `docs/development.md` passes `--arms` with the test-root folder.
3. `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs` pass.

## Scope, exclusions, dependencies and permissions
Out of scope: running the check, trust changes, other harnesses. Pushing and opening the pull request follow approval.

## Risks
A folder trusted by path stays trusted after a rebuild; the pre-run delivery check still holds a run that receives no
core.
