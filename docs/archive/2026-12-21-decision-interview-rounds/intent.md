# Intent: Interview in rounds and call the interview from Plan and Design

Issue: #547

## Problem
A baseline on main (777b541d) found that Plan and Design never call `decision-interview` when owner decisions stay
open (0 of 6), the interview asks one question per turn, and an interactive Claude Code session used its question tool
in 3 of 5 runs because the skill says "Use native single-select if explicit submission works". The skill body is 429
tokens of rules the owner judged broader than needed.

## Outcome
- `decision-interview` interviews in rounds: it maps open decisions as a tree, asks every decision whose prerequisites
  are settled with a recommended answer, uses the host's question tool in interactive sessions and waits.
- Plan Clarify and Design choices call it by name when material owner decisions remain after lookup.

## Affected users and systems
Owners answering Plan, Design and standalone interviews on Claude Code and Codex; `skills/decision-interview/SKILL.md`,
`skills/devflow-plan/SKILL.md`, `skills/devflow-design/SKILL.md`, `docs/specs/skills.md`.

## Constraints
- The interview never treats approvals or permission grants as interview questions; approval stays with Design and the
  helper. Its own answer rules shrink to "Confirmation settles decisions; it grants no execution authority."
- No headless rule and no fallback wording for non-interactive runs.
- Stage files stay within the route budget; the core is unchanged.
- The skill stays usable alone and its description names no other skill.

## Decisions
Owner (single-select UI, 2026-12-21): rebuild on the grilling round model, compressed; one sentence naming
the question tools (`request_user_input_async` added after the design audit); call by skill name from Plan and Design; measure in TUI only; drop the
labels, multi-select and question-count rules the earlier design proposed.

## Open questions
None.

## Acceptance criteria
1. The new body (about 180 tokens) and the two stage sentences are in place; `node --test tests/*.test.js` and the
   budget check pass.
2. In TUI runs on Claude Code and Codex, a Plan or Design request with an open owner decision calls
   `decision-interview` and asks through the host's question tool, with a recommended answer, in at least 3 of 4 runs
   per host; a fully decided Plan request does not call it.
3. A standalone interview on a proposal with independent decisions asks more than one question in one round in at
   least half the runs and never edits the proposal.

## Scope, exclusions, dependencies and permissions
Out of scope: the core, other independent skills, headless eval cases, Codex feature flags. TUI runs use the test
profiles under `.work/plugin-test` and subscription access; no paid API run.
