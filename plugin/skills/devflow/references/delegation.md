# Delegation

## Brief

Fresh Claude Code `general-purpose` or Codex `spawn_agent` (`fork_turns: "none"`). English brief:
- Goal, role, scope, authority, exclusions. Never publish, push, write Issues/PRs or delegate.
- Read paths, checks, expected results and exact editable files for implementers.
- Implementers only, while lean is on: the current lean body verbatim once, replacements too, below the devflow-lean frontmatter, no header, Off line, mode switch or authority. Others get none.
- Report attempts, checks, limits and `DONE`, `DONE_WITH_CONCERNS`, `BLOCKED` (failed check) or `NEEDS_DECISION` (scope).

Haiku: read-only explorer only. Before launch verify host-enforced exact read paths and read tools only.
A brief or Git diff cannot prove isolation. Without it skip Haiku. The authorized parent reads instead.
Cite source evidence or report inconclusive if missing or inaccessible. No implementation, approval or verdict.
Reviewers read only without expected verdict. Implementers never weaken tests. Stop on passing checks or two fixes
per finding across workers. Lowest sufficient tier/effort. Escalate one step after verified shortfall.

## Check around the delegate

Git: run `delegation-check before` immediately before spawning. Leave Git untouched until final result.
Run `delegation-check after <token>` (same `--state-dir`). Last line:
- `UNCHANGED`: no observed change.
- `LOCAL_CHANGE`: inspect changed paths. Reader, out-of-scope, Git metadata/config changes invalidate until explained.
- `REMOTE_CHANGE`: identify who changed GitHub refs/Issues/comments.
- `UNVERIFIED local`: retry after with same token, outside sandbox if advised. Never repeat before.
  `UNVERIFIED remote`: remote unchecked.

Unverified before: hold or tell user delegation is unchecked.
