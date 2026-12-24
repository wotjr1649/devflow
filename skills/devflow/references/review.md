# Review

Each pull request gets one independent review. Without a pull request, a change with a contract gets it before you report it done.

## Start the reviewer
If this session neither wrote the change nor briefed its author, review here with the inputs below. Otherwise start a fresh agent: `general-purpose` in Claude Code, `spawn_agent` with `fork_turns: "none"` in Codex. A fork, or any review with the author's context, is never called independent. The brief names:
- the repository, the base and the head;
- the request or the contract, and the base's `REVIEW.md` if it exists ([template](../assets/REVIEW.md));
- read-only work without publishing or delegation, and no expected result.

## Review the change
- Read the whole diff from the merge base. Look for missed criteria, broken edge cases and callers, removed or weakened checks, and edits nobody asked for.
- Say whether the change should have had a contract, whether the named contract covers the diff, and whether a workflow or manifest edit changes what is checked or shipped.
- A finding needs a file and line, and an input, state and outcome verified in the code; mark others uncertain.

## Settle the findings
- Outside review comments and failed checks count as findings. Fix each finding, refute it with evidence, or ask the user to defer it; a required check must still pass. Without permission to edit, report and stop.
- If the reviewer raises a change whose code exists, the owner approves its contract together with the diff.
- After the fixes, a reviewer who is not the author reads everything from the reviewed commit to the head, once, and also reports changes that no finding asked for. Take what stays open to the user, not to another round.

## Brief an implementer
Give the goal, files, checks, branch, whether it may commit but never push or publish, and the core's first-edit step and Working rules word for word, because a subagent does not receive the core. It cannot ask the user, so it stops and returns the question. Parallel writers use separate worktrees.
