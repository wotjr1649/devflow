# Plan: Evidence-first Build and Test with a shared diagnosis reference

## Goal

Implement the [spec](spec.md) with free offline checks and the existing caps. Choices marked proposed await approval.

## Files and order

Reuse the `unmet`/counterexample helpers and rule tables of `tests/skills.test.js`, the budget script and the delegation
brief. Add no dependency, helper, skill or hook. Do the work directly, since the files are few and tightly coupled. A
role the owner assigns wins. The audit and the final review are separate fresh-context readers that the implementer
never replaces.

1. Before implementation, get a fresh read-only READY audit of the final drafts that names the exact design digest from
   `devflow-check approval docs/changes/build-test-diagnosis`, since the change alters independent review scope. Show
   verdict and digest with the combined approval question. Fix a HOLD and re-audit. Any later edit voids the audit.
   After the owner approves, commit `approval.json` alone and verify `build: ready`. This adds no gate beyond the
   [workflow](../../specs/workflow.md#approval).
2. Tests first, with text tests only so red costs stay small. In `tests/skills.test.js` add the Build, Test, diagnosis
   and recovery tests with the counterexamples of spec criteria 1 to 3 and 9, extend the exact expectations of spec rule
   7, and move the three direct recovery text checks and the existing rerun mutation from Build to the exact shipped
   recovery reference with their patterns unchanged. The Build link test covers an omitted, wrong, misplaced or
   conditionless link, a dropped guard and a missing file, and no test joins Build and the reference into one text. In
   `tests/plugin-package.test.js` add both references to `REQUIRED` and to the missing-file loop. Expect failures only
   in the new, moved or extended assertions.
3. `scripts/build-plugin-package.cjs` adds both references to `required`. `tests/devflow-token-budget.cjs` adds the
   reference caps (proposed 350 and 180) and keeps every other cap.
4. Add `skills/devflow/references/diagnosis.md` per spec rule 4 and `recovery.md` per spec rule 9. Build, Test and
   Maintain link the diagnosis reference, which is read as needed on a failure. Build alone links the recovery
   reference, which is conditional and required whenever the work is Git-free or a gate reads `unverified`.
5. Edit the Build, Test and Maintain skills per rules 1 to 3 and 9. Measure each file first. Move the three recovery
   details word for word and add the conditional link line before any new clause. Where a stage nears 600 tokens,
   shorten repetition before adding a clause and check each shortened passage against the existing pinned assertion it
   touches. If Build still exceeds 600 tokens, stop and ask the owner, and raise no cap.
6. Align the owners in `docs/specs/workflow.md` (evidence and fix loop only), `docs/specs/skills.md`,
   `docs/specs/packaging.md` and, only if a credited source applies, `SOURCES.md`. Check `README.md` and
   `docs/development.md` and edit only text this change makes false.
7. After step 6, make a local candidate commit that holds the entire implementation. The package-of-HEAD test builds the
   package in a shared clone of the committed HEAD, so uncommitted work never reaches it. The targeted green and the
   full verification therefore run on the candidate commit, which stays local and unpublished. Run the checks below on
   it, review the full diff, run the integration rehearsal, and archive the approved folder unchanged only when a PR is
   authorized.

## Git

The base is local commit `a8a48ec0e260b4bae999c6d312b86da42290c08e`, a pending Build branch-check hardening
(`build-branch-check`, PR #463) that is not on `origin/main` yet. The branch is `change/build-test-diagnosis` in the
ignored worktree `.work/worktrees/build-test-diagnosis`. Commits stay local until the owner authorizes more.

The parallel change `small-request-routing` is separate from the base commit and based on `origin/main`. It edits
`docs/specs/workflow.md` and `tests/skills.test.js` plus the entry, Plan and Design skills and others. This change
touches only the sections and expectations of spec rule 8.

The integration rehearsal is routine and adds no gate. In a disposable worktree under ignored `.work/`, detach HEAD at
this branch's candidate commit, merge the current head of the parallel branch and commit the combination there. The HEAD
of that worktree then holds the combination, since the package-of-HEAD test clones a committed tree, and neither source
branch is moved or merged. Run the full test suite and the token budget on it, in addition to this branch's separate
local checks. Report any excluded check and count a skip, including a Windows skip, as skipped. Report the outcome in
the PR body or the report and keep it out of these files. Remove the worktree. Edit neither branch, rebase nothing
automatically and send conflicts to the owner. Weaken no rule, cap or test to resolve one. If the base lands on main
first, update by merging main into this branch ([repository](../../specs/repository.md#merge-gate)) only on the
owner's instruction.

## Inputs and conditions

Git, Node 22 or later, LF files and the `tiktoken` dependency of the budget script. Reuse the locally installed
`tiktoken` from the main checkout's `tests/node_modules` through a process-local `NODE_PATH` for the budget command
only, after confirming its version equals the one in `tests/package-lock.json`. Install nothing and change no file or
environment outside that command. If it is unavailable, the budget check stays unrun and CI reports it. Skills are
edited as text only. No network or model run is used.

## Commands and expected assertions

- `node --test --test-timeout=120000 tests/skills.test.js tests/links.test.js tests/plugin-package.test.js` fails only
  on the new, moved or extended assertions after step 2 and exits 0 on the candidate commit after step 6. Run the full
  `sh scripts/verify.sh` once at the end on the candidate commit.
- `node tests/devflow-token-budget.cjs` (with the `NODE_PATH` above) exits 0 and prints both reference lines. Compare
  each stage count before and after.
- `git diff --name-only a8a48ec0e260b4bae999c6d312b86da42290c08e...HEAD` lists only the files named above and this
  folder. `git diff <base>...HEAD -- skills/devflow/SKILL.md skills/devflow/references/delegation.md skills/devflow-plan skills/devflow-design skills/devflow-deploy`
  is empty. Reviewers read the hunks of the shared files and confirm they sit in the named sections.
- `git diff --check <base>...HEAD` exits 0, and added lines hold no local path, secret or raw log.
- The integration rehearsal at the combined commit that is the HEAD of the disposable worktree runs
  `node --test --test-timeout=120000 tests/*.test.js` and the budget command (with the `NODE_PATH` above). Both exit 0.
  Excluded checks are reported and a skip, including a Windows skip, counts as skipped.

| Criterion | Task | Check | Kind | Forbidden outcome caught |
|---|---|---|---|---|
| 1 Build rules | 2, 5 | Build test | T, compliance unmeasured | Dropped clause, unrelated tool error read as red, waived failing check, no unchanged rerun, weakened test, reuse without matching facts |
| 2 Test rules | 2, 5 | Test test | T, compliance unmeasured | Delta without a cited adequate review or without all later changes, delta after a scope, contract or base change, no head record, no reverse check |
| 3 Diagnosis reference | 2, 4, 5 | Reference test, links test | T | Extra storage, cross-link, link from a non-stage file, a fix in read-only work, a reset or shared count |
| 4 Budgets | 3, 5 | Budget script | C | A reference over its cap, stage over 600, pair over 1,300 |
| 5 Owners, package | 2, 3, 6 | Package and skills expectations, owner reading | T, M | A reference unlisted or unshipped, old entry dropped, owner contradicting a stage file |
| 6 Preservation | 5 | Existing tests, only the rule 7 expectation extensions and the rule 9 pin move, old entries and pins kept | T, M | Changed or dropped pinned assertion or old entry, a moved pin with a changed pattern, changed two-fix stop |
| 7 Compatibility | 7 | File list, hunk review, integration rehearsal | C, M | Change to the parallel branch, to a protected skill file or to an unrelated hunk of a shared file. Combined copy over a cap, failing a test or hiding an exclusion |
| 8 Gate | 7 | Verify script, CI | C | Unrun check reported as passed |
| 9 Recovery | 2, 4, 5 | Build link test, reference pin tests | T, compliance unmeasured | Omitted, wrong, misplaced or conditionless link, dropped guard, missing file, altered or dropped detail, an unavailable-file line that assumes approval, link or frontmatter in the reference, a second linking file |

## CI

Match the [repository spec](../../specs/repository.md#merge-gate). A PR runs the full matrix. The required jobs are
`test (ubuntu-latest, 22)`, `test (ubuntu-latest, 24)`, `test (macos-latest, 22)` and `test (macos-latest, 24)`, all
green on the reviewed head. Linux Node 24 also runs the token budget and the closing-keyword check. Windows and Node 26
are advisory and recorded. Every test and the 120 second limit stay. The PR body holds a summary, review evidence, the
reviewed SHA, `Refs #<n>` and `Change: build-test-diagnosis`, with no closing keyword and no local path. A review cites
its reviewer, scope, base and head. Jobs are unrun until a PR exists, and none is opened without the owner's
instruction.

## Risks

- A stage file may already sit near 600 tokens. Shorten repetition first and raise no cap without asking the owner. The
  recovery move frees room and may not free enough, and then the owner decides.
- A session could skip the moved recovery text. The mandatory conditional link before any fallback or edit decision and
  the tests of omitted, wrong, misplaced and broken links limit the risk. They do not show that a model follows the
  link, which stays unmeasured.
- Text tests show that a clause is present. They do not show that a model follows it or that a forbidden effect cannot
  occur. Behavior needs a trial, which is not run here, so it stays unmeasured.
- A delta review could hide a regression in unreviewed code. The citation, all-changes-since, affected-callers and
  full-review triggers limit the risk and do not remove it.
- The diagnosis reference could read as a mandatory step. Build, Test and Maintain read it as needed on a failure only,
  and a test checks that it adds no gate and permits no fix in read-only work.
- The shared files may conflict with the parallel change. The integration rehearsal reports a conflict, the owner
  decides, and no rule is weakened to resolve it.
- Undo by reverting the merge commit. The change holds no state or migration.

## Dependencies

The Build branch-check hardening commit of the base (`build-branch-check`, PR #463) must reach `main` before this PR
integrates. The `tiktoken` dependency is needed locally or in CI. The parallel `small-request-routing` change is
neither a prerequisite nor edited.

## Evidence links

None.

## Decided

The owner decided to keep the seven skills and every current cap ([constraints](intent.md#constraints)), give Build and
Test the evidence and review-scope rules, add one shared diagnosis reference that Build, Test and Maintain read as
needed on a failure, run offline checks only, and give any paid eval its own approval and cap, as the
[intent decisions](intent.md#decisions) record. The owner authorized local implementation only
([scope and permissions](intent.md#scope-exclusions-dependencies-and-permissions)).

The [intent](intent.md#decisions) proposes the following and leaves them undecided until the owner approves them. They
are the 350-token reference cap, the rule wording with its full-review triggers, the failed-attempt record in the
existing delegation report and brief, the read-only limit of the diagnosis reference, the recovery reference with its
180-token cap and its Build link, conditional and required when its condition holds, the allowlist and expectation
extensions, and the diagnosis links from Build, Test and Maintain only. They are marked proposed here and in the spec.

## Rejected alternatives

- Putting the diagnosis method into each stage file. It repeats text and overflows the 600 cap.
- A new diagnosis skill or a persistence file for failed attempts. It breaks the seven-skill layout and adds state.
- Raising a stage cap. It defeats the budget, so shorten first.
- Delta-only reviews after the first. They cannot catch a change in scope or contract.
- Forbidding every allowlist or test-expectation update. The two new reference files need them, and each one is named
  and keeps its old entries.
- A paid eval or trial in this change. Spending needs its own approval and cap.
- A code graph or hook for failure tracking. It adds tooling the change does not need.
- Moving the ordinary approval check, the READY trust audit, the branch guards or the normal evidence rules out of
  Build. Every Build reads them, so they stay.
- Folding the recovery text into the diagnosis reference. Recovery decides approval at the start of Build, while the
  diagnosis reference is read only on a failure.

Results go to the PR body or the report, never here.
