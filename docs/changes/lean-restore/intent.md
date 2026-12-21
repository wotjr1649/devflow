# Intent: Restore the lean lines the Ponytail dispositions keep

Issue: #535

## Problem
The token-trim change (#534) dropped four lines from the core's `## Working rules`: "Honor explicit requirements; challenge only genuine conflicts.", "one clear line" with "Prefer fewer lines when equally clear.", "it is not an extra" in the test rule, and "Comment only the why.". The owner-approved capability table of [lean-ponytail-replacement](../../archive/2026-12-19-lean-ponytail-replacement/intent.md) keeps each of them: the test line names the test as not an extra because withdrawn variants lost the test area, the plain-list rewrite must keep "fewest lines when equally clear", "comment only the why" is absorbed, and "challenge only genuine conflicts" covers the useful part of Ponytail's levels. The token-trim atom map classed them as host defaults and its reviews did not check that table. Delegated implementers receive only these Working rules, so the loss reaches them too.

## Outcome
- The core's Working rules again carry every line of the v4 lean text that the Ponytail table keeps, next to the restraint lines added later.
- Nothing else changes.

## Affected users and systems
Every session (the core is delivered at session start) and every delegated implementer. Files: `skills/devflow/core.md`, `hooks/core.json` (generated), `tests/skills.test.js` where it pins the core text, and `docs/specs/skills.md` only if it restates the removed text.

## Constraints
- No other core, entry or stage text changes; no limit is raised (core 550, route 2,500).
- The restored wording is the v4 wording, adapted only to complete sentences where the core already uses them.

## Decisions
- Restore all four lines (owner, 2026-12-21).
- Merge the restoration on deterministic checks and independent review, because it only returns owner-approved lines; the coding comparison against Ponytail then runs on the merged core bytes as its own study and gates the 0.24.0 release. Proposed.
- The study (owner, 2026-12-21): 48 pairs in two stages with stage-1 futility stop, Claude Sonnet 5.5 and Codex Sol, the v4 margins (hidden checks and new-assertion tests: 90% lower bound above -0.20; tokens and production lines: 90% upper ratio bound at most 1.10; strict format: lean at most one more failure than Ponytail) plus tie conditions (hidden-check and new-assertion point estimates at least 0; token and line point ratios at most 1.0). It needs an independently reviewed pre-registration and a separate spending approval with a ceiling. Its results go to the release evidence, never to tracked claims of superiority.

## Open questions
None.

## Acceptance criteria
- AC1: The core's Working rules equal the spec text; `hooks/core.json` is regenerated from it.
- AC2: Each of the four restored lines is present, and a test pins them.
- AC3: Token budgets pass with no raised limit; the core is at most 479 tokens.
- AC4: `node --test tests/*.test.js` passes; tests change only where they pin the core text.

## Scope, exclusions, dependencies and permissions
In scope: the files above on `change/lean-restore`. Out of scope: the study itself, other skill text, releases. The core is a shared contract, so the change is consequential; it touches no trust or security control, so no audit is required.
