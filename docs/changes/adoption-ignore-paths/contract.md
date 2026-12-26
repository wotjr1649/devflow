# Contract: Check adoption ignores from the repository root

## Goal
Developers adopting devflow can verify shared ignores for private work and evidence using the shipped instructions.

## Done when
1. The adoption guidance distinguishes the root `.gitignore` patterns `/.work/` and `/artifacts/` from the
   repository-relative paths `.work/` and `artifacts/` passed to `git check-ignore -v --no-index` at the root.
   Check both folders and a sample child of each. Keep the project file spec consistent.
2. Check the rule source and pattern for all four paths. Local excludes, partial coverage and `!` exceptions
   cannot prove shared coverage. Distinguish local `.gitignore` edits from versioned rules. Report exceptions
   and tracked files (`git ls-files`) without changing them. Preserve approvals and skip Git checks without Git.
3. Extend the existing skill test to catch the old guidance. Exercise its replacement from the root of a
   scratch repository with a staged `.gitignore`. Verify four positive matches from that file. In manual probes
   distinguish partial output with exit 0, no match (1) and command error (128).
4. Keep the reference within 450 tokens and pass the repository gate and token checks.

## Out of scope
No change to ignore policy, project ignore files, generic setup, host invocation, core, gate scripts or CI.
No version change, release, installation, configuration or paid run.

## Decisions
The owner chose this narrow fix because a literal pattern can make Git look outside the repository.
Use the existing reference and tests. Leave Codex invocation to candidate verification for 0.28.0.

## Risks and undo
One matching path can hide missing coverage. Inspect each result and its rule source. Revert the instructions
and test together if needed. Reverting cannot remove files already tracked or published in other repositories.
