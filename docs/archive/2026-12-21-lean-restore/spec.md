# Spec: Restore the lean lines the Ponytail dispositions keep

## Goal
Return the four lines to the core ([intent](intent.md)).

## Rules
1. **Core.** Replace `## Working rules` of `skills/devflow/core.md` with exactly:

```text
## Working rules
- Honor explicit requirements; challenge only genuine conflicts.
- Add no speculative features, options, wrappers, abstractions or dependencies.
- Choose the smallest design that meets the criteria: the first option that fully works among project code, the standard library or platform, installed dependencies, one clear line, then minimal readable code. Prefer fewer lines when equally clear.
- Prefer deletion; merge only equivalent paths.
- Make the minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code.
- Give new nontrivial logic (a branch, loop, parser, money or security code) one small test or assert self-check; it is not an extra.
- Comment only the why.
- Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data.
- Resolve technical facts from evidence and state low-risk assumptions. Never infer business rules or authority from code; leave owner decisions to the user.
- Ask once per open material decision, grouping independent choices, with the recommended option first and each outcome explained. Reopen a settled choice only on new evidence or the user's request.
- Check changed behavior and credible failure modes, reuse only matching evidence, recheck after changes, and keep every gate, approval and required check.
- When the request, with any test it needs, is done, stop; mention other improvements instead of making them.
```

   The rest of the core is unchanged. Regenerate `hooks/core.json` with `scripts/build-core-hook.cjs`.

| Restored line | v4 source | Ponytail table row |
|---|---|---|
| "Honor explicit requirements; challenge only genuine conflicts." | first line | Levels: "challenge only genuine conflicts" covers the useful part |
| "one clear line" and "Prefer fewer lines when equally clear." | option ladder, "Fewest lines when equally clear." | Shortest working diff: the rewrite must keep it |
| "; it is not an extra." | test line, "which is not an extra." | Test rule: the test is named as not an extra |
| "Comment only the why." | same | Comment only the why: absorb |
| "When the request, with any test it needs, is done, stop; ..." (replaces "Stop when the request and its tests are done; ...") | stop line, same words | Test rule: the stop wording does not presume a test for a trivial change (decision 3 of that intent) |

2. **Tests.** Update the assertions that pin the core text to rule 1, and assert each restored line and the v4 stop line.

## Targets
Core at most 484 tokens (o200k_base, whole file); each route grows by at most 38 tokens and stays within 2,500.

## Acceptance criteria and assertions
| Criterion | Test | Expected | Must not |
|---|---|---|---|
| AC1 | skills and core-hook tests | Working rules equal rule 1; hook regenerated | other core text changed |
| AC2 | skills test | the four lines present | a line missing |
| AC3 | token budget | core <= 484; limits unchanged | a raised limit |
| AC4 | `node --test tests/*.test.js` | pass | a weakened check |

## Contracts changed
None beyond the core text; `docs/specs/skills.md` already says the Working rules hold the lean coding rules.

## Preservation
Everything outside the core's Working rules.
