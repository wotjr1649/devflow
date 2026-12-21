# Plan: repo-instructions, a skeleton skill for AGENTS.md and CLAUDE.md

## Goal
Ship the [spec](spec.md).

## Files and order
1. Implementer: `skills/repo-instructions/` (spec rule 1), delete `skills/agent-instruction-design/`.
2. `docs/specs/repository.md`, `docs/specs/workflow.md`, `AGENTS.md` (rules 2-4).
3. `docs/specs/skills.md`, `docs/specs/packaging.md`, README, `docs/design/overview.md`,
   `docs/design/current-decisions.md`, `SOURCES.md` (rules 5-7).
4. Tests and budget script (rule 8).

## Git
Base `origin/main` 67110342; branch `change/repo-instructions` in the main checkout.

## Inputs and conditions
Windows, Node 26. Headroom: `repository.md` 2,705 and `skills.md` under 5,000 tokens, both change by a few lines;
`AGENTS.md` 383 of 390; implicit descriptions 205 of 250, the new description 53 tokens against the old 60.

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures.
- `node tests/devflow-token-budget.cjs`, `git diff --check`: exit 0.
- `rg -n agent-instruction-design --glob '!docs/archive/**' --glob '!docs/changes/**'`: only `SOURCES.md`.
- `wc -l skills/repo-instructions/assets/*.md`: 19 together; `cat AGENTS.md CLAUDE.md | wc -l`: under 60.

## CI
Required checks on the pull request; `change-approval` checks this folder.

## Risks
Trigger routing for the renamed skill is unmeasured until the release measurement. Repositories already using the old
format keep working: the routing line and its heading are unchanged. Reverts with Git.

## Dependencies
Owner approval of intent and design.

## Evidence links
None in the tree.

## Decided
See the intent.

## Rejected alternatives
Two formats (devflow's and the skeleton): two layouts in one repository. Renaming the reading section: the routing
fixtures would change and need a routing measurement. TUI runs: the owner chose existing checks, review and real use.
Keeping the token-budget command in AGENTS.md: over the 390-token cap, and CI runs it.

Results go to the PR body or the report, never here.
