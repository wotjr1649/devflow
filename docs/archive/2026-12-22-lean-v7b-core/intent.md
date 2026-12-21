# Intent: Lean v7b working rules in the core

Issue: #557

## Problem
The lean v7b working rules (YAGNI with a name and definition, kept structure, validation at trust boundaries, tests only
where needed, batched reads and checks, a brief report) are the owner's redesign candidate, but adding them takes core
delivery from 525 to 581 tokens, over its 550 cap. The trigger list cannot move to the devflow description: Codex CLI
lists skills by name and location only by default, and Claude Code drops descriptions when its listing overflows.

## Outcome
The core carries the v7b working rules and keeps its trigger sentence; the core and delivery caps become 600, and
delivery fits under them. Repetition inside the new text is removed, and the test rule no longer reads as forbidding a
regression check for a defect fix.

## Affected users and systems
Every session that receives core delivery and every implementer brief, which carries the Working rules verbatim.
Files: `skills/devflow/core.md`, the generated `hooks/core.json`, `docs/specs/skills.md`,
`tests/devflow-token-budget.cjs`, `tests/skills.test.js`.

## Constraints
- The core headings, the trigger sentence, the consequential-change definition, the routine-edit exemption, the Safety
  bullets and the phrase "keep every gate, approval and required check" stay word for word.
- Only the core and delivery caps change; every other cap stays.

## Decisions
Owner, single-select UI, 2026-12-22:
- Keep the trigger sentence as it is and raise the core and delivery caps to 600 (the first choice, the 550 cap with the
  trigger pointing to the description, was withdrawn after the adversarial review showed that hosts may omit
  descriptions). No source found shows a 50-token difference in an always-on block to matter; the count and clarity of
  distinct rules does, and risk32v6 measures the new rules.
- Trim v7b's "name skipped ones in one line" (the closing rule already says to mention other improvements) and shorten
  the opening line.
- Merge first; before 0.24.0 run risk32v6 on main and remove in a follow-up any v7b rule that shows no effect. The paid
  run's limit is approved separately before it starts.
- Review fix: "Renames, wiring and config need none. Add no other tests" becomes "need no new test unless they fix a
  defect. Add no unrelated tests", so a defect fix keeps its failing-then-passing check.
- The Codex pane reviews these documents adversarially before approval and reviews the diff.

## Open questions
None.

## Acceptance criteria
1. `skills/devflow/core.md` matches the plan's contract text; `hooks/core.json` is regenerated from it.
2. `node tests/devflow-token-budget.cjs` reports core and delivery within 600; `node --test tests/*.test.js` passes.
3. The pinned Working rules list in `tests/skills.test.js` equals the new rules; no other assertion is weakened.

## Scope, exclusions, dependencies and permissions
Out of scope: the measurements, the trigger sentence, stage files, entry, references and the release. Pushing and
opening the pull request follow approval.

## Risks
A larger always-on block costs every session about 51 more tokens. Reverting is restoring the old core, regenerating the
hook and the caps, in one commit.
