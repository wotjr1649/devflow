# Intent: Restore the measured core Working rules

Issue: #557

## Problem
The lean v7b Working rules (#558) were measured against the Ponytail 5.4.0 instruction in the pre-registered study
risk32v6 (96 sessions, 48 pairs, both hosts). The result is NOT MET: blind-judged new-test delivery in the risky tasks
was lean-only 2 against Ponytail-only 5 pairs, a 90% lower bound of -0.24 below the -0.20 margin, all on Claude Code.
Neither targeted effect appeared: no difference in unneeded tests (config 8 of 8 added an assertion in both arms,
rename 0 in both) and no gain in test delivery. The Working rules before #558 are the text that risk32v5 found not
worse than Ponytail.

## Outcome
The core Working rules are again the text risk32v5 measured; nothing else in the core changes.

## Affected users and systems
`skills/devflow/core.md` (Working rules), `hooks/core.json` (generated), `tests/skills.test.js` (the pinned rule
list, survivors and kept phrases).

## Constraints
- The Working rules section equals that of the commit before #558; trimmed as the hook generator trims, it is
  byte-identical to the measured arm text of risk32v5.
- The opening line, the trigger sentence, Safety, the 600 cap and the token tests stay as they are.

## Decisions
Owner, single-select UI, 2026-12-22: restore the pre-v7b Working rules (not keep v7b with only the test sentence
replaced, not keep v7b), keeping the cap at 600.

## Open questions
None.

## Acceptance criteria
1. The Working rules section of `skills/devflow/core.md` equals that of the commit before #558; `hooks/core.json` is
   regenerated and its test passes.
2. `tests/skills.test.js` pins that list again, with the survivors and kept phrases of that version.
3. `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs` pass.

## Scope, exclusions, dependencies and permissions
Out of scope: the release, other core sections, routing. Pushing and opening the pull request follow approval.

## Risks
The core hash changes, so test profiles and installed copies need reinstalling before the next delivery check.
