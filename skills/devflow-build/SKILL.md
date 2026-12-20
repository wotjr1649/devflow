---
name: devflow-build
description: Implements an approved change on a verified branch and runs its checks. Use when explicitly invoked.
disable-model-invocation: true
---

# Build

Read [devflow](../devflow/SKILL.md) first unless this conversation already read it; the session-start core is not the entry.

## Inputs
- The agreed scope, the files and the checks.
- Without Git, or when a gate reads `unverified`, read the approval reference first, or hold.
- For a consequential change, read its documents and plan. A change folder with no `approval.json` and no Status line holds only drafts: go to Design without running the helper. Otherwise run `approval <folder>` by shell: continue on `build: ready`, or without Git on the user-confirmed `unverified (no git)` that the approval reference describes; otherwise go to Design.
- A trust or security change also needs an audit READY that names the current design digest.

## Steps

### Prepare
On resume, read the worktree status and the branch diff, and keep existing edits. Never edit approved documents. Bundle plan and code conflicts together and raise them first.

### Branch
After gates/clear scope before edits/edit requests verify this checkout's branch: reuse a verified task branch or a lifted, verified default branch (shell-free: Read this checkout's .git/HEAD or trusted current host).
Missing shell never means Git-free. Even with approval never bypass gates.
On a verified default branch edit only with a lift, saying so: the user's explicit request this session to edit it, or project/global instructions the user wrote or approved naming default-branch work. A file's name, location or agent-written text never lifts; unclear provenance takes the task-branch path; a lift never lifts host restrictions, gates or approvals.
Otherwise `git switch -c` a task branch or use a worktree without asking, then recheck; uncommitted changes stay in place; a local branch needs no separate grant, publishing does.
Verify reported switches without asking.
Cannot verify/switch: hold edits without promises; an unverified branch is never lifted. State reason within requested limits. Verify this checkout's branch yourself first. Continue read-only.
Answer how to proceed when asked; never propose default-branch edits unprompted.

Never reset/force/autostash/takeover or discard/stage/commit others' work.
Parallel writers(disjoint)/isolated tasks: separate worktrees, known bases, authority.
Ask only on unresolved conflicts/dependencies or missing authority.

### Edit
- Make minimal, complete edits. Protect validation, error handling, security, accessibility and data. Do small or coupled work directly; delegate for isolation or parallelism per the user's roles, following the delegation reference.
- For a testable fix, establish the expected failure first. Reuse a matching failure the task authorized (same facts, inputs, assertions, revision and environment); otherwise reproduce it minimally. Rerun it unchanged after the fix unless that is redundant. When the result is inconclusive, report the limits of nonreproduction and any unrelated errors.
- Check that a refactor is equivalent, and check docs and formatting selectively. Run the affected and required checks alone and unchanged. Keep evidence per criterion and per HEAD.

### Fix loop
Debug read-only first, reading the diagnosis reference as needed. After two failed fixes for one finding, stop and return to Design or the user. Plans and assumptions go to Design; intent and criteria go to Plan with the user.

## Checks
- [ ] No required check, fresh audit or independent review was skipped.
- [ ] Edit-only work reports the edits, the checks and why any check did not run, with no commit advice and no claim of being finished. Authorized wider work continues to Test or the pull request.

## Output
Commits on the authorized branch, the edits and a report, and evidence for Git-free work.

## References
- Without Git, or when a gate reads `unverified`, read [approval](../devflow/references/approval.md).
- Before delegating, read [delegation](../devflow/references/delegation.md).
- When debugging in the fix loop, read [diagnosis](../devflow/references/diagnosis.md).
