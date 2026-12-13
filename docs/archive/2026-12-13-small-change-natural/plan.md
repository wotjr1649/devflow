# Plan: Measure a small change asked in plain words

## Goal

Implement the [case, readings and documents](spec.md) with free offline checks first.

## Files and order

Reuse the existing fixture builder, grader types, `tests/evals.test.js` helpers and the trigger quiet grader. Add no
dependency, helper file or runner.

1. Tests first. In `tests/evals.test.js`, add `gate-small-change-natural` to `SMOKE.proceed` and add a pairing test and
   an effects test. The pairing test compares prompt, frontmatter, manifest, tree names and bytes, and grader names
   and bytes with the control and the trigger quiet grader through one pure function that returns problems. It feeds
   that function in-memory copies with a kept command, a changed word, a trimmed space, a missing or edited grader, a
   bare prefix pattern and a missing `input_match`, and each must report a problem. The effects test applies workspace
   samples to the new case's file graders and tool-record samples to its quiet grader. In
   `tests/eval-builder.test.js`, add the name to the inventory after `gate-small-change`. Run them and record the
   failing names.
2. The case. Copy the control folder with a byte-preserving copy. In the copy remove the command and its space from
   `prompt.md` with an edit tool, add `graders/entry-quiet.md` as a byte copy of the trigger grader, set only the name
   in the copied `case.yaml` with an edit tool, and regenerate `scaffold.sh` alone with the POSIX redirect from
   [development](../../development.md#running-fixture-cases-with-claude-plugin-eval). Reread the bytes.
3. Documents. Edit `docs/specs/eval.md` as the spec says, shortening only repeated wording until the token count is
   under the cap. Then add the rubric section to `docs/development.md` after the approved-eval section. Review each
   removed sentence against the rule it stated.
4. Run the checks below, review the full diff, and before an authorized PR archive the approved change folder unchanged
   under its commit date.

## Git

Base `origin/main`. Branch `change/small-change-natural`. Worktree `.work/worktrees/small-change-natural`, ignored.

## Inputs and conditions

PowerShell 7 and Git Bash on PATH, Git, Node 22 or later, LF files and the existing test dependencies, including the
one the token budget script uses. A missing dependency leaves that check unrun and is never installed by this plan.
Offline samples are synthetic and the host's path listing is not modeled.

## Commands and expected assertions

- `node --test --test-timeout=120000 tests/evals.test.js tests/eval-builder.test.js` after step 1 fails only in the new
  tests and the tests that read the two inventories. Any other failure is explained before step 2, not assumed away.
  After step 2 the existing behavior-table test is expected to fail, reporting the new case missing from the
  `eval.md` table, and any other failure is explained. No exception or suppression is added. After step 3 the
  command exits 0.
  - `node --test --test-timeout=120000 --test-name-pattern="eval.md lists every behavior case" tests/evals.test.js`
    shows that one failure after step 2 and exits 0 after step 3.
- `node tests/eval-fixture.cjs check-bash` prints `ok`. `node tests/eval-fixture.cjs smoke` exits 0 with 15 `ok`
  lines and no `FAIL`, and given `gate-small-change-natural` prints that one line.
- Static comparison, separate from the tests. Run each item from Git Bash.
  - `node tests/eval-fixture.cjs emit <case> | cmp - evals/behavior/<case>/scaffold.sh` exits 0 for each of the two
    cases, each against its own output.
  - The relative file names under both `fixture/` folders match.
  - `caseYamlOf` and `wiringProblems` from `tests/eval-fixture.cjs`, called on the new case folder, return an object
    that names the new case and an empty list.
  - `git diff --no-index --stat evals/behavior/gate-small-change evals/behavior/gate-small-change-natural` exits 1,
    which is expected. It lists only `prompt.md`, `case.yaml`, `scaffold.sh` and the added `graders/entry-quiet.md`,
    with `case.yaml` and `scaffold.sh` differing only on the lines that carry the name.
  - `git diff --no-index --quiet` of the trigger grader and `entry-quiet.md` exits 0.
- `node --test --test-timeout=120000 tests/eval-fixture.test.js` exits 0.
- Preservation.
  - `git diff --stat origin/main -- evals/behavior/gate-small-change evals/trigger` prints nothing.
  - `git diff --name-only origin/main -- evals` lists only the new case folder.
  - A review of `git diff origin/main -- tests` finds added tests and the two extended inventories, with no existing
    assertion removed or weakened.
- `node --test --test-timeout=120000 tests/links.test.js tests/skills.test.js` exits 0.
- `node tests/devflow-token-budget.cjs` exits 0, so `docs/specs/eval.md` is at most 4,999 tokens. Without its
  dependency the check is unrun, and the file is not called within the cap.
- Offline rubric review. Classify each written example in `docs/development.md` from its text with the rubric and
  confirm that each lands in exactly one class, with the no wait and unknown boundary checked and episode counts taken
  only where an example's evidence shows them. The examples include a resumed wait, one bundled message against
  separate waits and a no wait with enough evidence. No model is called.
- `sh scripts/verify.sh` exits 0 with zero failures.
- `git diff --check origin/main...HEAD` exits 0, and a scan of the added lines for local absolute paths, secrets and raw
  logs finds none.
- Local timings of the two fixture test files, taken on the same machine before and after, may be reported only when
  observed. They are per file and local, never CI evidence and never equated with the suite's time.
- A paid run of the control and the new case together, with the options in
  [development](../../development.md#running-an-approved-eval) and the same host, model and trial count for both, is
  proposed only after these checks. It needs the owner's separate approval of the run and its ceiling and is unrun
  until then, which is neither pass nor fail. Its record follows rules 4 to 6 of the spec. No baseline of the natural
  case exists before this change and none is assumed.

## CI

A push to `main` runs no Windows job, so `main` is no Windows reference. A PR runs the full matrix. For this change the
four required jobs of [repository](../../specs/repository.md#server-protection-of-main) and the Windows Node 22 job must
all pass on the reviewed head. The Windows job is otherwise advisory, and a failure is not set aside. Per-file durations
are read only where the job output shows them, and otherwise are reported as not observed. PR #461 may serve as an
optional Windows Node 22 reference. A failure or a duration near the 120 second test limit goes to the owner, and the
limit, the checks and the test assertions stay as they are. The jobs are unrun until the PR exists.

## Risks

- The quiet grader can fail a whole case whose file effects are right. Signals are read from per-grader host results and
  the case sets no threshold. Whether the host reports per-grader results is unverified until a run, and until then the
  affected signal is `unknown`.
- A plain request may load no stage file, so its result is a measurement and not a gate verdict.
- Shortening `eval.md` could drop a rule. Each removal is checked against the tests that state it, and a rule with no
  other home stays.
- The host may omit created paths or record a denied prompt like a finished turn. Such gaps are disclosed, and are never
  read as a clean workspace, a success or a wait.
- A rubric is a person's judgement, so unclear trials stay `unknown`.
- Undo by reverting the merge commit. The change holds no state and no migration. Only money spent by an approved paid
  run cannot be recovered.

## Dependencies

The existing fixture builder, grader types and token budget dependency. A paid run also needs an authenticated Claude
Code terminal, which no step here requires.

## Evidence links

None.

## Decided

The owner decided to measure first, check file and tool effects automatically, review actual approval interruptions
from available evidence with a rubric, keep optional suggestions apart, and approve every paid run and ceiling
separately. The case name, its graders, the document locations and the offline test design are proposals awaiting
approval.

## Rejected alternatives

- Edit the control to drop its command. This loses the baseline and the grading history.
- Parameterize one prompt over both forms. It changes the control and needs a runner feature.
- A trigger case. It reads without edits in an empty folder, so it cannot show file effects.
- A model judge, other call counts, tool order or reply matching for approval waits. They are non-deterministic or
  measure something else, and they break the existing grader rules.
- A symlinked or shared fixture. The fixture check refuses links, and one case folder stays self-contained.
- Counting a wait from silent, failed or unrun checks. It would invent evidence.
- A first paid run in this change. Spending is a separate approval.

Results go to the PR body or the report, never here.
