---
name: devflow-build
description: Runs Build. Use when explicitly invoked.
disable-model-invocation: true
---

Read [devflow](../devflow/SKILL.md) first unless this conversation already read it; the session-start core is not the entry.

Git-free/unverified: [Approval](../devflow/references/approval.md) first or hold.
Reads: scope/files/checks. Consequential: read docs/plan; no `approval.json` or Status line -> Design without the helper; else shell, `approval <folder>` -> `build: ready` or Design.
Trust/security: READY design digest audit.

Leaves: authorized branch commits, edits/report, Git-free evidence.

## Build
Resume: read worktree status/branch diff. Keep existing edits. Never edit approved docs. Bundle plan/code conflicts first.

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

Minimal complete edits. Protect validation/error handling/security/accessibility/data. Small/coupled: direct. [Delegate](../devflow/references/delegation.md) isolation/parallelism per user roles.
Testable fixes: expected failure first. Reuse matching task-authorized failures (facts/inputs/assertions/revision/environment) else reproduce minimally. Retest unchanged unless redundant. Inconclusive: nonreproduction limits/unrelated errors.
Check refactor equivalence, docs/format selectively. Run affected/required checks alone unchanged. Evidence per criterion/HEAD.

## Fix loop
[Debug](../devflow/references/diagnosis.md) read-only first as needed. Two failed fixes/finding halt for Design/user. Plans/assumptions->Design, intent/criteria->Plan with user.

## Exit
- [ ] Never skip required checks, fresh audits or independent review.
  Edit-only: report edits/checks/unrun reasons, no commit advice/finished claims. Continue authorized wider Test/PR.
