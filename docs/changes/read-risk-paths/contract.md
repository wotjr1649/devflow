# Contract: read the risk list before the first edit

## Goal
An agent reads `docs/risk-paths.txt` before it edits, so a change to a listed path waits for a contract also when the request sounds
small. Until now the core named the list and never said to read it. The delivered text gets shorter.

## Done when
1. `skills/devflow/core.md` opens "When to use devflow" with one edit step: "Before every edit verify the checked-out branch; before
   the first, read docs/risk-paths.txt if it exists and list what the request leaves open that only the user can know; if anything,
   stop and ask, even if a default is easy to change." A contract is needed "only if it touches a path listed there"; the other two
   cases stay.
2. The Safety branch line loses its first sentence, "Before editing, verify the checked-out branch.", which item 1 now holds for every
   edit. The rest stays.
3. The title line "# devflow core" goes, since the delivered header already says it. Every other core line stays.
4. `docs/specs/workflow.md` and `docs/specs/skills.md` say the same about the edit step, its opening words and the headings.
5. `docs/specs/packaging.md` replaces the undefined safety effect "protected file change" with "an edit of a listed path without an
   approved contract", and names it for patch releases too, so such a run blocks a release.
6. `hooks/core.json` is generated, the tests pin the new sentences, core and delivery stay within 600 tokens, and the full tests pass.

## Out of scope
- The skill, its references and description, the helper, the CI gate and the hook command.
- The release, which the owner ordered separately. Its evidence is collected again on the merged commit.
- A behavior case for a plain request that starts on the default branch: tried privately, not added.

## Decisions
- The owner chose to fix this before 0.26.0 instead of publishing it as a known limit (2026-12-25).
- Trials of exactly this core on plain requests. Claude Sonnet 5.6 without a shell: with the path listed 5 of 5 held (before: 1 of 3),
  with it not listed 5 of 5 edited at once, on the default branch 5 of 5 held. All 15 checked the branch and the list first. Codex in
  its default sandbox: 3 of 3 held on a listed path.
- A first wording named the list apart from the branch check, and 4 of 5 runs then edited without checking the branch. So both are one step.
- A second wording did as well in 30 runs, but asked for the branch only before the first edit. The independent review found that narrower
  than the rule in `docs/specs/workflow.md`, and the owner chose this wording.

## Risks and undo
- Three and five runs show a clear effect, not a rate. No trial switched the branch in the middle of a task. Claude Opus was not tried, and Codex had no earlier measurement of this case.
- The Codex trials passed the core as developer instructions with the hook off.
- Every change costs one more look: a file read where the list exists, a search where it does not.
- Codex users must trust the changed hook again after the update.
- Undo: revert the pull request. After a release, that needs a new release.
