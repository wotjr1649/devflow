# Review

Every PR gets one independent review. Without a PR, only contract changes need one before completion.

## Reviewer
Review here unless you wrote the change or briefed its author. Otherwise use a fresh `general-purpose` agent in Claude Code or `spawn_agent` with `fork_turns: "none"` in Codex. Exclude forks and author context. Either review needs
- repository, base and head,
- request or contract, the base's project rules and any `REVIEW.md` ([template](../assets/REVIEW.md)),
- read-only scope, no publishing or delegation, report requirements and no expected verdict.

On request review drafts in fresh context with permitted sources only. Report material gaps and unverified independence.

## Scope
- Read the whole diff from the merge base, plus uncommitted work. Check scope, callers, edge cases, removed or weakened checks and failure or preservation cases. Map observable requests and contract criteria to checks/results in the PR body/report. Reuse evidence. Mark gaps unverified despite green CI.
- Report missing contracts for listed paths, whether the named contract covers the diff and how workflow, manifest or instruction edits affect checks, distribution or permissions.
- Report only violations of the request, contract, checks, base rules or `REVIEW.md`, data exposure, wider access or plausible user impact. Omit style.
- Cite file, line, verified input, state and outcome for findings. Mark others uncertain.

## Findings
- External review comments and failed checks are findings. Compare recurrences with known fixes. Fix or refute each with evidence. List lesser items unfixed, one per line. Required checks must pass. Without edit permission report and stop.
- After fixes rerun affected tests and report what changed since the review, without a second one. The same reviewer, else a fresh one, checks once only fixes to code that starts programs or allows or blocks actions, with what they affect. Report later fixes unchecked. Link fix commits to findings and test results. Ask the user before changing the approach.

## Brief an implementer
Give the goal, files, checks, this task's branch, whether it may commit but never push or publish, and the core's first-edit step and Working rules word for word. It cannot ask the user, so with a question or on another branch it stops and returns to you. Parallel writers use separate worktrees.
