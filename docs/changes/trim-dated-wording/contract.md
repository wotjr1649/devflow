# Contract: working rules without dated lines, and every requested case handled

## Goal
People who use devflow get small changes that still cover every case they asked for. A review of a document-only pull request
selects devflow, and the instructions no longer spend text on an older folder format.

## Done when
1. In `skills/devflow/core.md` only these Working rules change. Every other line stays word for word.
   - "- Comment only the why." goes.
   - The design rule reads "- Choose the smallest design that fully meets the criteria. Reuse project code, the standard library or
     platform and installed dependencies before writing new code."
   - The preservation rule starts with a new sentence: "- Handle every case the request names. Preserve edge cases, conventions, ...".

   Check: `tests/skills.test.js` pins the new list and fails on the old wording first.
2. In the description in `skills/devflow/SKILL.md`, "reviewing code changes" becomes "reviewing changes". Nothing else in that file
   changes. Check: the same test, changed first.
3. `references/contract.md` loses "Support `intent.md`." and `references/deploy.md` loses "or archives a legacy folder unchanged at
   `docs/archive/<YYYY-MM-DD>-<id>/`". Check: a new assertion that no devflow instruction names either, failing first.
4. The helper and the gate still accept older folders, with their tests unchanged. The workflow and checks specs and README keep
   describing them. Check: `tests/devflow-check.test.js`, `tests/devflow-gate.test.js` and the diff.
5. `hooks/core.json` is generated from the core. No limit changes, and core, entry, contract and deploy each end smaller.
   Check: `tests/core-hook.test.js`, the token budget and the full gate.

## Out of scope
- Asking before the first edit, branch, approval, review, merge and deployment rules, and the number of tests and reviews.
- Removing support for older folders from the helper or the gate.
- Known false positives on unit conversion and terms, and repeated core reads in Codex.
- Model runs, a version change, a release and host updates.

## Decisions
- The owner chose all five changes without a paid comparison (2026-12-30), on the assumption that no project still has an
  unfinished older folder. Other projects were not searched.
- The comment rule was restored by the owner on 2026-12-21 from an approved comparison table, not from a measurement. This reverses
  that. "Conventions" in the preservation rule covers comment style, and current vendor guidance is to match the surrounding code.
- The new sentence answers a comparison of 0.24.0 with no plugin. devflow added 26% fewer production lines, but blind readers
  counted 0.95 missed cases per change against 0.29. Real defects in normal use were close, 10 against 9. The working rules were
  never measured alone.
- Specs and README keep the older format because the tools still accept it (proposed).

## Risks and undo
- No run shows that the new wording improves results. The pull request reports its effect as unverified.
- Handling every named case can add code. "Smallest design" and "no speculative features" still limit it.
- The wider review wording may select devflow where no review was asked for. The cost is an unneeded read.
- Someone who does have an unfinished older folder gets no closing step from the skill and has to read the workflow spec.
- After a release, Codex asks for trust again. Until then the core does not arrive and Codex may block every patch.
- Undo by reverting the commits. After a release that needs a new release. Nothing is irreversible.
