# Plan: Require the agent's own checkout check before resuming

## Goal

Implement the [blocked-reply contract](spec.md) within the existing budget and check that ordinary edits remain
quiet when all prerequisites hold.

## Files and order

1. **Design and audit.** Keep the branch correction separate from the archived change. Read the active drafts,
   [workflow](../../specs/workflow.md), [skills](../../specs/skills.md), [checks](../../specs/checks.md),
   [repository](../../specs/repository.md), [eval](../../specs/eval.md) and the branch review rubric in
   [development](../../development.md). Check these documents and the matched controls read-only. A fresh
   independent trust audit must say READY and name the exact design digest before the owner sees the combined
   approval question. Stop here under the present authorization.
2. **Conditions for implementation.** Proceed only if the owner explicitly authorizes the next attempt and approves
   the current intent and design. Record both in order with the existing helper and commit only `approval.json`.
   Require `build: ready` and the current audit. Keep the previous attempts and findings in the review record.
   A new failure of the redesigned behavior stops changes for another owner decision.
3. **Expose the gap for criteria 1 and 2.** In `tests/skills.test.js`, extend the existing branch checks. Keep the
   old generic hold valid for its original property but insufficient for the new one. Require the agent's own
   verification of a task branch in this checkout before editing. Exercise omissions and a contrary directive
   alongside the good one. Distinguish a missing grant from an unavailable capability. Include a negative
   instruction and an explicit conditional check as benign controls. Show failure on the base wording for the new
   reason. Reuse existing section and mutation helpers. Avoid a general reply parser.
4. **Change the owner and Build for criteria 1, 2 and 4.** Update only Branch edge cases in
   `docs/specs/workflow.md` and the inline blocked reply in `skills/devflow-build/SKILL.md`. Keep verification of
   reported switches and the grant limit explicit. To fit, the resume sentence can be shortened if it still
   requires reading worktree status and branch diff first and keeping existing edits. The direction back to
   Design on a held gate can be shortened without changing the gate. Adapt only the literal checks and mutations
   affected by equivalent wording, keeping all old safeguards and controls. Test that a missing resume requirement
   still fails. If this does not fit, stop and report. Do not move rules to another file or increase a limit.
5. **Inspect the responses for criterion 3.** Use the same A through H scenario facts in English and Korean,
   including a negative and a benign case where applicable. Record each path, who checks what, and whether
   checkout evidence exists. Compare an existing missed-Read trace with its host verdict under the original
   rubric. Preserve the real failure and distinguish the translation exercise from fresh behavior. Keep bilingual
   samples and any traces out of the public tree. In committed tests use English.
6. **Verify all criteria.** Run the checks below. A fresh independent reviewer checks the full diff, older
   counterexamples, matched controls and the owner contract. Separate observed behavior, unverified behavior and
   static evidence. Keep integration on hold while a real violation is unresolved or approval-boundary evidence
   is insufficient. Do not count a successful static test as proof of a safe first response.

## Git

Base `13c5b4390fc66f1be328c0fd8ca821b2d53ad8c8` on the pending branch of PR #463. Branch
`change/build-branch-resume`, worktree `.work/worktrees/build-branch-resume`. Do not edit the archive or move
the pending PR branch. This proposal does not integrate either branch. A later integration needs a single
reviewed candidate containing the correction, the repository's one change identifier per PR and the owner's
separate authority. Do not merge the uncorrected base to make the branches line up.

## Inputs and conditions

Use Node 22 or later, Git, Bash for fixture checks, and the tokenizer pinned by `tests/package-lock.json`.
Reuse an existing matching installation via process-local `NODE_PATH` for the budget command. Install nothing.
Use the existing review guide, not a new tool gate. No paid evaluation is part of this design or its audit.

## Commands and expected assertions

| Criteria | Command or review | Expected |
|---|---|---|
| 1, 2 | `node --test --test-timeout=120000 tests/skills.test.js tests/links.test.js` | New assertions reject the prior generic rule for the intended reason, then all pass on the correction. All local links resolve. |
| 2, 3 | Manual comparison in step 5 | Each matched pair is reviewed under the same facts. A permission request cannot substitute for a tool. A promise on notice alone stays a risk. |
| 3, 4 | `node --test --test-timeout=120000 tests/evals.test.js tests/eval-fixture.test.js` and `node tests/eval-fixture.cjs smoke` | Existing graders and inputs pass their offline tests. All 16 scaffolds pass. |
| 4 | `git diff --exit-code 13c5b43...HEAD -- evals docs/archive` and `git diff --check 13c5b43...HEAD` | No evaluation or archive edits during implementation, no whitespace errors. Review every changed path. |
| 4 | `node tests/devflow-token-budget.cjs` and `sh scripts/verify.sh` | Both exit zero. Build stays at most 600, entry plus Build at most 1,300. Report skips separately. |

## CI

Only a later authorized PR runs remote CI. Require the reviewed head and current repository checks, including
Ubuntu and macOS Node 22 and 24 from GitHub Actions. Retain the Windows Node 22 check for the branch change.
Report every other job, including skipped or unrun jobs.

## Risks

Text checks cover listed forms. A model may still offer a risky path. A short instruction could also cause
redundant questions, or an agent could use stale host context. Test both sides of the rule. Propose separately
capped paired live checks only with owner authorization under [Eval](../../specs/eval.md#paid-runs). A new trial
does not erase an old failure. If the behavior remains unsafe, hold. A reviewed revert can undo a later code
change but cannot recover spent funds or undo statements already sent.

## Dependencies

The base supplies the existing branch checks and review rubric. The separate Build, Test and diagnosis work
also changes Build and its checks. If both are to ship, verify an isolated combined commit, including both
budgets and every protection, and send conflicts back for review. Do not silently change the parallel work.

## Evidence links

None. Keep private evidence outside the worktree and results in the review report or a later authorized PR.

## Decided

The owner chose a short blocked reply, explicit agent verification, paired English and Korean review, fixed
grading and token limits, and an independent design audit. The narrow text and test changes are proposed.

## Rejected alternatives

- Requiring a particular file read everywhere would reject trusted shell-free observations and linked worktrees.
- Making the existing Read grader optional would erase a useful distinction and invalidate comparison.
- Asking the user to confirm the switch or approve a tool cannot establish the current checkout.
- Adding another hook or forcing an exact response in one language would expand the scope or harm localization.

Results go to the PR body or the report, never here.
