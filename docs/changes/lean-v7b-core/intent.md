# Intent: Lean v7b working rules in the core within its cap

Issue: #557

## Problem
The lean v7b working rules (YAGNI with a name and definition, kept structure, validation at trust boundaries, tests only
where needed, batched reads and checks, a brief report) are the owner's redesign candidate, but adding them takes core
delivery from 525 to 581 of its 550-token cap. The core also repeats text already loaded elsewhere: its trigger list
nearly restates the devflow description, which every session preloads, and v7b's "name skipped ones in one line"
repeats the closing rule's "mention other improvements".

## Outcome
The core carries the v7b working rules, minus that repeated phrase, and the trigger sentence points to the devflow
description; delivery stays within 550. Everything else in the core keeps its meaning.

## Affected users and systems
Every session that receives core delivery and every implementer brief, which carries the Working rules verbatim.
Files: `skills/devflow/core.md`, the generated `hooks/core.json`, `docs/specs/workflow.md`, `tests/skills.test.js`.

## Constraints
- The core cap, its headings, its Safety bullets and the phrase "keep every gate, approval and required check" stay.
- The consequential-change definition and the routine-edit exemption stay word for word.

## Decisions
Owner, single-select UI, 2026-12-22:
- Keep the 550 cap; make room by removing the three repetitions above and shortening the opening line.
- Merge first; before 0.24.0 run risk32v6 and the trigger routing check on main, and remove in a follow-up any v7b rule
  that shows no effect. The paid run's limit is approved separately before it starts.
- The Codex pane gives an adversarial review of these documents before approval and reviews the diff.

## Open questions
None.

## Acceptance criteria
1. `skills/devflow/core.md` matches the plan's contract text; `hooks/core.json` is regenerated from it.
2. `node tests/devflow-token-budget.cjs` reports core delivery at or under 550; `node --test tests/*.test.js` passes.
3. The pinned Working rules list in `tests/skills.test.js` equals the new rules; no other assertion is weakened.

## Scope, exclusions, dependencies and permissions
Out of scope: the measurements themselves, stage files, entry, references and the release. Pushing and opening the
pull request follow approval.

## Risks
The routing spec records that descriptions alone failed to route; a core that points to the description instead of
listing triggers may load devflow less often. The pre-release routing check decides; reverting the sentence is one line.
