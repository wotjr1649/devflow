# Intent: repo-instructions, a skeleton skill for AGENTS.md and CLAUDE.md

Issue: #553

## Problem
`agent-instruction-design` is a list of design and audit principles for every host-loaded instruction (AGENTS.md,
CLAUDE.md, SKILL.md, subagent definitions, hook messages). Claude Code now ships an instruction audit (`/doctor
prompt-audit`), so the audit role overlaps, while no shared skeleton for repository instructions exists. The owner's
repositories use five different layouts of 12 to 92 lines and carry content that goes stale (versions, dated
decisions, finished work, PR history, hard-coded repository names).

Evidence (research, 2026-12-22): measured studies find that check commands and tool mentions change agent behavior,
overviews and directory maps show no measured benefit, generated files add cost without gains, and instruction files
grow and are rarely pruned (Gloaguen et al., ICLR 2026; Chakrabarti 2026). Official guidance puts check commands
first and leaves out what the code or a linter already shows; Claude Code recommends under 200 lines.

## Outcome
An independent skill `repo-instructions` replaces `agent-instruction-design`. It writes or revises a repository's
AGENTS.md and CLAUDE.md from two skeletons in `assets/` and a few writing rules, so every repository gets the same
short, host-neutral layout with nothing that goes stale. devflow's own project AGENTS.md format becomes the same
skeleton, so a repository that uses devflow has one layout, not two, and this repository's AGENTS.md follows it.

## Affected users and systems
Owners and agents on Claude Code and Codex; `skills/agent-instruction-design/` (removed), `skills/repo-instructions/`
(new), the project AGENTS.md format in `docs/specs/repository.md`, this repository's `AGENTS.md`,
`docs/specs/skills.md`, `docs/specs/packaging.md`, `SOURCES.md`, README, `docs/design`, and the tests and budget
script that list the independent skills.

## Constraints
- The skill stays independent: it names neither devflow nor another skill, and the workflow does not call it.
- It writes only the files the user asks for and leaves the instructed work undone.
- Skeletons and skill text are English, ASCII, with `<placeholder>` phrases; the skill stays under the document limit.
- The routing line and the `## Read what your task touches` heading that holds it stay unchanged, so the eval
  fixtures and the routing check stay valid.
- This repository's AGENTS.md stays within its 390-token cap.

## Decisions
Owner, single-select UI, 2026-12-22:
- Rebuild as a skeleton skill named `repo-instructions`; cover AGENTS.md and CLAUDE.md only. SKILL.md, subagent
  definitions and hook messages leave the scope (host tools such as `/doctor prompt-audit` cover audits).
- AGENTS.md has four fixed parts, in this order: a title with a one-line purpose, `## Read what your task touches`,
  `## Commands`, `## Rules`. Empty parts are deleted. devflow's project AGENTS.md format becomes this skeleton: its
  Boundaries, Language and Gotchas sections merge into Rules, and the routing line stays in the reading section as the
  line a workflow tool asks for (owner: one format; heading kept so the routing fixtures need no change).
- No enumerated map. Instead: the reading section points to authoritative or non-obvious documents by location rule; Rules hold
  location traps (generated files, misleading entry points); the skeleton tells the user to add a check that every path
  the instructions name exists, to the repository's tests or CI.
- Test content is check commands only: the exact commands that must pass, how to run a single test, and warnings about
  slow or costly checks. The format's "example of healthy output" goes.
- AGENTS.md and CLAUDE.md together stay at or under 60 lines.
- CLAUDE.md starts with `@AGENTS.md`; below it only lines about a Claude Code-only mechanism that settings cannot
  handle. AGENTS.md is host-neutral and has no Codex-only lines.
- Never include content that goes stale: versions, counts, dates, work status, PR or Issue history, enumerated
  directory or file lists, or rules the global instructions already give (owner premise).
- Verification: no TUI measurement. The existing automatic checks, with only names and lists updated, the one
  independent review the workflow requires, and this repository's AGENTS.md rewritten to the skeleton as the real use.
  Trigger boundaries are measured with the other changed descriptions before the 0.24.0 release.
- Order: this change, then lean v7b and risk32v6, then the trigger measurement and one 0.24.0 release; other
  repositories move to the skeleton after the release is installed.

## Open questions
None.

## Acceptance criteria
1. `skills/repo-instructions/` holds `SKILL.md`, `assets/AGENTS.md`, `assets/CLAUDE.md` and `agents/openai.yaml`;
   `skills/agent-instruction-design/` is gone, and no tracked text outside `docs/archive` names it except the history
   rows of `SOURCES.md`.
2. The AGENTS.md skeleton has exactly the four parts, the CLAUDE.md skeleton starts with `@AGENTS.md`, and the two
   skeletons together fit in 60 lines.
3. `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs` pass, with the independent-skill checks
   applied to `repo-instructions`.
4. `docs/specs/repository.md` gives the same four-part format as the skeleton, and this repository's AGENTS.md follows
   it with the routing line unchanged in its reading section, within 60 lines and the 390-token cap.
5. Neither skeleton nor this repository's AGENTS.md holds a version, count, date, work status, Issue or PR history, or
   an enumerated directory or file list.

## Scope, exclusions, dependencies and permissions
Out of scope: migrating other repositories to the skeleton, the path-existence check itself in
any repository, nested AGENTS.md files (host loading differs and is unmeasured), audits of other instruction kinds,
and the devflow workflow. No TUI or paid run. Pushing the branch and opening the pull request follow approval.
