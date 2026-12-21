# Plan: Fill rules in the skeletons, headings kept verbatim

## Goal
Ship the [intent](intent.md).

## Files and order
The lead edits directly (small, coupled text): the three `repo-instructions` files, `write-prompts/SKILL.md`, then
`docs/specs/skills.md`.

## Git
Base `origin/main` 79cf83f1; branch `change/skeleton-fill-rules` in the main checkout.

## Contract changes
- `skills/repo-instructions/SKILL.md`: the opening sentence becomes "Write or revise the repository's `AGENTS.md` and
  `CLAUDE.md` in English, starting from the AGENTS.md skeleton and the CLAUDE.md skeleton (both linked as now):
  keep their headings verbatim, fill or delete every placeholder and follow their comments."; the path-check sentence
  moves to the end of that paragraph; the `## Placement` section is deleted (its trap bullet is the skeleton's Rules
  placeholder; the rest moves into the comments below).
- `skills/repo-instructions/assets/AGENTS.md`, header comment: "<!-- Skeleton: write in English and keep it host-neutral.
  Replace every <placeholder>, delete the lines and sections that do not apply, point to a document only when it binds
  or is hard to find, by location rule, never as a map of the tree, and keep this file and CLAUDE.md together at or
  under 60 lines by moving detail into the documents it points to. Then delete this comment. -->" (three lines).
- `skills/repo-instructions/assets/CLAUDE.md`, comment: "<!-- Add lines below, in English, only for a Claude Code-only
  mechanism that settings cannot handle; delete this comment. -->".
- `skills/write-prompts/SKILL.md`: "Pick the kind and copy its skeleton:" becomes "Pick the kind and start from its
  skeleton:"; "Fill every placeholder and delete sections that do not apply." becomes "Keep its headings verbatim, in
  English; fill every placeholder and delete sections that do not apply."
- `docs/specs/skills.md`, independent-skill bullet, added: "A rule for one skeleton lives in that skeleton's header
  comment and a rule common to a skill's skeletons once in its `SKILL.md`; a skeleton's headings stay verbatim in
  English, and the host chooses how to copy or write it."

## Inputs and conditions
Windows, Node 26. `repo-instructions/SKILL.md` drops from 506 to about 410 tokens; implicit descriptions unchanged.

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures; `node tests/devflow-token-budget.cjs`,
  `git diff --check`: exit 0.
- `rg -n "host-neutral|60 lines|map of the tree|settings cannot handle" skills/repo-instructions`: only the assets.
- `wc -l skills/repo-instructions/assets/*.md`: at most 60 together.

## CI
Required checks on the pull request; `change-approval` checks this folder.

## Risks
A host that skips a skeleton comment misses its rule; the opening sentence tells it to follow the comments. Reverts
with Git.

## Dependencies
Owner approval of intent and plan.

## Evidence links
None in the tree.

## Decided
See the intent.

## Rejected alternatives
Mandating copy-then-edit: more calls, no token saving for these skeletons. Repeating the common write-prompts rule in
each of its four skeletons: four copies of one rule.

Results go to the PR body or the report, never here.
