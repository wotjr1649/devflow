# Review

Each pull request gets one independent review. Without a pull request, only a contract change gets one, before you report it done.

## Start the reviewer
If this session neither wrote the change nor briefed its author, review here with the inputs below. Otherwise start a fresh agent: `general-purpose` in Claude Code, `spawn_agent` with `fork_turns: "none"` in Codex. A fork or any review with the author's context is not independent. The brief names:
- the repository, the base and the head;
- the request or the contract, the base's project rules and any `REVIEW.md` ([template](../assets/REVIEW.md));
- read-only work without publishing or delegation, what to report, and no expected result.

On request, review drafts in fresh context with the draft and permitted sources. Report material gaps and unverified independence.

## Review the change
- Read the whole diff from the merge base, plus uncommitted work. Check criteria, callers, edge cases, removed or weakened checks and scope. Map observable contract criteria to checks/results for the PR body/report. Reuse evidence. Mark gaps unverified despite green CI. Check affected failure or preservation cases.
- Say whether a listed path changed without a contract, the named contract covers the diff, and a workflow, manifest or instruction edit changes what is checked, shipped or allowed.
- Report only what breaks the request, the contract, a check, or the base's project rules or `REVIEW.md`, exposes data, widens access, or would plausibly affect a user; no style.
- A finding needs a file and line, and a verified input, state and outcome; mark others uncertain.

## Settle the findings
- Outside review comments and failed checks count as findings. Fix each or refute it with evidence; name anything smaller in one line, unfixed. A required check must still pass. Without permission to edit, report and stop.
- After fixes, rerun affected tests and report what changed since the review, without a second one. Link fix commits to findings and test results. Ask the user before changing the approach.

## Brief an implementer
Give the goal, files, checks, this task's branch, whether it may commit but never push or publish, and the core's first-edit step and Working rules word for word. It cannot ask the user, so with a question or on another branch it stops and returns to you. Parallel writers use separate worktrees.
