# Plan: Recommend a devflow routing line for project instructions

Status: approved 2026-12-10 by owner (chat); sha256 d2b7fffa47bec30111bff5767871a05d5969c9fc1760f1ba1f839f0d5f60ff36

## Goal

Implement the [spec](spec.md): the optional routing line in the project format, the routing check and its harness.

## Files and order

1. `evals/routing/fixture/` (synthetic tree, `agents-a.md`, `agents-b.md`, `claude.md`), `evals/routing/requests.json`;
   `.gitattributes` keeps `evals/routing/**` LF if the existing rules do not.
2. `evals/routing/run.cjs` with `loaded(host, text)` exported; no dependencies beyond Node built-ins.
3. `tests/routing-eval.test.js` (AC-1, AC-5).
4. `docs/specs/repository.md`, `docs/specs/workflow.md`, `docs/specs/eval.md`, `docs/development.md`, `README.md`,
   `AGENTS.md`.
5. At the end, move `docs/changes/i414-agents-routing/` to `docs/changes/archive/` in the last commit before merge.

## Git

Base `main` at 32688a9; branch `docs/414-agents-routing`; no worktree.

## Inputs and conditions

Node as in CI. The routing check is a paid run and runs only with the owner's approval (rule 4).

## Commands and expected assertions

- `node --test --test-timeout=120000 tests/*.test.js` → exit 0, including `tests/routing-eval.test.js`.
- `node tests/devflow-token-budget.cjs` → exit 0; skill lines equal those on main; AGENTS.md under its cap.
- `node evals/routing/run.cjs --help` → exit 0, lists the arguments; makes no model call.
- `git diff --stat main -- evals/trigger evals/behavior skills` → empty.
- `node "<devflow skill dir>/scripts/devflow-check.cjs" approval docs/changes/i414-agents-routing/*.md` → all approved
  before Build.
- Optional, owner-approved: `node evals/routing/run.cjs --host claude --plugin-dir <clean worktree> --out <dir>` and
  `--host codex`, expecting arm B to load devflow on every `p-` request and neither arm on `n-` requests.

## CI

The existing required test job runs the new test; no model call in CI.

## Risks

- The fixture's instruction files could load into sessions working in this repository: stored under non-instruction
  names (spec rule 5); the test checks no AGENTS.md or CLAUDE.md exists under `evals/routing/`.
- The line could raise false positives in other projects: it is optional and the routing check includes quiet requests.
- Undo: revert the PR; no data or host state changes.

## Dependencies

None.

## Evidence links

`.work/i414-routing-harness/` (the experiment's original scripts and fixture, ignored).

## Decided

- Owner, 2026-12-10: the line, its wording, the harness under `evals/routing/`, the line in this repository's AGENTS.md.

## Rejected alternatives

- Description rewording: measured no gain (f930f59).
- A session-start hook: contradicts the no-hook design of 0.16.0.
- `when_to_use`: Claude Code only; Codex 0.175.0 ignores it.
- Separate PowerShell and Bash scripts: one Node script runs on both platforms.

Results go to the PR body or the report, never here.
