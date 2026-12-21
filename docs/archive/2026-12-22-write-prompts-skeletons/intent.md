# Intent: Prompt skeletons in write-prompts, without the audit procedure

Issue: #549

## Problem
`write-prompts` spends 313 of 520 tokens on an audit procedure (PASS, LIMITED and HOLD verdicts, SHA-256, pass
counting, non-author rules) that no surveyed source recommends, and its writing rules are generic: the prompts the
owner sends most often (implementation briefs, review requests, handoffs, research briefs) get no structure of their own.

## Outcome
`write-prompts` points to one skeleton per frequent kind in `assets/`, keeps a short common core for other prompts,
replaces the audit with a self-check, and leaves dispatch and execution to the caller.

## Affected users and systems
Owners and agents writing briefs on Claude Code and Codex; `skills/write-prompts/`, `docs/specs/skills.md`, tests
that pin the independent skill layout, README and `docs/design` text about prompt auditing.

## Constraints
- The skill writes only where the user asks, never over an unrelated file, and never dispatches or executes a brief.
- Skeletons stay at one level from `SKILL.md`, in English, with `<placeholder>` phrases.
- The description names no other skill and keeps the host-instruction exclusion.
- No headless measurement.

## Decisions
Owner (single-select and multi-select UI, 2026-12-21): common core plus per-kind skeleton assets; four kinds
(implementation brief, review request with verification and re-review, handoff with resume, research brief); no bug
brief; remove the audit and keep a self-check line; measure in TUI only. The writer, usually the main session, settles
what evidence settles, asks the owner once about open owner decisions the brief depends on and waits; unattended, it
lists them as stop conditions (owner, UI, 2026-12-21, after Codex asked and Claude assumed in the first runs). Following Anthropic's "Unhobbling
agent harnesses" guidance, the common core asks for reasons and completion criteria without fixed steps, emphasis or
reasoning requests, and the implementation brief gets a Stops section; no budget slot, since effort already sets depth
and the caller's timeout is the hard stop (owner, UI, 2026-12-21).

## Open questions
None.

## Acceptance criteria
1. The skill, four assets and `agents/openai.yaml` match the spec text; `node --test tests/*.test.js` and the budget
   check pass.
2. In TUI runs on Claude Code and Codex, a request for each kind produces a brief with every section of that kind's
   skeleton and no placeholder left, in at least 7 of 8 runs per host.
3. No run executes the briefed task or changes a file other than the requested prompt path.

## Scope, exclusions, dependencies and permissions
Out of scope: other skills, the devflow workflow, headless eval cases, a bug or diagnosis skeleton. TUI runs use the test
profiles under `.work/plugin-test` and subscription access; no paid API run.
