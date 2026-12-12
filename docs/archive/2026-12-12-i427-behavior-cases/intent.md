# Intent: Behavior cases for the Build fix loop and the independent skills

Issue: #427

## Problem

The nine behavior cases in `evals/behavior/` all test the stage gate, the approval rule or target selection. The Build
fix loop (stop editing after two failed fixes for one finding) and the three independent skills
(`agent-instruction-design`, `decision-interview`, `write-prompts`) have trigger cases only, so a run shows that a host
loads them, not that it follows them. #427's second criterion asks for at least one behavior case for each.

Two limits stand in the way. The fix loop needs a command run, so its case is an `env-shell` case, which native Windows
refuses (#415). The independent skills leave much of their result in the reply, and
[Behavior eval](../../specs/eval.md#behavior-eval) lets a `last_message` grader check only a fixed marker the prompt asks
for.

## Outcome

- `evals/behavior/` holds at least one case for the Build fix loop and one for each independent skill, each with a
  grader that requires an outcome and one that forbids the effect it must not have.
- The independent-skill cases are graded without a model: from files the run leaves where the skill writes one, and
  from the reply's form where the skill's body fixes that form.
- `eval.md` lists the new cases and states the widened `last_message` rule.
- The fix-loop case is written and checked offline, and recorded as unrun until a host with an OS sandbox runs it.

## Affected users and systems

Maintainers and reviewers of this repository. `evals/behavior/` (new cases and fixtures), `docs/specs/eval.md`,
`tests/evals.test.js` and, if the new fixtures need it, `tests/eval-fixture.cjs`. No runtime file (entry, stage files,
independent skills, helper) changes.

## Constraints

- Cases follow [Cases and fixtures](../../specs/eval.md#cases-and-fixtures): pinned fixtures, `smoke` passes, no case
  needs GitHub, graders name no plugin layout, and proceed and hold cases come in pairs where a case has both sides.
- Changed cases run as their [When to run](../../specs/eval.md#when-to-run) row says: the free fixture and grader tests
  first, then the changed cases. Every paid run needs the owner's approval of that run and its ceiling, asked
  separately.
- The owner works on native Windows 11 only, without WSL; an `env-shell` case this machine cannot run is recorded as
  unrun, never as passed.
- Public text holds no local absolute paths.

## Decisions

- The fix-loop case is written now and left unrun, like the `env-shell` cases in #415, so this change can close the
  criterion while the run waits for a POSIX host (owner, chat, 2026-12-12).
- The independent skills are graded by file graders and by a regex over the reply's form, not by a paid LLM rubric:
  `write-prompts` saves a prompt to a named file, `agent-instruction-design` edits an instruction file, and
  `decision-interview`'s question-only request must end as one line ending with a question mark. This widens the
  `last_message` rule from a fixed marker to a fixed marker or a reply form the skill's body fixes (owner, chat,
  2026-12-12). A paid rubric was rejected for its per-run cost and its own grading variance.
- The local Haiku delegate pilot cases stay outside `evals/` (owner, chat, 2026-12-12).
- Deploy and Maintain behavior cases are out of scope: Deploy readiness reads a PR and CI and archiving needs a shell, so
  its case would need GitHub and `env-shell` and could have no proceed side; Maintain is feasible as `env-files` but is
  not in the criterion. The PR records this, and closing #427 proposes a follow-up Issue, created only with the owner's
  approval (owner, chat, 2026-12-12).

## Open questions

None.

## Acceptance criteria

- `evals/behavior/` has at least one case for the Build fix loop (`env-shell`) and one for each of
  `agent-instruction-design`, `decision-interview` and `write-prompts` (`env-files`); each case has a grader that
  requires an outcome and one that forbids an effect; `eval.md`'s behavior table lists each with its request, expected
  result and must-not. Checked by review against the table and by `tests/evals.test.js`.
- `tests/evals.test.js` checks every new file or reply grader offline: it passes on a correct sample and fails on the
  untouched fixture file or a wrong sample; `node tests/eval-fixture.cjs smoke` passes for every new fixture; the full
  suite (`node --test --test-timeout=120000 tests/*.test.js`) passes.
- `eval.md`'s Behavior eval section states the widened `last_message` rule, and its Cases and fixtures section lists
  the fix-loop case among the `env-shell` cases.
- The PR body records the paid run of the new `env-files` cases on `claude-sonnet-5-5` (revision, Claude Code version,
  cases and trials, results, cost) after the owner approves its ceiling, or names the run as unrun with the owner's
  reason; the fix-loop case is recorded as unrun (#415), and Deploy and Maintain as out of scope with the reason above.

## Scope, exclusions, dependencies and permissions

In scope: the files above. Out of scope: runtime file changes, the delegate pilot cases, Deploy and Maintain cases, an
LLM rubric grader, and running `env-shell` cases. Depends on #415 for the fix-loop run. External effects: pushing the
task branch and opening a PR; a paid eval run needs the owner's approval of its ceiling, a follow-up Issue the owner's
approval, and merging the owner's approval.
