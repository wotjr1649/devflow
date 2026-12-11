---
name: devflow-build
description: "Runs devflow's Build stage: implementation and check evidence. Use when the user runs this command."
disable-model-invocation: true
---

# Build

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.
Helper: `../devflow/scripts/devflow-check.cjs`.

Reads: a small change's agreed request, scope and checks, which need no documents; or a consequential change's
documents and whole plan. For those, run `approval <folder>` first: Build starts on `build: ready`, else return to
Design. In Git, approve an `unverified` gate again with `approve` and a record-only commit once the user confirms the
current content. Git-free, every gate reads `unverified (no git)`, which counts as `approved` once the user
approved that digest in a conversation; a later session takes a matching record as that approval only in the user's
own working copy and asks once for a copied, received or unknown-origin folder; until then hold. A trust or security change also needs a
READY audit of the design digest.
Leaves: commits on a branch and check evidence for the PR body.

## Build

- On a continue request, read the work tree's status and the branch diff first and keep existing edits.
- Report material conflicts between the plan and the code together, before editing.
- Work on a branch, never the default branch. Parallel writers use separate worktrees and disjoint files.
- Do not edit approved documents; an edit voids their gate.
- Defect: reproduce it first. A regression test fails before the fix and passes after, unchanged, unless evidence shows
  the test is wrong.
- Run affected and required checks as written, each alone, and record command, scope, revision, exit status and
  conditions. A check proves only the criteria it exercises.
- Git-free, a later session keeps and reads no evidence file: it decides a criterion met only by rerunning its
  named check on the current files, and reports a review it cannot redo as open.
- Delegated work follows [Delegation](../devflow/references/delegation.md).

## Fix loop

Trace a failure read-only before the next fix. After two failed fixes for one finding, stop editing and return to
Design, or ask the user.

## Going back

- A self-made defect, failed check or review finding: fix here.
- A wrong plan under a valid design, or a broken design assumption: Design; the user decides what only they can.
- Changed intent or criteria: Plan, and ask the user.

## Exit

- [ ] Every acceptance criterion has passing evidence on the current head, or is reported open.
- [ ] Committed; go to Test.
