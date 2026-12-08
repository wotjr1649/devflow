# Plan: #338 suggested items

## Goal
Add the eight suggested practices of [the spec](spec.md) with a test that pins them.

## Files and order
1. Stage skills: `skills/devflow-plan/SKILL.md` (S1), `skills/devflow-design/SKILL.md` (S2, S4),
   `skills/devflow-test/SKILL.md` (S5, S7), `skills/devflow-deploy/SKILL.md` (S6), `skills/devflow-maintain/SKILL.md` (S8).
2. Templates: `skills/devflow-design/assets/spec.md` (S3) and `plan.md` (S5).
3. `docs/design/current-decisions.md` "Stage practices" paragraph and alternatives; `SOURCES.md` ideas row.
4. `tests/skills.test.js`: one test pinning S1-S8, the templates, the decision paragraph and the source row, with
   counterexamples (each removed sentence fails it).

No interface, CLI or hook code changes.

## Git
Base `3644034` (main after PR #357). Branch `feat/338-suggested-practices` in the primary checkout; no worktree.

## Inputs and conditions
None beyond the repository.

## Commands and expected assertions
- `node --test --test-timeout=120000 tests/*.test.js`: no failures.
- `node tests/devflow-token-budget.cjs`: exit 0.
- Counterexamples: removing each pinned sentence, the column or a guidance line makes the new test fail.

## CI
The required checks of `test.yml` on the PR, including the closing-keyword step; the main push run after merge.

## Risks
- A new sentence could restate an existing rule. Limit: S1's reason-first part is dropped as covered, S7 extends the
  existing finding list instead of repeating it, and the review checks each sentence against its stage.
- A template column could break old specs. Limit: old change folders are history and keep their table.
- No behavior eval runs (owner, 2026-12-08); the effect is judged in real use. Undo: revert the merge commit.

## Dependencies
The recommended items (PR #357), merged.

## Evidence links
`.work/devflow/i338/` ledger notes.

## Decided
- 2026-12-06, the owner: all recommended and suggested concepts, none of the not-recommended ones.
- 2026-12-08, the owner: no paid evals; criterion 4 becomes tests plus independent review against the #332 rubric;
  two PRs, recommended then suggested.

## Rejected alternatives
- A fixed five-pass plan self-review with a Review Focus section: the three checks above cover the gap at lower cost.
- A confidence threshold that drops findings: it can filter out a real blocker; S7 labels them uncertain instead.
- An external search step for packages, servers or skills: dependency changes already need approval; S4 stays local.
- A monitoring loop in devflow: monitoring belongs to the project; S6 only names the window and routes a regression.
- A priority field per criterion: the Issue and plan already order work.

Results go to the checkpoint or the evidence record, never here.
