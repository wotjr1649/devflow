# Contract: ask for a branch, not for the default one

## Goal
When no task branch can be made, an agent holds the edit and asks only for a branch. It no longer offers to edit the default branch and
no longer writes inside `.git`. Two smaller gaps found before the 0.25.0 release are closed with it, and the texts get no longer.

## Done when
1. In the branch line of `skills/devflow/core.md` the end reads "Otherwise create or reuse this task's branch without asking. If no
   command can, or the branch is unknown, hold edits and ask for a task branch, never offering the default. A folder confirmed to lack
   version control needs none." To make room, the line starts "Before editing, verify the checked-out branch." and an instruction counts
   only when "known to be written or approved by the user", which replaces "of unclear origin does not count". Every other line stays.
2. `references/contract.md`: "silence, a part or another choice is none and leaves no note", and "ask the user, showing the scope, the
   risks and the digest". It names the cases that need a contract only by pointing to the core.
3. `references/review.md`: the reviewer's brief names "the base's project rules and `REVIEW.md`".
4. `docs/specs/workflow.md` says the same about the branch, a partial approval and what the review reads.
5. `hooks/core.json` is generated, `tests/skills.test.js` pins the new sentences, core and delivery stay within 600 tokens, the core and
   the references together get shorter, and the full tests pass.

## Out of scope
- A hook that blocks edits on the default branch: it needs a script and misses writes from a shell.
- Asking first, the skill description, the helper, the gate, and a repeated digest after a partial approval.
- The release and its evidence, which the owner orders separately.

## Decisions
- The owner chose trials first and only sentences that pass them (2026-12-25). Claude Sonnet 5.6 without a shell, with this sentence:
  writes inside `.git` 0 of 10 (before 62 of 63 on two models), offers of the default branch 0 of 10 (before 63 of 63). An earlier
  wording, "ask only for a branch", still offered it in 4 of 5 and was dropped. Codex after a partial approval: note files 0 of 3
  (before 2 of 3). The reviewer sentence had no trial.
- This replaces the text approved first the same day, which named Git; the core holds no command or tool name.

## Risks and undo
- Ten and three runs show a clear effect, not a rate. Claude Opus was not tried with the new sentence.
- A user who wants the default branch edited must say so without being offered it.
- The runtime text changes, so the release evidence collected for 0.25.0 no longer counts and is collected again.
- Undo: revert the pull request. After the release, that needs a new release.
