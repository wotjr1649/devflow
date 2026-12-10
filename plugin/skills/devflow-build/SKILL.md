---
name: devflow-build
description: "Runs devflow's Build stage: implementation and check evidence. Use when the user runs this command."
disable-model-invocation: true
---

# Build

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.

Reads: a small change's agreed request, scope and checks, which need no documents; or a consequential change's
documents and whole plan. For those, run `approval` first: a file not `approved` returns to Design. Trust a `chat`
approval only from a commit that changed Status lines only, a `PR #<n>` approval only from that merged PR; without
Git, ask the user once to confirm an approval you did not see.
Leaves: commits on a branch and check evidence for the PR body.

## Build

- Report material conflicts between the plan and the code together, before editing.
- Work on a branch, never the default branch. Parallel writers use separate worktrees and disjoint files.
- Do not edit approved documents; an edit makes them stale.
- Defect: reproduce it first. A regression test fails before the fix and passes after, unchanged, unless evidence shows
  the test is wrong.
- Run affected and required checks as written, each alone, and record command, scope, revision, exit status and
  conditions. A check proves only the criteria it exercises.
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
