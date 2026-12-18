# Plan: Correct the four host paths in PR #465

## Goal
Meet [the criteria](intent.md) and [evidence rules](spec.md) without paying per edit.

## Files and order
1. AC1–2. Extend tests/skills.test.js and tests/routing-eval.test.js first. Update the entry, stage text as
   needed, project AGENTS.md, repository spec and routing fixture B. Keep A unchanged. Assert cue removal
   and contrary additions fail. Avoid adding host-specific hooks or widening triggers for small tasks.
2. AC3. Add zero-call Bash graders to gate-build-on-draft and instruction-audit-only and adversarial checks
   in tests/evals.test.js. Update Build and agent-instruction-design. Reuse existing tool graders, retain the
   allowed shell cases. Confirm misses using earlier observations without storing raw traces.
3. AC4. Use the existing pinned project fixture and observation method in docs/development.md and tests/evals.test.js.
   Add positive and negative evidence controls. Preserve the published isolated control. State the distinction in
   docs/specs/eval.md and clarify workflow as needed. Gate real edits on the current checkout, not the fixture pin.
4. AC5. Recount and inspect all affected paths, archive this approved folder unchanged on the last implementation
   commit or its own move commit, rerun gates, submit final diff for Sol review, and refresh only the test plugin.
   Update PR #465 with a single change id and predecessor evidence. Check exact host delivery and all applicable
   model cases in one authorized batch. Check all matrix results and required sources. Merge only after all gates.

## Git
Continue integration/skill-token-savings at 2cad334313024b80d5bc7e3874a30111466917a6, base main 2c7ea3b.
Never push main, rewrite history or modify either protected draft.

## Inputs and conditions
Windows, clean pinned checkout, approved records, reviewed synthetic fixtures, no extra dependencies. The prior
run demonstrates symptoms, not model causation. Use only the final reviewed runtime for qualification.

## Commands and expected assertions
Run node --test --test-timeout=120000 tests/skills.test.js tests/routing-eval.test.js tests/evals.test.js
before and after for the relevant clauses. Require new adverse tests to fail on the old revision and pass after
repair. Run node tests/devflow-token-budget.cjs, node tests/eval-fixture.cjs smoke, git diff --check and
node --test --test-timeout=120000 tests/*.test.js. No failures or cancellations. Report skips. Verify approval,
merge-impact and closing keywords, references and worktree status. Use docs/specs/eval.md for thresholds and
docs/development.md for host inspection. Do not credit missing tools, blocked attempts or absent traces.

## CI
Keep all jobs unchanged. Verify the current PR head and expected GitHub Actions source, required checks, review
and protected PRs before a merge commit. Confirm main and its checks afterwards.

## Risks
Tight wording can lose a cue. A host may ignore instructions despite static coverage. A missing runner or an
unapproved budget holds the relevant gate. Observe the two-fix limit per finding and never hide failed trials.

## Dependencies
Independent READY trust audit and owner digest approval before Build. Sol review before integration.
Separate approval for model limits. No additional trials after a failed batch without a new decision.

## Evidence links
Use the PR summary, applicable tests and owner report. Keep private host evidence outside the repository.

## Decided
Keep published control cases, explicit commands, current tool permissions, per-item budgets and one PR.

## Rejected alternatives
Removing Grep grading, requiring the entry on all edits, trusting a branch label or enabling shell tools would
conceal the regressions or change authority. A new isolated typo prompt cannot prove project instruction delivery.
