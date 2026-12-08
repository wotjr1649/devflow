# Plan: remove the old stage aliases (#333)

## Goal
Remove the aliases as [the spec](spec.md) sets out, with tests that refuse the old values.

## Files and order
1. `bin/devflow-state`: remove `OLD_STAGES`; `stageValueError`, `stageNote`, the card's recorded stage,
   `ledgerValueError`, the doctor wording; remove the alias from `changeCheck` and the import.
2. `hooks/local-state.js` (drop `CHANGE_STAGE_ALIASES` and its export), `hooks/devflow-hook.js` (one spelling),
   `hooks/check-command.js` (regex and comment).
3. Tests: `devflow-state`, `devflow-doctor`, `devflow-main-tree`, `devflow-change-check`, `devflow-hook` move from
   alias expectations to refusal or unknown; a new `skills.test.js` check that no alias code or description remains.
4. Documents: R4.

## Git
Base `d72d405` (main after PR #358). Branch `feat/333-remove-stage-aliases` in the primary checkout; no worktree.

## Inputs and conditions
Migration checked on 2026-12-08: open Issue state blocks, ledgers and instruction files of the two repositories with a
`.devflow.json`; three ledgers in the other repository were rewritten to new names with the owner's approval.

## Commands and expected assertions
- `node --test --test-timeout=120000 tests/*.test.js`: no failures.
- `node tests/devflow-token-budget.cjs`: exit 0.
- `git grep -n -E "OLD_STAGES|CHANGE_STAGE_ALIASES|stageAlias|until #333|old stage name" -- bin hooks docs/specs docs/design`: no match.

## CI
The required checks of `test.yml` on the PR; the main push run after merge.

## Risks
- An installation or record still naming an old value breaks. Limit: migration checked first; the release notes say
  it. Undo: revert the merge commit (records written meanwhile use new names, which the old code also reads).
- A test edited to the new behavior could hide a regression. Limit: each changed test asserts the refusal or unknown
  result, and new-name cases stay as they are.

## Dependencies
#331, #332, #334 merged; 0.12.0 released; the migration above.

## Evidence links
`.work/devflow/i333/` ledger notes; `.work/tmp333/` ledger backups.

## Decided
- 2026-12-06, the owner: remove the aliases after migration.
- 2026-12-08, the owner: rewrite the three ledgers' `stage` only; record the breaking change in the next release notes
  draft and the checkpoint.

## Rejected alternatives
- Keeping a hint that names the new stage for an old value: it keeps the legacy vocabulary the Issue removes.
- Rewriting old values automatically on read: a read would then write, and the records are already migrated.

Results go to the checkpoint or the evidence record, never here.
