# Delegation

## Brief

Spawn a fresh agent (Claude Code `general-purpose`; Codex `spawn_agent` with `fork_turns: "none"`) with an English
brief:
- Goal and role (implementer, reviewer, explorer).
- Scope, authority, exclusions. Never publish, push, write Issues/PRs or delegate further.
- Read paths, checks, expected results and the only files implementers may edit.
- Implementers only, and only while lean is on: include current loaded guidance once as task advice,
  without switching modes or granting authority.
- Report attempts, checks, limits and `DONE`, `DONE_WITH_CONCERNS`, `BLOCKED` (failed check) or
  `NEEDS_DECISION` (outside scope).

Reviewers only read and get no expected verdict. Implementers never weaken tests and stop on passing checks
or after two fixes per finding across workers. Use the lowest sufficient tier and effort. Escalate one step only
after a verified shortfall.

## Check around the delegate

In Git run `delegation-check before` immediately before spawning. Leave Git untouched until final result, then
run `delegation-check after <token>` (same `--state-dir` if set). Read the last line.
- `UNCHANGED`: nothing seen changed.
- `LOCAL_CHANGE`: inspect the `changed:` paths. Any change by a reader, outside an implementer's files, or in Git
  metadata or config voids the result until explained.
- `REMOTE_CHANGE`: GitHub refs, Issues or comments changed; confirm by whom.
- `UNVERIFIED local`: rerun `after` with the same token, outside a sandbox if the hint says so. `UNVERIFIED remote`:
  the remote side stays unchecked. Never run a new `before` for this delegate.

If `before` prints `UNVERIFIED`, hold or tell the user the delegate runs unchecked.
