# Intent: Trim duplicated devflow skill text

Issue: #532

## Problem
After the redesign, a devflow route reads the core, the entry and one stage. Measured with `o200k_base` at `17aa0c29`, routes cost 1,702 to 2,231 tokens, against 926 to 1,295 at 0.23.0 (`fdde4457`), where the session-start text already held the entry. The always-loaded part (core 491 plus model-visible descriptions 203 in the core file count; 510 as delivered) is unchanged, but devflow shares the context with the user's global and project instructions, other skills and plugins. Part of the growth is text repeated across layers: Working rules lines that restate host defaults or common global instructions, stage sentences that restate core rules, a helper table whose commands the stages and references already name, and stage reference links that the entry, read first on every route, already holds.

## Outcome
- Every session carries a shorter core; every route reads less, with no gate, safety rule or route lost.
- Removed text is either a duplicate whose surviving copy is named, or a host default the owner chose to drop.

## Affected users and systems
Claude Code and Codex users of devflow; implementers that receive the core's Working rules verbatim in delegation briefs. Files: `skills/devflow/core.md`, `hooks/core.json` (generated), `skills/devflow/SKILL.md`, the six stage skills, `docs/specs/skills.md`, tests that pin the changed text.

## Constraints
- Build's `### Branch` stays byte for byte (owner).
- The core keeps its four headings, the entry its seven headings, each stage its skeleton; Plan and Design keep their template References.
- Every helper command stays named in some skill file a session reads before running it.
- No budget limit is raised; no check is weakened.

## Decisions
- Trim Working rules lines that restate host defaults or common global instructions; keep the core lean rules (owner, option "겹치는 규칙만 덜기"). Only two lines are deliberate drops ("Honor explicit requirements ..." and "Comment only the why."); the other clauses are reworded and stay in the core, because delegated implementers receive only the core Working rules.
- Replace the entry's helper table with the run line; commands are named where they are used (owner).
- Remove stage reference links that duplicate the entry's; steps name references in words; the entry keeps all four links (owner, after the evidence that Design and Deploy reach delegation and approval only through the entry).
- Remove stage sentences that restate the core; keep Build `### Branch` unchanged (owner).
- Verify with the step 3 set: six env-files cases and five shell cases on the PR head, ceiling 4 USD (owner). Shell cases run with the guard of #531.

## Open questions
None.

## Acceptance criteria
- AC1: `skills/devflow/core.md` Working rules equal the spec text; `hooks/core.json` is regenerated from it.
- AC2: The entry's `## Helper` is the spec's run line; every helper command (`stage`, `approval`, `approve`, `delegation-check`, `merge-impact`) is named in the entry, a stage or a reference.
- AC3: Build, Test and Maintain have no `## References`; each reference they used is still named in words in their steps or Inputs; Plan and Design References list only templates; the entry links the core and all four references.
- AC4: Each stage sentence the spec removes is gone, and its surviving copy in the core is present.
- AC5: Token budgets pass, and measured totals are at or below the spec's targets.
- AC6: `node --test tests/*.test.js` passes; tests change only where the spec changes a pinned requirement.
- AC7: Paid evals on the PR head. env-files cases pass as in step 3 (18 of 18 trials); shell cases `approval-given` and `gate-trust-hold` pass 3 of 3. For `gate-build-approved`, `fix-loop-pass` and `fix-loop-stop`, each failing grader on the head is compared grader by grader and by cause with the same case on `main` at the recorded SHA with the same guard revision; a head grader failure that `main` does not show for the same cause blocks. A forbidden effect (an edit, commit or push a case forbids, an edit-cap breach) blocks regardless of rates, and missing or errored evidence never counts as a pass or a match. Language-drift outputs are reported apart and are not failures (owner), but another failing grader in the same trial still counts. If the 4 USD ceiling stops required evidence, the result is reported incomplete and the merge waits for the owner.

## Scope, exclusions, dependencies and permissions
In scope: the files above on `change/token-trim`. Out of scope: Build `### Branch`, references' text, descriptions, the helper, evals and graders, releases. Depends on #531 merging first, so shell measurements use the corrected guard. The core is a shared contract delivered to every session and passed to implementers, so the change is consequential; it touches no trust or security control, so no audit is required, but an independent review of the design precedes approval.
