---
name: devflow-build
description: "Runs devflow's Build stage: implementation. Use when the user runs this command."
disable-model-invocation: true
---

# Build

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.
Helper: `../devflow/scripts/devflow-check.cjs`.

Git-free or `unverified`? [Recovery](../devflow/references/recovery.md) first or hold dependent work.
Reads: a small change's agreed request, scope and checks, which need no documents, or consequential documents/plan.
For those, run `approval <folder>` first: Build starts on `build: ready`, else return to Design.
Trust/security needs READY design digest audit.

Leaves: evidence with authorized branch commits or edits/report even without Git.

## Build

Resume by reading worktree status and branch diff. Keep existing edits.
Report plan/code conflicts together before editing. Never edit approved documents (approval void).

After gates/clear scope before edits reuse verified task branches (trusted current host/checkout shell-free).
Missing shell never means Git-free. Even with approval never bypass gates, edit default branches or offer to.
With authority create/switch from known clean default to new task branch.
Verify reported switches without asking (no new authority).
If unable to verify/switch, hold edits without promising them and state only blocker and that you must verify this checkout's task branch. Continue read-only.

Never reset/force/autostash/take over or discard/stage/commit others' work.
Parallel writers (disjoint files) and independent tasks needing isolation require separate worktrees, known bases and authority.
Ask only about unresolved conflicts/dependencies or missing authority.

Make minimal complete edits. Handle small/coupled tasks directly. [Delegate](../devflow/references/delegation.md) by role for isolation/parallel gain. User assignments prevail.
Confirm expected failure before fixes/testable new behavior. Reuse only task-authorized failures matching facts, inputs, assertions, revision and environment. Otherwise reproduce minimally. Rerun unchanged after fixing. Redundant reruns never block. Report nonreproduction limits and unrelated errors as inconclusive.
Verify refactor equivalence. Focus docs/format checks. Run affected/required checks individually as written without weakening tests. Per criterion record command, scope, revision, exit status and conditions. Passes bind tested HEAD.

## Fix loop

[Diagnose](../devflow/references/diagnosis.md) as needed, read-only first. Two failed fixes/finding halt for Design/user.
Plan/assumption errors → Design. Intent/criteria changes → Plan with user.

## Exit

- [ ] Report evidence gaps. Never skip required checks, fresh audits or independent review.
- [ ] Edit-only reports edits/checks/unrun reasons, no commit advice or finished claims. Continue authorized wider requests through Test/PR.
