# Delegation

## Brief

Spawn a fresh agent (Claude Code `general-purpose`; Codex `spawn_agent` with `fork_turns: "none"`) with an English
brief:
- Goal and role (implementer, reviewer, explorer).
- Constraints: scope, authority, what not to touch. Delegates never publish, push, write Issues or PRs, or delegate.
- Files to read; for an implementer, the only files it may edit.
- Checks and their expected result.
- Report: `DONE`, `DONE_WITH_CONCERNS`, `BLOCKED` (a check still fails) or `NEEDS_DECISION` (out of scope), with
  attempts, executed checks and limits.

A reviewer gets no expected verdict and only reads. An implementer never weakens tests, stops when checks pass, and
makes at most two fixes after the first failure. Pick the lowest sufficient model tier and effort; escalate one
step only after a verified shortfall.

## Check around the delegate

In a Git repository, run `delegation-check before` right before spawning. Leave Git alone until its final result,
then run `delegation-check after <token>` (same `--state-dir`, if any). The last line is the verdict:
- `UNCHANGED`: nothing seen changed.
- `LOCAL_CHANGE`: inspect the `changed:` paths. Any change by a reader, outside an implementer's files, or in Git
  metadata or config voids the result until explained.
- `REMOTE_CHANGE`: GitHub refs, Issues or comments changed; confirm by whom.
- `UNVERIFIED local`: rerun `after` with the same token, outside a sandbox if the hint says so. `UNVERIFIED remote`:
  the remote side stays unchecked. Never run a new `before` for this delegate.

If `before` prints `UNVERIFIED`, hold or tell the user the delegate runs unchecked.
