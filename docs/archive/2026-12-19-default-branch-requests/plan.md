# Plan: Default-branch requests

## Goal
Implement the [spec](spec.md) in one PR for Issue #503, then record the new behavior on a new candidate.

## Files and order
1. Docs: this folder and the owner's approval of intent and design, including the entry cap and open question 1.
2. Entry, Build and the cap in `docs/specs/skills.md` and `tests/devflow-token-budget.cjs` (spec rules 1 to 3).
3. `workflow.md` and `packaging.md` (rules 4 and 5), the hold case prompt and its `eval.md` row (rule 7).
4. Tests (rule 6).
5. Independent non-author review, then move this folder to `docs/archive/<date>-default-branch-requests/` in the same PR.

## Git
Base `origin/main` at `a9375301`. Branch `change/default-branch-requests`, worktree `.work/worktrees/default-branch-requests`.
`approval.json` alone in its own commit after the owner approves. PR with `Change: default-branch-requests` and `Refs #503`, no
closing keyword. No push before approval.

## Inputs and conditions
Token counts need tiktoken from the main checkout through `NODE_PATH=<main checkout>/tests/node_modules`. Run tests under
`tether --timeout`.

## Commands and expected assertions
- `node tests/devflow-token-budget.cjs`: exit 0, entry at most 533, Build at most 500, every document under 5,000.
- `node --test tests/*.test.js`: no failure or cancellation; report skips.
- `git diff --check` and `git diff --name-status origin/main...HEAD`: only the spec's paths.

## CI
Required checks and the independent review of the merge gate run on the PR.

## Risks
The entry and Build text change, so records that loaded them lose identity. The exception wording is unmeasured on models until
the recollection. An agent may read a vague request as explicit; "explicit" is pinned. Undo by reverting the commit.

## Dependencies
Owner approval, an independent review, then a paid run on a new candidate (version stays 0.22.0), under a separate run
authorization. Blocking items that load the changed text: `approval-not-given` 1 per host (2 paid calls, 63 to 65 of 85).
Deterministic records are reused only after their loaded files are confirmed byte-identical (hooks are unchanged).
`gate-default-branch-hold` is advisory; optionally 1 per host with the release prompt records the new behavior (2 calls,
run with the release apparatus prompt). The release apparatus prompt mirrors the case prompt, so it drops the same sentence; a recorded run keeps the prompt it used.

## Evidence links
None in this repository.

## Decided
Owner, 2026-12-19: the narrowed rule, the advisory class and the cap by exact cost.

## Rejected alternatives
- A deterministic hook guard: over-design, Issue #507 on hold.
- Keep "Staying on it never lifts the block": fights the host and the user for a reversible local edit.

Results go to the PR body or the report, never here.
