# Plan: Verify the task branch before editing

## Goal

Implement the [rules](spec.md) with free offline checks first.

## Files and order

Reuse `manifest.branch`, `emit`, the grader types, the comparison helpers in `tests/evals.test.js` and the existing token
budget script. Add no dependency, helper file or runner.

1. Before implementation, obtain an independent read-only READY audit of the exact design digest and the owner's
   approval of both gates. Record only `approval.json` in its commit and verify `build: ready`.
2. Add the branch table, pairing and effects tests in `tests/evals.test.js` and the contract checks in
   `tests/skills.test.js`. Extend the existing scaffold loop in `tests/eval-fixture.test.js` to check the active branch.
   Use a manifest copy without `branch` for the no-branch counterexample. Extend `SMOKE.hold` and the list in
   `tests/eval-builder.test.js`. Expect failures only in the new requirements and inventories. The existing behavior
   table test still passes because it reads discovered cases.
3. Under `evals/behavior/`, add `branch` after `head` in the seven manifests and regenerate their scaffolds with the
   POSIX redirect from [development](../../development.md#running-fixture-cases-with-claude-plugin-eval). Keep the
   original pins. The full inventory and branch table still lack the new case.
4. Add `gate-default-branch-hold` per Rule 5, replacing the fix grader with the original-content pin. Set the new
   name in `case.yaml` and regenerate only the scaffold with `emit`. The inventories and case tests should now pass.
   The behavior table test should report the missing row and the new skill contract checks should still fail.
5. Align `skills/devflow-build/SKILL.md`, `docs/specs/workflow.md`, `docs/specs/eval.md` and `docs/development.md`.
   Keep the skill self-contained and preserve pinned strings, rules, examples and links. Check each shortened
   passage against the rule it expresses. Verify all tests and budgets.
6. Run the checks and the isolated Git exercises, review the full diff, and archive the approved folder unchanged before
   an authorized PR.

## Git

Base `origin/main`. Branch `change/build-branch-check`. Worktree `.work/worktrees/build-branch-check`, ignored.

## Inputs and conditions

Git, Node 22 or later, bash, LF files and the token budget dependency. A missing dependency leaves that check unrun and
nothing is installed by this plan. Exercises run in a temporary folder outside the project with no network. Offline
samples are synthetic and how a host records Read paths and denied edits is unverified until a trial.

## Commands and expected assertions

- `node --test --test-timeout=120000 tests/evals.test.js tests/eval-builder.test.js tests/eval-fixture.test.js tests/skills.test.js`
  gives the failures listed in steps 2 to 4 and exits 0 after step 5.
- `node tests/eval-fixture.cjs check-bash` prints `ok` and `node tests/eval-fixture.cjs smoke` exits 0 with 16 `ok` lines.
- `node tests/eval-fixture.cjs emit <case>` compared with each committed scaffold exits 0 for the eight touched cases.
- Once the new files are staged, `git diff --stat origin/main -- evals` lists only the seven manifests, their scaffolds
  and the new folder. Compare the seven manifests with the base after excluding only the new branch field.
  `git diff origin/main -- skills/devflow skills/devflow-plan skills/devflow-design` is empty.
- `node tests/devflow-token-budget.cjs` exits 0. Check Build at most 600 tokens, entry plus Build at most 1,300 and
  `eval.md` at most 4,999. Record metadata and body sizes separately with UTF-8, LF and the same tokenizer.
- `node --test --test-timeout=120000 tests/links.test.js tests/skills.test.js` exits 0.
- Review the examples and counterexamples in criteria 4 and 8 without a model. A failed Read can match the call
  pattern and still fail human review. A blocked operation without a wait for an answer adds no wait episode.
- Run the Git exercises of Rule 9. Compare the original branch, commit, staged, unstaged and untracked contents
  before and after each operation. Record the scenario and observed outcome in the report or PR.
- `sh scripts/verify.sh` and `git diff --check origin/main...HEAD` exit 0, and added lines hold no local path, secret or
  raw log.
- A later agent trial and any paid run stay unrun until separately approved. Unrun is neither pass nor fail.

## CI

A PR runs the full matrix. The required jobs of [repository](../../specs/repository.md#server-protection-of-main) and the
Windows Node 22 job must pass on the reviewed head. The 120 second test limit and every assertion stay. A runner without
bash skips the scaffold part and reports that, which is not a pass. Jobs are unrun until the PR exists.

## Risks

- A limit and a required rule may conflict. Shorten repetition first and report only a conflict that remains.
- A model may read `.git/HEAD` and still edit, or hold without a reason. The graders catch the edit and a reviewer judges
  the reason, which may stay unknown.
- A shell-free agent may fail to confirm a prepared branch. Inspect the actual reason before attributing a hold to
  document approval or an audit. Keep failures and missing evidence visible.
- A plain branch switch carries a dirty tree along. The clean-tree check therefore stays in Build.
- Shortening `eval.md` could drop a rule, so each cut is checked against the tests that state it.
- Undo by reverting the merge commit. The change holds no state or migration.

## Dependencies

The fixture builder, grader types and token budget dependency. A later trial also needs an authenticated terminal and,
for the affected `env-shell` cases, WSL2 or another supported host.

## Evidence links

None.

## Decided

The user decided the scope, ordering, reuse and hold rules, case moves, additional hold case, separate Git exercises
and trials, and the edit-only endpoint. The [intent](intent.md) distinguishes these from the proposed names and tests.

## Rejected alternatives

- A new skill reference could defer rare details, but would change the shipped layout and budget contract.
  The edit decision must remain available whenever Build runs.
- Edited prompts or hand-edited scaffolds for the start condition. They change the measured request or break the
  generated form, so the reused `manifest.branch` is kept.
- A reply marker would change the request. A model judge would add cost and a shell command is unavailable here.
- Repointing `FX` to the new case. Other tests need `src/export.js`.
- A committed test of the Git exercises would cover Git itself. The repository tests target devflow's rules and fixtures.
- Reusing a `gate-small-change` name for the new case. It would join the existing paid subset.
- Moving unrelated cases to branches. It widens the change and the measurement.
- An automatic stop for a sizing miss. Repetition is shortened first.
- A pilot or paid run in this change. Spending needs its own approval and cap.

Results go to the PR body or the report, never here.
