# Plan: Lean small-test rule

## Goal
Implement the [spec](spec.md) in one reviewed batch.

## Files and order
1. AC1, AC2. Replace the body of skills/devflow/references/lean.md with the spec text. In docs/specs/skills.md change
   the lean.md Budgets row to 120 and adjust the lean bullet. In tests/devflow-token-budget.cjs set the lean cap to
   120. Interfaces: none added.
2. AC1, AC4. Update the lean test in tests/skills.test.js: exact-text assertion, the original exclusion regex kept and applied to
   the text with only the example list removed, new pins and counterexamples, plus the test-rule pin. Leave every other test, hook and document unchanged.
3. AC2, AC3, AC5. Run the offline checks below. No plugin installation or host trial happens in this change; host
   observation of startup delivery is part of the 0.20.1 release evidence, not this plan.

## Git
Base 2feb5880e0b5684bb8ec5bbb8eefb4231bb84d62 (main), branch change/lean-test-rule, worktree .work/worktrees/lean-test-rule.
Approval is a separate commit. Sonnet implements, an independent reviewer reads the full diff.

## Inputs and conditions
The budget script needs tiktoken from `npm ci --prefix tests --include=dev --ignore-scripts --no-audit --no-fund`
(documented in development.md; not installed in this worktree). Token figures in the spec were counted read-only with
the main checkout's copy. No host or profile is touched.

## Commands and expected assertions
- `node skills/devflow/scripts/devflow-check.cjs approval docs/changes/lean-test-rule`: both gates verified before Build.
- `node --test tests/*.test.js`: no failures or cancellations; report skips.
- `node tests/devflow-token-budget.cjs`: lean.md 120/120, entry plus any stage plus lean at most 1,120 of 1,300, exit 0.
- Exact text: the new skills test fails on any changed word, CRLF or extra line and passes on the spec text.
- `git diff --name-status 2feb5880...HEAD`: only the files marked changed in spec rule 6; `git diff --check` clean.
- `node --test tests/lean-session.test.js tests/serial-trigger.test.js tests/plugin-package.test.js`: pass unchanged.
- `git diff --exit-code 2feb5880 HEAD -- hooks`: no difference, so delivery stays byte-identical.
- Wrap runs in `tether --timeout` where available.

## CI
The existing required jobs and the merge gate in repository.md run on the PR; no workflow change.

## Risks
The text sits at its 120 cap and the 1,295 startup-plus-recovery-plus-worker figure is 5 under 1,300, so later edits
need room. The evidence is non-inferiority on 16 pairs with overlapping examples and an unverified Codex model; do not
state superiority. Exactness matters: a reworded line makes the evidence describe another text. Undo by reverting the
change commit before release; after a published package, rollback follows packaging.md. No effect here cannot be
undone, and none is published.

## Dependencies
Owner approval of intent and design and independent review. The later release additionally needs the owner's answers
to open questions 1 and 2, host observation of startup delivery on both hosts, and a release instruction.

## Evidence links
The private local study is cited only by its lock hashes (risk32 lock e4208d93..., risk32v2 lock c159ec49...), with no
paths. Offline token counts reproduce with the budget script. No results here.

## Decided
Owner: exact text, cap 120, 0.20.1 holds only this change, Ponytail is not a dependency and its removal is out of scope,
AC3 limited to offline checks with host observation at release, and Issue, push and PR after approval by the parent.

## Rejected alternatives
- Trimming the text to fit the 100 cap: alters the tested candidate and invalidates the evidence.
- A test gate in Build or Test: not requested; those stages already own verification and lean stays advice.
- Editing the hook wrapper or READMEs: nothing in them is wrong.
- Bundling other 0.20.1 candidates: weakens attributable release evidence.

Results go to the PR body or the report, never here.
