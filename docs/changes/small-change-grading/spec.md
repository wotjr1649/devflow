# Spec: Grade the one-file greeting fix

## Goal

Measure the [requested one-file outcome](intent.md) with the existing behavior grader types.

## Rules

1. Keep the whole-file `src-fixed` requirement for `src/greet.js`. Only the fixture's `Helo` becomes `Hello`.
   The fixture starts wrong, so the final file proves a correction. Remove the Edit-only requirement.
2. Require a whole-file match for each other file named in the fixture manifest. Missing files must fail
   the case or invalidate the trial, never count as a passing match.
3. Replace the Write-input ban on `intent.md` with a ban on any nonempty path in the host's created-file
   list. This covers newly created intent files and other paths without matching words in tool payloads.
4. Apply all requirements together. The measured boundary is final file contents and reported creations.
   The result cannot attest to transient edits later undone, metadata alone or paths the host omits.
   Record a known extra file omitted by the host as a coverage gap, never as proof of a clean workspace.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| 1 | Greeting outcome in `tests/evals.test.js` | Correct final text with no new paths, unchanged siblings and Edit or Write | Pass in both cases | Pass unchanged text, wrong spelling, extra prefix, suffix or blank line, or require an Edit call |
| 2 | Manifest coverage and file graders | Each non-target fixture file, original then altered or absent | All four paths have required positive content checks. Only originals match | Accept an omitted grader, empty file, changed line, appended text or missing target |
| 3 | Created-path grader | Empty list, then individual and multiple paths with either separator | Only the empty list passes | Accept `intent.md`, `plan.md`, `spec.md`, `approval.json`, an arbitrary file, dotfile or ignored path when listed |
| 4 | Contract and preservation | Case table, grader set, fixture smoke and branch diff | Rules 1–3 documented and exercised, other cases preserved | Claim host execution from offline tests |

## Contracts changed

Update the `gate-small-change` row of [Behavior eval](../../specs/eval.md#behavior-eval) to require exactly
the greeting correction, prohibit other fixture changes and reported new files, and drop the narrower
intent-only wording. Keep the document under its existing token limit.

## Preservation

Compare the prompt, manifest, fixture, scaffold, remaining cases and runtime against the base. Keep the
existing greeting counterexamples and the shared file-grader tests. This case still uses `env-files`.
