# Intent: Fill rules in the skeletons, headings kept verbatim

Issue: #555

## Problem
`repo-instructions/SKILL.md` repeats a rule its CLAUDE.md skeleton already states and holds rules needed only while
filling the AGENTS.md skeleton (host-neutral, 60 lines, no map), so one rule lives in two places and every trigger
reads text that only the skeleton needs. In the write-prompts TUI runs Codex translated skeleton headings into Korean;
in an AGENTS.md that breaks the project format, whose reading heading the routing fixtures match.

## Outcome
A rule specific to one skeleton lives in that skeleton's header comment; a rule common to a skill's skeletons lives once
in its `SKILL.md`. Both independent skills require starting from the skeleton, keeping its headings verbatim in English
and filling or deleting every placeholder, and leave the method (copy then edit, or one write) to the host.
Instruction files are written in English.

## Affected users and systems
`skills/repo-instructions/` (SKILL.md and both assets), `skills/write-prompts/SKILL.md`, `docs/specs/skills.md`.

## Constraints
- No rule is lost: each removed sentence reappears in a skeleton comment or is already stated by a placeholder.
- Independent-skill rules, ASCII, caps and the project AGENTS.md format stay as they are.

## Decisions
Owner, single-select UI, 2026-12-22:
- Fill-time rules move into the skeleton header comments and leave `SKILL.md`.
- Specify the outcome only; copying or writing in one step is the host's choice. Copy-then-edit costs more tool calls
  and usually no fewer tokens for placeholder-heavy skeletons; the measured risk was heading drift.
- Scope: the two independent skills; devflow's templates already keep their fill rule in a header comment.
- Instruction files are English; every skeleton keeps its English headings verbatim; a prompt body follows the requester
  or the global instructions.
- Verification: existing checks and one independent review, no TUI runs (as for #553).

## Open questions
None.

## Acceptance criteria
1. The texts match the plan's contract changes; `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs`
   pass.
2. `repo-instructions/SKILL.md` no longer states the CLAUDE.md line rule, the host-neutral rule, the 60-line limit or
   the map rule, and each appears in a skeleton comment; the two skeletons stay within 60 lines together.
3. Both `SKILL.md` files require headings kept verbatim in English and name no copy method.

## Scope, exclusions, dependencies and permissions
Out of scope: devflow's templates and stage text, prompt bodies' language, trigger measurement (with the release).
Pushing and opening the pull request follow approval.
