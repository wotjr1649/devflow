# Intent: Restore the lean lines the Ponytail dispositions keep

Issue: #535

## Problem
The token-trim change (#534) dropped four lines from the core's `## Working rules`: "Honor explicit requirements; challenge only genuine conflicts.", "one clear line" with "Prefer fewer lines when equally clear.", "it is not an extra" in the test rule, and "Comment only the why.". The owner-approved capability table of [lean-ponytail-replacement](../../archive/2026-12-19-lean-ponytail-replacement/intent.md) keeps each of them: the test line names the test as not an extra because withdrawn variants lost the test area, the plain-list rewrite must keep "fewest lines when equally clear", "comment only the why" is absorbed, and "challenge only genuine conflicts" covers the useful part of Ponytail's levels. The token-trim atom map classed them as host defaults and its reviews did not check that table. Delegated implementers receive only these Working rules, so the loss reaches them too.

## Outcome
- The core's Working rules again carry every line of the v4 lean text that the Ponytail table keeps, including the v4 stop line ("When the request, with any test it needs, is done, stop; ..."), which an earlier rewrite had changed to "Stop when the request and its tests are done", next to the restraint lines added later.
- Nothing else changes.

## Affected users and systems
Every session (the core is delivered at session start) and every delegated implementer. Files: `skills/devflow/core.md`, `hooks/core.json` (generated), `tests/skills.test.js` where it pins the core text, and `docs/specs/skills.md` only if it restates the removed text.

## Constraints
- No other core, entry or stage text changes; no limit is raised (core 550, route 2,500).
- The restored wording is the v4 wording, adapted only to complete sentences where the core already uses them.

## Decisions
- Restore all four lines (owner, 2026-12-21), and the v4 stop wording, which the design review found also differs from the measured text. Proposed.
- Merge the restoration on deterministic checks and independent review, because it only returns owner-approved lines; the coding comparison against Ponytail then runs on the merged core bytes as its own study and gates the 0.24.0 release. Proposed.
- The study (owner, 2026-12-21) reuses the protocol of decision 1(A) of lean-ponytail-replacement unchanged except for the arm under test and the added tie conditions: the restored core Working rules as delivered against unchanged Ponytail 5.4.0 full; 48 pairs (four tasks, two hosts, six rounds), Claude Code with Sonnet 5.5 and Codex with Sol; stage 1 of 16 pairs, then stage 2; at most 100 model sessions. Margins, pooled across both hosts: hidden checks and new-assertion tests pass when the lower bound of the 90% paired interval for the difference stays above -0.20; tokens and production lines pass when the upper bound of the 90% ratio interval is at most 1.10; strict format passes with at most one more lean failure than Ponytail. More than one eighth of pairs excluded fails hidden checks and new-assertion tests. Futility stop after stage 1: more than one eighth of its pairs excluded, a paired point estimate of -0.20 or lower for hidden checks or new-assertion tests, or a point ratio above 1.10 for tokens or production lines. Tie conditions, also pooled and judged only at the end: hidden-check and new-assertion point estimates at least 0, and token and line point ratios at most 1.0; the verdict is "tie or better" only when every margin and tie condition holds, "not worse" when only the margins hold, and per-host results are reported without a verdict. Exact model identifiers, effort, arm hashes and the analysis code are frozen in an independently reviewed pre-registration before any paid call, and spending needs a separate approval with a ceiling. Results go to the release evidence, never to tracked claims of superiority.

## Open questions
None.

## Acceptance criteria
- AC1: The core's Working rules equal the spec text; `hooks/core.json` is regenerated from it.
- AC2: Each of the four restored lines is present, and a test pins them.
- AC3: Token budgets pass with no raised limit; the core is at most 484 tokens.
- AC4: `node --test tests/*.test.js` passes; tests change only where they pin the core text.

## Scope, exclusions, dependencies and permissions
In scope: the files above on `change/lean-restore`. Out of scope: the study itself, other skill text, releases. The core is a shared contract, so the change is consequential; it touches no trust or security control, so no audit is required.
