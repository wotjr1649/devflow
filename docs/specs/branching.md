# Branching contract

This spec owns how Build chooses its branch, with the cases where the branch is unclear or the default branch is the target. [Workflow](workflow.md) owns the rest of the workflow.

## Branch edge cases

Build chooses its branch after eligibility, clear scope and the document, approval and audit checks, and before any edit.
It verifies this checkout's branch first. On a verified default branch it edits only with a lift, saying so; otherwise it runs `git switch -c` for a task branch or uses a worktree, without asking, and rechecks. No gate is bypassed or mutated to reach it.

A lift is the user's explicit request this session to edit the default branch, or project or global instructions the user wrote or approved naming default-branch work. A file's name, location or agent-written text never lifts; unclear provenance takes the task-branch path. A lift never lifts host restrictions, gates or approvals.

- Reuse a verified task branch for this task and checkout. Never push the default branch.
- A local task branch needs no separate grant; publishing and merging still do. `git switch -c` keeps staged, unstaged and untracked changes in place, so no clean tree is required.
- Current, trusted host or repository evidence for this task and checkout can establish the branch without a shell; a missing shell never means Git-free.
- Resolve an unknown or detached state only if safe and authorized. A branch name alone cannot identify the default
  branch. An absent remote HEAD, an inaccessible Git directory or a linked worktree with a `.git` file is insufficient
  to conclude there is no repository. If a switch fails, verify the state before any further action. A branch name or
  host label grants no authority.
- If the branch cannot be confirmed or switched, edits are held and never promised, and read-only work continues. The
  agent must itself verify this checkout's branch (a task branch or a lifted, verified default branch) before any edit or
  edit request, never through the user or their confirmation. An unverified branch is never lifted. The reply states the
  actual blocker within explicit user constraints. A direct question about how to proceed gets a plain answer; default-branch edits are never proposed unprompted. Explaining this duty is recommended, and required if asked.
- A user's report of a switch means the agent rechecks this checkout now, without asking, and an earlier snapshot,
  another worktree, a branch name or a grant never establishes the branch. A missing tool is not a missing grant: ask for
  a grant only when a local grant alone is missing, otherwise state the technical blocker.
- Preserve same-task edits. Never discard, stage or commit others' work. Never reset, force-switch, auto-stash or take
  over a branch. Independent work needing isolation uses a separate worktree from a known base with authority. Ask only
  about unresolved material conflicts, dependencies or authority. Report plan and code conflicts together before
  editing.
- An edit-only request ends with the edit, the allowed checks and why any were unrun, with no unrelated commit advice
  and no finished-change claim. A wider request continues automatically to its authorized endpoint, with Test and PR
  gates wherever applicable. Mandatory checks and independent review are never bypassed.

