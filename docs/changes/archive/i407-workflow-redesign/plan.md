# Plan: Workflow redesign without work memory

Status: approved 2026-12-10 by owner (chat); sha256 2d79b0f8dc8954614b0450c6541bafb831b7ec96687c6974ed5c86cc690335f5

## Goal

Deliver [spec.md](spec.md) in four pull requests. Each leaves main consistent and passing, and each has an independent
review of its current head.

## Files and order

1. **Design** (`refactor/407-workflow-redesign`): `intent.md`, `spec.md`, `plan.md` here. From approval on,
   `intent.md` is the intent and Issue #407 a link; its body stays as history.
2. **Helper** (`refactor/407-helper`), additions only:
   - `skills/devflow/scripts/devflow-check.cjs` with `approval`, `delegation-check` and `merge-impact`, and only
     the library code they use, copied from `bin/devflow-state` and `hooks/local-state.js`.
   - `tests/devflow-check.test.js`: the delegation-check and merge-impact scenarios classed kept, changed or retired
     (the class listed in the file), run through one adapter against the old command and the helper, so kept
     scenarios show equal results; approval cases per spec; a path with spaces.
   - Token budget and package tests learn the new file.
3. **Switch** (`refactor/407-switch`), every consumer with its removal:
   - Skills: rewrite the entry, six stage skills, delegation reference, templates and the three independent skills;
     delete `devflow-resume` and `references/assigned-change.md`.
   - Specs: add workflow, safety, checks, packaging; rewrite skills, repository; delete the twelve listed.
   - Delete `bin/devflow-state`, `hooks/`, `.devflow.json`; move `bin/devflow-stage` to `scripts/`;
     `scripts/verify.sh` as the one command for `.githooks/pre-push` and CI.
   - Tests: retire tests of removed code; move `process-stdio`, `devflow-stage` and `pre-push` imports and
     fixtures; rewrite `skills`, `links`, `plugin-package`, `devflow-config`, token budget (rule 7 caps).
   - Docs that link removed files: retarget links in `docs/design/*`, `docs/research/*`, `SOURCES.md` and
     `docs/development.md` to the new specs (content rewrite waits for PR 4); move finished `docs/changes/i3*`
     folders to `docs/changes/archive/`, which `tests/links.test.js` skips as history, unchanged.
   - Manifests without `hooks`, new descriptions and prompts; package required list; `distribution/README.md`;
     `docs/policies.md` and the Codex policy URLs re-pinned to its new commit; `.github/ISSUE_TEMPLATE/intent.md` as a
     plain request; `AGENTS.md`, `README.md`, `docs/development.md`.
4. **Docs and eval** (`refactor/407-docs`):
   - Rewrite `docs/design/overview.md`, `current-decisions.md`; trim `docs/research/` to cited facts; `SOURCES.md`.
   - Rewrite `docs/specs/eval.md`, the trigger cases (fresh, continue and status requests, direct stage commands,
     review-only, Git-free, the independent skills' positives and negatives) and behavior cases; remove card and
     assignment fixtures.
   - With the owner's cost approval, run the trigger eval on the PR head and record the result in the PR body; without
     it, report the criterion unmet.
   - Once every criterion is met, move this folder to `docs/changes/archive/` in this PR.

## Git

Base `main` at 5f67de0. Each branch starts from main after the previous merge; sequential, no worktrees.

## Inputs and conditions

Node 22, 24 and 26; CI on Linux, macOS and Windows.

## Commands and expected assertions

- `node --test --test-timeout=120000 tests/*.test.js` passes on every PR head alone, links included.
- `node tests/devflow-token-budget.cjs` exits 0.
- `node scripts/build-plugin-package.cjs <PR head SHA>` twice gives one tree, and the package test passes on it.
- PR 3 and 4: `tests/skills.test.js` finds no retired terms in shipped and operating text.

## CI

The ruleset requires the `test` jobs on Linux and macOS with Node 22 and 24. The closing-keyword and token budget
checks are steps of the Linux Node 24 job. No ruleset change is part of this plan.

## Risks

- Lost detection: kept scenarios run against the old command before the switch.
- Routing without a start line may miss lifecycle requests (#135): the trigger eval decides, and any bootstrap is the
  owner's decision.
- Helper path on Codex: relative to the loaded SKILL.md; both hosts checked in an isolated test profile before a
  release, with no change to real host settings.
- Removed automatic Issue filtering: replaced by rule 9's checks and stated in the policies.
- A project calling `change-check` breaks on update: the release waits for its open changes; its update is separate.
- Undo: revert a merge commit; the 0.15.1 package and tag stay.

## Dependencies

Approval of these three documents; an independent audit of them returning READY; cost approval for a paid eval; a
release instruction.

## Evidence links

`.work/review/redesign-codex.md`, `.work/review/i407-audit-codex.md`.

## Decided

The owner's choices in [intent.md](intent.md). The `approval` helper command answers audit finding P1-02 and is
called out for approval.

## Rejected alternatives

- Skills only, no helper: loses delegation and merge detection and leaves approval unchecked.
- Depending on OpenSpec: an external CLI and state model.
- A status file: progress files grow without bound and duplicate memory tools (for example
  [GSD #692](https://github.com/gsd-build/get-shit-done/issues/692)).
- Approval as a bare Status word: cannot show which content was approved (audit P1-02).
- Removal and consumer updates in separate PRs: main would fail in between (audit P1-01, R1).
- Rewriting archived change folders to fix their links: they are history; the link check skips the archive.
- Version 1.0.0: the new contract is unproven in use.
