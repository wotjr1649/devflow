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
In Git approve an `unverified` gate again with `approve` and a record-only commit once the user confirms the current digest.

Git-free, every gate reads `unverified (no git)`, which counts as `approved` once the user
approved that digest in a conversation; a later session takes a matching record as that approval only in the user's
own working copy and asks once for a copied, received or unknown-origin folder; until then hold.
Trust/security needs READY design digest audit.

Leaves: evidence with authorized branch commits or edits/report even without Git.

## Build

On a continue request, read the work tree's status and the branch diff first and keep existing edits.
Report plan/code conflicts together before editing. Never edit approved documents (voids approval).

After gates and clear scope, before editing reuse verified task branches (trusted current host/checkout shell-free).
Missing shell never means Git-free. Never bypass gates or edit default branch.
With authority automatically create/switch from a known clean default to a new task branch. Verify without asking.
Switch grants no authority. If unable to verify/switch, hold edits, explain blocker and continue read-only.

Never reset/force/auto-stash/take over or discard/stage/commit others' work.
Parallel writers (disjoint files) and independent tasks needing isolation require separate worktrees, known bases and authority.
Ask only on unresolved conflicts/dependencies/authority.

Reproduce defects. Regression tests fail then pass unchanged unless disproved.
Run affected/required checks individually as written. Per tested criterion record command, scope, revision, exit status and conditions.

Git-free, a later session keeps and reads no evidence file: it decides a criterion met only by rerunning its
named check on the current files, and reports a review it cannot redo as open.

Follow [Delegation](../devflow/references/delegation.md).

## Fix loop

Trace read-only first. Stop at two failed fixes/finding (Design or ask).
Plan/assumption errors → Design. Changed intent/criteria → Plan with user.

## Exit

- [ ] Report criteria lacking current evidence.
- [ ] Edit-only reports edits/checks/unrun reasons, no commit advice or finished claims.
- [ ] Continue authorized wider requests through Test/PR. Never skip required checks or independent review.
