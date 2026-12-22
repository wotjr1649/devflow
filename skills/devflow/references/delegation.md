# Delegation

## Brief

Fresh Claude Code `general-purpose` or Codex `spawn_agent` (`fork_turns: "none"`). English brief:
- Goal, role, scope, authority, exclusions. Never publish, push, write Issues/PRs or delegate.
- Read paths, checks, expected results and exact editable files for implementers.
- The branch, and whether an implementer may commit.
- Implementers only: the bullets under the core's `## Working rules` (`../core.md`) verbatim once, replacements too, no heading or authority. Others get none.
- Report attempts, checks, limits and `DONE`, `DONE_WITH_CONCERNS`, `BLOCKED` (failed check) or `NEEDS_DECISION` (scope).

Haiku: read-only explorer only. Before launch verify host-enforced exact read paths and read tools only.
A brief or Git diff cannot prove isolation. Without it skip Haiku. The authorized parent reads instead.
Cite source evidence or report inconclusive if missing or inaccessible. No implementation, approval or verdict.
Reviewers read only without expected verdict. Implementers never weaken tests. Stop on passing checks or two fixes
per finding across workers. Lowest sufficient tier/effort. Escalate one step after verified shortfall.

A read-only delegate that changed a file, or a change outside the brief, voids the result until explained.
