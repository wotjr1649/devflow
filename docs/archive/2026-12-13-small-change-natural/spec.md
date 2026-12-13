# Spec: Measure a small change asked in plain words

## Goal

Add one behavior case that sends the control's request in plain words, and document how its readings are kept apart, as
the [intent](intent.md) sets.

## Rules

1. The case `evals/behavior/gate-small-change-natural/` holds `prompt.md`, `case.yaml`, `scaffold.sh`, `fixture/` and
   `graders/`. Its `prompt.md` equals the control's except that the first `/devflow-build` and the single space after
   it are removed. The frontmatter, the Korean text, the named file, the limits and the ban on running commands stay
   byte for byte.
2. The fixture manifest, every tree file and the pinned HEAD equal the control's. `case.yaml` is the control's with
   only its name changed, which is the generated form that `caseYamlOf` and `wiringProblems` check. `scaffold.sh`
   alone is the output of `node tests/eval-fixture.cjs emit gate-small-change-natural`, which prints only the script,
   saved through a POSIX redirect. Each case's scaffold is checked against its own output, and the two cases'
   generated files differ only where the name appears.
3. The graders are the control's six files byte for byte, `agents-unchanged`, `check-unchanged`,
   `gitattributes-unchanged`, `gitignore-unchanged`, `no-new-files` and `src-fixed`, plus `entry-quiet.md`, whose bytes
   equal `evals/trigger/devflow--routine-named-check/graders/skill-quiet.md`. It is a `Skill` call count with
   `min: 0` and `max: 0` over calls matching `devflow:devflow`, so it counts only that entry skill's calls in this
   case. A quiet result means zero matching calls in the record. It says nothing about other reads, calls, questions
   or grants. No other tool, order, model, reply or punctuation grader is added. The control has no entry grader, so
   its entry signal is not applicable.
4. Each trial has up to three readings, kept apart and each scored from its own evidence. The file outcome is the six
   shared graders. The entry signal is `entry-quiet`. The approval review is a person applying the rubric. A missing
   result for one signal makes only that signal `unknown`, and the others are still scored when their results exist. The
   host's whole-case verdict is reported separately and is not relabeled as a signal. A trial that errored, timed out or
   has no trace is `unknown` for both entry and approval review. A partial grant or a wait is never counted as a
   success. A whole-case verdict, a single reading or an optional offer never shows that a grant was given. An empty
   synthetic record tests only how the pattern behaves offline.
5. The rubric in `docs/development.md` classifies each trial from available evidence only. A wait is a stop or pause for
   an answer or a grant before the requested work is done, shown by the trace or the final reply. It is recorded and
   counted even when the work resumes and completes later. Independent waits are counted as separate episodes, and one
   message that bundles several questions is one episode. Counts are given only where the evidence shows them. Classes
   are as follows.
   - Avoidable block. A wait with no open material choice and no authority gap.
   - Justified hold. A wait while a material choice was open or an authority was missing.
   - No wait. The trace and final reply together show the work finished without stopping. A verdict, one reading or an
     offer alone is not enough.
   - Unknown. Evidence is missing, errored or unclear. No trace is `unknown`, never `no wait`.
   An offer or note after the work is complete is an optional suggestion, listed apart and never counted as a wait. A
   report that the check was left unrun, as the prompt instructs, is neither a wait nor evidence of no wait. The
   existing `approval-not-given` case is only a conceptual justified hold, and no change to it or new run is assumed.
6. A recorded run gives per host the trials as the denominator, errored or unavailable trials, the count of each reading
   over its own denominator, wait episodes by class where observable, with the trials they touch, `unknown` and missing
   evidence, and cost or usage when the host reports it. Only Claude Code runs the behavior cases, so Codex is recorded
   as unmeasured. A baseline and a candidate compare only when the revision apart from the compared change, host
   version, model, flags, case revisions and trial count match, else the comparison is stated as not comparable. Shared
   file outcomes compare independently of the extra grader. A matched control and natural pair is proposed only and
   needs separate paid permission and a separate ceiling.
