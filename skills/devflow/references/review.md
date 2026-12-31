# Review

Every PR gets one independent review. Without a PR only contract changes need it before completion.

## Reviewer
Review here unless you wrote the change or briefed its author. Otherwise use a fresh agent without author context, `general-purpose` in Claude Code or `spawn_agent` with `fork_turns: "none"` in Codex. Either review needs
- repository, base and head,
- request or contract, the base's project rules and any `REVIEW.md` ([template](../assets/REVIEW.md)),
- read-only scope, no publishing or delegation, report requirements, no expected verdict.

On request review drafts in fresh context from permitted sources. Report gaps and unverified independence.

## Scope
- Read the whole diff from the merge base, plus uncommitted work. Check scope, callers, edge, failure and preservation cases and removed or weakened checks. Map requests and contract criteria to checks/results in PR body/report. Reuse evidence. Mark gaps unverified despite green CI.
- Report listed paths without contract, whether the named one covers the diff and how workflow, manifest or instruction edits affect checks, distribution or permissions.
- Report only breaches of request, contract, checks, base rules or `REVIEW.md`, data exposure, wider access or plausible user impact, not style.
- Findings cite file, line, verified input, state and outcome. Mark others uncertain.

## Findings
- External comments and failed checks are findings. Compare recurrences with known fixes. Fix or refute with evidence. List lesser items unfixed, one per line. Required checks must pass. Without edit permission report and stop.
- After fixes rerun affected tests and report what changed since the review, without a second one. The same reviewer, else a fresh one, checks once only fixes to code that starts programs or allows or blocks actions and default-branch merges as Deploy requires, with what they affect. Report later fixes unchecked. Link fix commits to findings and tests. Ask the user before changing the approach.

## Brief an implementer
Give the goal, files, checks, this task's branch, whether it may commit but never push or publish, and the core's first-edit step and Working rules word for word. It cannot ask the user, so with a question or on another branch it stops and returns to you. Parallel writers use separate worktrees.
