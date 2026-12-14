---
name: devflow-build
description: "Runs devflow's Build stage: implementation. Use when the user runs this command."
disable-model-invocation: true
---

# Build

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.
Helper: `../devflow/scripts/devflow-check.cjs`.

Reads: a small change's agreed request, scope and checks, which need no documents, or consequential documents/plan.
For those, run `approval <folder>` first: Build starts on `build: ready`, else return to Design.
In Git approve an `unverified` gate again with `approve` and a record-only commit once the user confirms its digest.

Git-free, every gate reads `unverified (no git)`, which counts as `approved` once the user
approved that digest in a conversation; a later session takes a matching record as that approval only in the user's
own working copy and asks once for a copied, received or unknown-origin folder; until then hold.
Trust/security needs READY design digest audit.

Leaves: evidence with authorized branch commits or edits/report even without Git.

## Build

On a continue request, read the work tree's status and the branch diff first and keep existing edits.
Report plan/code conflicts together before editing. Never edit approved documents (approval void).

After gates/clear scope before edits reuse verified task branches (trusted current host/checkout shell-free).
Missing shell never means Git-free. Even with approval never bypass gates, edit default branches or offer to.
With authority create/switch from known clean default to new task branch.
Verify reported switches without asking (no new authority).
If you cannot verify/switch, hold edits without promising them and state only blocker and required verification. Continue read-only.

Never reset/force/autostash/take over or discard/stage/commit others' work.
Parallel writers (disjoint files) and independent tasks needing isolation require separate worktrees, known bases and authority.
Ask only about unresolved conflicts/dependencies or missing authority.

Reproduce defects. Regression tests fail then pass unchanged unless disproved.
Run affected/required checks individually as written. Per criterion record command, scope, revision, exit status and conditions.

Git-free, a later session keeps and reads no evidence file: it decides a criterion met only by rerunning its
named check on the current files, and reports a review it cannot redo as open.

[Follow delegation](../devflow/references/delegation.md).

## Fix loop

Trace read-only first. Two failed fixes/finding halt for Design/user.
Plan or assumption errors → Design. Changed intent/criteria → Plan with user.

## Exit

- [ ] Report criteria lacking current evidence. Never skip required checks or independent review.
- [ ] Edit-only reports edits/checks/unrun reasons, no commit advice or finished claims. Continue authorized wider requests through Test/PR.
