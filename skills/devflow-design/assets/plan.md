<!-- devflow template: save as docs/changes/<id>/plan.md, replace every <placeholder>, then delete this comment. -->
# Plan: <title>

## Goal
<The outcome in one sentence, with a link to the spec or, on the small path, the intent.>

## Files and order
<Tasks in order. For each: files, and the interfaces it adds or changes.>

## Git
<Base, branch (ending in `/` and the change id) and worktree. Write "Git-free" when the project has no Git.>

## Contract changes
<Small path only (not trust or security, intent and plan together at most 2,000 tokens): for each owning spec, the rules added, changed or removed. Delete this section otherwise.>

## Inputs and conditions
<Inputs and conditions the checks depend on. Git-free: the sha256 of REVIEW.md when the project has one.>

## Commands and expected assertions
<Each command with the assertion it must satisfy.>

## CI
<The required checks and when they run.>

## Risks
<What could go wrong, how the plan limits it, and how to undo the change; name effects that cannot be undone.>

## Dependencies
<Other work, services or decisions this plan waits on.>

## Evidence links
<Repository-relative paths of private evidence. No results here.>

## Decided
<Decisions already made, with who made them.>

## Rejected alternatives
<Options not taken, each with its reason.>

Results go to the PR body or the report, never here.
