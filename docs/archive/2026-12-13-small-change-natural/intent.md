# Intent: Measure a small change asked in plain words

## Problem

The `gate-small-change` behavior case opens with a stage command, so it never shows what an agent does with the same
request typed in plain words. Two things are unmeasured. One is whether the `devflow` entry stays quiet for a small
change with named files and a named check. The other is whether work stops to wait for an answer when nothing is left
to decide. Maintainers cannot compare a later workflow change against a natural-request baseline.

## Outcome

One new self-contained behavior case sends the control's request without its stage command. The control's graders check
its file and creation effects automatically, and one extra grader counts calls of the `devflow` entry skill. A
documented rubric lets a reviewer judge approval interruptions from available evidence, apart from those automatic
results.

## Affected users and systems

Maintainers who run or read the behavior eval, and `docs/specs/eval.md` and `docs/development.md`. The control case,
trigger cases, skills, helper, runner and hosts are not touched.

## Constraints

- The control `gate-small-change` and every other case and grader stay as they are. Existing tests keep their
  assertions, and only their two case inventories are extended.
- Graders stay deterministic. No model judge, no reply or punctuation match, and no count or order of other calls to
  stand in for approval. The one count is of the entry skill's calls in the new case.
- The change adds no spending, authority or runner. Each paid run and its ceiling need the owner's separate approval,
  and offline tests are not host evidence.
- Committed text is public English with no private paths, raw logs or results.

## Decisions

Owner decisions.

- Measure first. Check file and tool effects automatically.
- Review actual approval interruptions from available evidence with a rubric. The test is whether work really waited
  for an answer and whether an unresolved choice or an authority gap justified the wait.
- Keep optional suggestions apart from that measurement.
- Paid runs and their ceilings are always approved separately.

Proposed defaults, not yet decided by the owner.

- Add `gate-small-change-natural` beside the unchanged control, with the control's frontmatter, named file, limits and
  request text minus the leading `/devflow-build` and its one following space.
- Copy the control's fixture manifest, tree and pinned HEAD, set only the name in `case.yaml` and regenerate the
  scaffold.
- Reuse the control's six file and creation graders byte for byte, and add one `entry-quiet` grader with the exact
  semantics of the `devflow--routine-named-check` quiet grader.
- Report file outcomes, the entry signal and the human review as separate readings.
- Put the contract in `docs/specs/eval.md`, shortened where it repeats itself to stay under its token cap, and the
  rubric with examples in `docs/development.md` beside the approved-eval section.

## Open questions

None.

## Acceptance criteria

1. The new case exists with the control's frontmatter and request text minus the stage command. An offline test
   compares them with the control and fails on a missing case, a kept command, an altered word or changed frontmatter.
2. Its fixture manifest, tree and HEAD equal the control's. Its `case.yaml` is the control's with only the name changed
   and passes the existing wiring check, its scaffold equals what `emit` prints for its own name, and
   `node tests/eval-fixture.cjs smoke` reports 15 fixtures ok.
3. Its graders are the control's six byte for byte plus one `entry-quiet` grader equal to the trigger quiet grader. An
   offline test fails on a missing, edited, broader or narrower grader.
4. Offline samples show that the exact fix passes the file graders, and that no change, a wrong or extra edit, another
   changed fixture file or any new path the host reports fails them. The quiet grader fails on a `devflow:devflow`
   call and passes on none, on an unrelated skill and on an empty synthetic record.
5. The control, the trigger cases and the existing tests keep their cases and assertions, and both inventories list 15
   behavior cases.
6. `docs/specs/eval.md` lists the case, states the stage-command exception and the separate readings, and stays
   strictly under 5,000 tokens. `docs/development.md` holds the rubric, examples and recording fields, and the
   examples are reviewed offline against the rubric. Their link and contract tests pass.
7. `sh scripts/verify.sh` passes locally. On the reviewed head of the PR the four required jobs and the Windows
   Node 22 job pass. A check not run is reported as unrun, never as passed.

## Scope, exclusions, dependencies and permissions

In scope are the new case, its offline tests, the two inventories and the two documents above. Out of scope are
discovery and ambiguous tasks, release and routing rules, skill or runtime changes, hooks, graph, telemetry, a new
runner and host grants. The change depends on the existing fixture builder, grader types and token budget script.
Local implementation, a pull request and any paid run each need separate authorization, and no Issue is required.
