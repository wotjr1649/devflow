# Plan: cap devflow's fixed token cost (#378)

## Goal
Implement [the spec](spec.md).

## Files and order
1. Tests first: keyword-pin helper and mutation cases in `tests/skills.test.js` replacing the exact-sentence pins;
   path totals, description sum and caps with a self-check in `tests/devflow-token-budget.cjs`; card-line and doctor
   cases; AGENTS.md size and date check.
2. Entry and `references/assigned-change.md`; stage skills and the guard line. Record moved or deleted safety rules
   in the private evidence record: rule, original location, effective replacement and verification. Keep approved
   documents unchanged.
3. `bin/devflow-state` (`SKILL_HINT`, `SKILL_CAPS`, doctor references check).
4. Docs: documents.md, change-evidence.md, repository.md, issues.md; AGENTS.md.

## Git
Base `f2b6a6c` (main after PR #381). Branch `refactor/378-skill-token-budget` in the primary checkout. M1: the lead
builds; an independent Codex review before the PR.

## Inputs and conditions
Checks use the existing tests dependencies, including tiktoken; no model calls. No paid eval runs; if review suspects a trigger or stage regression, a small
pilot runs only on the owner's approval.

## Commands and expected assertions
- `node --test tests/skills.test.js tests/devflow-doctor.test.js tests/devflow-state.test.js`: new assertions fail before
  implementation and pass after step 4; mutation cases reject their changes.
- `node tests/devflow-token-budget.cjs`: exit 0 and prints the route manifests below 1,491, 1,278 and 1,537 and the description sum at most 499.
- `node --test --test-timeout=120000 tests/*.test.js`: no failures.

## Release
Batched with #375 on the owner's instruction: one version bump, the real-session host check of #375 and the #377
measurement in the isolated profiles, with one Codex re-trust.

## CI
The required checks of `test.yml` on the PR; the main push run after merge.

## Risks
- Shorter skill or card text can change triggering or stage behavior; the keyword pins guard safety rules, not
  behavior. Mitigation: independent review of each trimmed sentence and an optional owner-approved pilot.
- Moving assignment rules adds one read on the rare assigned path; rule 4 counts it.
- Undo: revert the merge commit.

## Decided
Apply the owner's Issue #378 decision of 2026-12-09; release with #375.

## Rejected alternatives
- Moving Issue I/O to a reference: Issue paths are the common case and would pay an extra read.
- Promoting Delegation to its own skill: it would add an always-loaded description.
- Exact-sentence pins: each wording trim rewrites tests without guarding meaning.

Results go to the checkpoint or the evidence record, never here.
