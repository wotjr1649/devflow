# Branching

## Default branch
Use the verified `origin/HEAD`; otherwise `main`, `master`, `init.defaultBranch` or the sole local branch, in that order. Say which one you used.

## Checking the branch
- With a shell, run `git branch --show-current`. Without one, read this checkout's `.git/HEAD`; in a linked worktree `.git` is a file whose `gitdir:` line names the folder that holds `HEAD`. A branch the trusted host reports counts too.
- A missing shell never means the work has no Git.
- `git switch -c <branch>` or a new worktree makes a task branch without asking; check the branch again afterwards.

## Without Git
A folder confirmed to have no Git has no branch to verify, and edits are not held for it. Work in your own copy, or confirm once with the user before using a copied, received or unknown-origin folder. An approval record there counts only after that confirmation. A later session counts a criterion as met only after rerunning its named check on the current files, and reports a review it cannot redo as open.