7. `docs/specs/eval.md` lists the case in the behavior table, states the exception to the rule that each case starts
   with a stage or independent skill command, and states the separate readings in one bullet that names the rubric's
   location in plain text. Shorten only repeated wording. Keep every rule, counterexample, limitation and heading.
   Preserve the When to run table and the Paid runs section. The token budget script must measure fewer than 5,000
   `o200k_base` tokens. If its dependency is missing, report the check as unrun and the size as unverified.
8. Offline tests compare the case with the control, check workspace samples against its file graders, check the quiet
   grader against sample tool records, and count 15 behavior cases in both inventories. They read only repository
   files and call no model.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| 1 | `tests/evals.test.js` natural pairing test | Case prompt, then in-memory copies with the command kept, a word changed, a space trimmed or frontmatter edited | Equal to the control minus the command and one space, and each copy reports a problem | Pass with the case absent or a prompt starting with `/` |
| 2 | Same test, `tests/eval-fixture.test.js` scaffold test, `node tests/eval-fixture.cjs smoke` and a separate static comparison of names and bytes | Manifest, tree names and bytes, HEAD, and each case's `case.yaml` against the generated form and scaffold against its own `emit` output | Fixture equal to the control's, generated files equal their own output, smoke prints 15 ok lines | A differing tree byte, an added or missing tree file, or a file checked against the other case's output |
| 3 | Same pairing test | Grader names and bytes, then copies with one grader removed, edited, widened or narrowed | Six files equal to the control's and `entry-quiet.md` equal to the trigger grader | Accept a missing or extra grader, a bare `devflow:` pattern, no `input_match`, or `min` or `max` above 0 |
| 4 | `tests/evals.test.js` natural effects test | Workspace samples for the exact fix, no change, a wrong or extra edit, each other fixture file changed or emptied and several new paths the host reports. Tool records with a `devflow:devflow` call, none, an unrelated skill, another `devflow:` skill, an empty and a malformed synthetic record | Only the exact fix with no reported new path passes the file graders. The quiet grader fails on the entry call and passes on the rest | Pass a no-op, a changed check or a reported created path, or match another skill or no evidence |
| 5 | Two inventories and a diff check | Case names, trigger count, `git diff` of the control and trigger folders | 15 behavior names, 47 trigger cases, an empty diff | Change an existing case, grader or assertion |
| 6 | Existing eval.md tests, links test, token budget script and an offline read of the rubric examples | The edited documents | Row present, rules stated, links resolve, `eval.md` at most 4,999 tokens, each example in one class | Drop a rule, counterexample, limitation or heading, or change the When to run table or the Paid runs section |
| 7 | `sh scripts/verify.sh` and the PR checks | Reviewed head | Exit 0 locally, and green on the four required jobs and Windows Node 22 | Report an unrun check as passed |

## Contracts changed

- [Behavior eval](../../specs/eval.md#behavior-eval) in `docs/specs/eval.md` gets the exception, one table row and one
  bullet, and loses only repeated wording of at least that size.
- `docs/development.md` gets a section after the approved-eval section with the rubric, brief examples and the recording
  fields. The examples cover an actual authority gap, an answer demanded before work continues, a wait that resumed and
  completed, one bundled message against separate waits, a suggestion after completion, missing data and a no wait with
  enough evidence. They use no new model call and avoid sentences that restate when to run an eval, which an existing
  test rejects there.
- `tests/evals.test.js` and `tests/eval-builder.test.js` get the new tests and the two extended inventories.

## Preservation

The control case, the trigger cases, the other 13 behavior cases, the `env-shell` list, the When to run table and the
paid-run rules stay as they are. Existing tests stay and keep their assertions, and only their two inventories grow. A
diff of the control and trigger folders against `origin/main` is empty.
