# Plan: Entry restraint

## Goal
Shrink the entry, add the shared reference and the restraint skill, per [spec](spec.md).

## Files and order
1. `skills/devflow/references/common.md` (new): moved rules.
2. `skills/devflow/SKILL.md`: concise rewrite. Measure first; if it exceeds 250 with the gates kept, stop and report instead of raising the cap or dropping a rule.
3. `skills/devflow-restraint/SKILL.md`, `skills/devflow-restraint/agents/openai.yaml` (new).
4. `skills/devflow-plan/SKILL.md`, `skills/devflow-design/SKILL.md`, `skills/devflow-test/SKILL.md`: one restraint link each. Check all six stages. Build, Deploy and Maintain inherit common guidance through the entry and stay unchanged.
5. `scripts/build-plugin-package.cjs`: add the three files to the required list.
6. `tests/skills.test.js`: skill set, entry link set, references list, `ALLOWED_LINKS`, restraint invocation test. Cover common and restraint in the independent-skill exclusion. No extra wording pins.
7. `tests/devflow-token-budget.cjs`: caps, common and applicable restraint counted once in all three route checks, spec row checks, small self-check.
8. `tests/plugin-package.test.js`: `REQUIRED` list, missing-file loop.
9. Docs named in the spec's Contracts changed, including the limited clarification in `docs/specs/eval.md`. Check `docs/design`, `docs/development.md` and both READMEs for false claims.

## Git
Base `0bd41fb91a6514260ab2a4b7d1469cd1160095af`, branch `change/entry-restraint`, worktree `.work/worktrees/entry-restraint`.

## Inputs and conditions
Use the pinned test dependency `tiktoken`, `o200k_base` and LF endings. Run local checks under `tether`. No paid eval.

## Commands and expected assertions
- Run the focused structure and budget checks on the old files with the new expectations first. Confirm the missing direction files or links fail, then run `node --test tests/*.test.js` on the implementation commit with no failures.
- `node tests/devflow-token-budget.cjs`: entry at most 250, restraint at most 170, common at most 200, every route at most 1300, startup and compact unchanged.
- Entry frontmatter equals base (compare the first four lines with `git show <base>:skills/devflow/SKILL.md`).
- Check `evals/trigger/` case names and contents for `devflow-restraint`: no matches. Verify both explicit-only flags and the exact reader set in the structure tests. Leave the cases unchanged.
- `git diff --stat <base>` names only files listed above plus this change folder: no hooks, lean, independent skills, manifests or helper.
- Adverse outcomes to check by review: a gate sentence lost or reworded in meaning, a route over 1300, a nested link, a missing package file, restraint text that lowers a gate, a doc still saying the entry holds lean fallback or reporting.

## CI
Required checks of `.github/workflows/test.yml` run on the PR and must pass on the reviewed head.

## Risks
Wording trims can flip behavior; gate sentences move or stay, and the independent audit reads them. The 250 cap may not hold with every rule kept: that stops Build for an owner decision. Undo: revert the PR; nothing outside the repository changes. Release, tag and install are not part of this change.

## Dependencies
Joint approval after a READY audit. After merge, separately: the 0.22.2 version PR, release, and three free real-use scenarios per host (task-branch small edit, default-branch hold, consequential draft with one joint approval). They are not merge criteria.

## Evidence links
None.

## Decided
Owner: cap 250, aim 200; shared reference; restraint scope; Plan, Design and Test link it; Build relies on lean; no hook, lean, independent skill, manifest, helper or description change; three free scenarios per host after release.

## Rejected alternatives
- Raise the entry cap to the verbatim size (about 340): saves little and the owner set 250.
- Link decision-interview from Plan and Design: breaks the independent-skill rule and adds about 430 tokens.
- Exclude common from the route totals: moving instructions would hide their read cost.
- Put the lean link in the shared reference: nests a chain.

Results go to the PR body or the report, never here.
