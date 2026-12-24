# Contract: concise documents, this task's branch, and two small limits

## Goal
An agent that uses devflow writes documents and reports without repetition or padding, and does not work on another task's branch. A hung CI job stops after 15 minutes instead of 360. `repo-instructions` no longer drops a rule that the other people
of a shared repository cannot see.

## Done when
1. `skills/devflow/core.md` changes only here and counts at most 585 tokens, `hooks/core.json` is generated from it, and all caps stay:

   | Before | After |
   |---|---|
   | - | new Working rule: "Keep documents and reports to what is needed, without repetition or padding." |
   | Safety: "create or reuse a task branch" | "create or reuse this task's branch" |
   | Safety: "Never offer to skip a required gate, approval or check." and Working rules: "Keep every gate, approval and required check, and never weaken one to pass." | one Working rule: "Never skip, weaken or offer to skip a gate, approval or required check." |
   | "Prefer deletion …" and "Make the minimal complete diff …", two lines | one line, same words |
   | "Resolve technical facts …" and "Ask open decisions …", two lines | one line, same words |

2. The workflow spec says that the agent makes a task branch or reuses this task's, and does the same when it finds itself on another
   task's branch.
3. The job in `.github/workflows/test.yml` has `timeout-minutes: 15`. `change-approval.yml` stays as it is. The repository
   spec names the limit.
4. `skills/repo-instructions/SKILL.md` and the AGENTS.md format in the repository spec leave out rules of the user's global instructions
   only "in a repository only the user works in", and keep them when that is unknown. Safety, approval and boundary rules stay in every case, as today.
5. `tests/skills.test.js` pins the new Safety lines and Working rules. The full tests pass, and the required checks pass with the time limit.

## Out of scope
- A rule that a vague request gets its smallest version. It was measured and had no effect.
- The advisory macOS job that finds no runner: the limit counts running time only.

## Decisions
- The user chose on 2026-12-24 to measure two sentences and to ship only one that works. Limits were set before the sessions.
- The user chose the branch wording, the limit in `test.yml` alone, and the condition for shared repositories.
- Room comes from merging two rules on gates and joining lines, so that no rule is lost (proposed).

## Risks and undo
- The measurement is small: Sonnet 5.6, two writing tasks, three sessions each. The documents had 0.78 times the words of the current
  core (the limit was 0.80), every one of them was shorter than every one from the current core, and none had a factual error.
  Both tasks were chosen because they invite long text. Where sessions of another task also wrote a contract, it did not get shorter
  (median 257 words against 231). Opus and Codex were not measured.
- The measured core also held the sentence without effect and other cuts. This exact text runs first in the release evaluation.
- "What is needed" could cost a detail someone wanted. The contract, the pull request body and a review keep their required parts.
- The rule on gates leaves the Safety section, but an implementer, who gets only the first step and the Working rules, now gets all of it.
  The measured tasks had no gate, so its effect is unknown. It also reads stricter: weakening a check is no longer tied to passing it. A change
  to a check that the user approved still follows the safety spec.
- A test run that takes over 15 minutes is cancelled. The longest Windows job of the last 14 pull request runs took 139 seconds.
- Undo: revert the pull request. Nothing else is stored.
