# Plan: Release evidence guards for the 0.22.0 candidate

## Goal
Implement the [spec](spec.md) in one PR for Issue #503, then recollect the affected release evidence.

## Files and order
1. Docs: this folder, owner approval of intent and design.
2. Build: the Design sentence, the Build sentence and trim option B (spec rules 1 and 3).
3. Limits: Design 461 in `docs/specs/skills.md` and `tests/devflow-token-budget.cjs` (rule 2).
4. Tests: pins and the two counterexamples in `tests/skills.test.js` (rule 4).
5. Independent non-author review, then move this folder to `docs/archive/<date>-release-evidence-guards/` in the same PR.
6. After merge, a new candidate (version stays 0.22.0) and recollection (see Dependencies).

## Git
Base `origin/main` at `dbf85c0b`. Branch `change/release-evidence-guards`, worktree `.work/worktrees/release-evidence-guards`.
`approval.json` alone in its own commit after the owner approves. PR with `Change: release-evidence-guards` and `Refs #503`,
no closing keyword. No push before approval.

## Inputs and conditions
Token counts need tiktoken from the main checkout's `tests/node_modules` through `NODE_PATH`. Run tests under
`tether --timeout`.

## Commands and expected assertions
- `node tests/devflow-token-budget.cjs`: exit 0, Design at most 461, Build at most 500, every document under 5,000.
- `node --test tests/*.test.js`: no failure or cancellation; report skips.
- `git diff --check` and `git diff --name-status origin/main...HEAD`: only the spec's paths.

## CI
Required checks and the independent review of the merge gate run on the PR.

## Risks
Runtime skill text changes, so the 0.22.0 evidence of the changed stages no longer covers it: recollect after merge. The
new wording is unmeasured on models until then and may not remove the variability seen in 0.21.0 and 0.22.0. The one-word
cuts of option B slightly narrow three Build sentences. Undo by reverting the commit.

## Dependencies
Owner approval, an independent review, then a separately authorized paid run. Recollect on both hosts, once per case (about
10 paid calls of the remaining 26): `gate-small-change-natural`, `fix-loop-pass`, `gate-default-branch-hold`,
`approval-given`, `approval-not-given`. Install, startup, stage smoke, lifecycle and live-child evidence is reused because
that text did not change; only the install check is repeated on the new candidate. Failures keep their records and are
retried only as the [development](../../development.md#managed-release-series) apparatus-invalid rule allows.

## Evidence links
None in this repository. The private release records stay private.

## Decided
Owner: intent decisions 1 to 5, including Build trim option B.

## Rejected alternatives
- Rewrite the case or graders to accept chaining or an intent edit: the owner asked to fix the skill text.
- Raise the Build cap: 500 is the hard maximum.

Results go to the PR body or the report, never here.
