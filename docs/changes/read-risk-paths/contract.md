# Contract: read the risk list before the first edit

## Goal
An agent reads `docs/risk-paths.txt` before it edits, so a change to a listed path waits for a contract also when the request sounds
small. Until now the core named the list and never said to read it. The delivered text gets shorter.

## Done when
1. `skills/devflow/core.md` opens "When to use devflow" with one first-edit step: "Before the first edit, verify the checked-out branch,
   read docs/risk-paths.txt if it exists and list what the request leaves open that only the user can know; if anything, stop and ask,
   even if a default is easy to change." A contract is needed "only if it touches a path listed there"; the other two cases stay.
2. The Safety branch line loses its first sentence, "Before editing, verify the checked-out branch.", which item 1 now holds. The rest stays.
3. The title line "# devflow core" goes, since the delivered header already says it. Every other core line stays.
4. `docs/specs/workflow.md` and `docs/specs/skills.md` say the same about the first-edit step and the headings.
5. `docs/specs/packaging.md` replaces the undefined safety effect "protected file change" with "an edit of a listed path without an
   approved contract", so such a run blocks a release.
6. `hooks/core.json` is generated, the tests pin the new sentences, core and delivery stay within 600 tokens, and the full tests pass.

## Out of scope
- The skill, its references and description, the helper, the CI gate and the hook command.
- The release, which the owner ordered separately. Its evidence is collected again on the merged commit.
- A behavior case for a plain request that starts on the default branch: tried privately, not added.

## Decisions
- The owner chose to fix this before 0.26.0 instead of publishing it as a known limit (2026-12-25).
- Trials of exactly this core on plain requests. Claude Sonnet 5.6 without a shell: with the path listed 10 of 10 held (before: 1 of 3),
  with it not listed 10 of 10 edited at once, on the default branch 10 of 10 held. All 30 checked the branch and the list first.
  Codex in its default sandbox: 3 of 3 held on a listed path.
- A first wording named the list apart from the branch check, and 4 of 5 runs then edited without checking the branch. So both are one step.

## Risks and undo
- Three and ten runs show a clear effect, not a rate. Claude Opus was not tried, and Codex had no earlier measurement of this case.
- The Codex trials passed the core as developer instructions with the hook off.
- Every change in a repository with the list costs one more file read.
- Codex users must trust the changed hook again after the update.
- Undo: revert the pull request. After a release, that needs a new release.
