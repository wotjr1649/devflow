# Plan: Verify deployment and incident decisions

## Goal
Implement the [stage contract](spec.md) in two shipped files and their existing owners. Keep the common method in
the existing diagnosis reference.

## Files and order
1. AC1–5. Extend tests/skills.test.js with focused assertions and paired counterexamples. Demonstrate the current
   gaps first. Cover a different expected head, pending or stale checks, mixed permissions, missing recovery evidence,
   an inconclusive diagnosis and the wrong recurrence. Check equivalent wording where practical. Preserve existing
   assertions or supply equivalent checks for revised wording, including adverse cases.
2. AC1–3. In docs/specs/repository.md distinguish the current merge head and the reviewed revision. In
   docs/specs/safety.md specify separate grants and in docs/specs/workflow.md set observation and recovery criteria.
   Update skills/devflow-deploy/SKILL.md. Retain the archive, abandonment, cleanup, merge-impact and exact merge
   command contracts. A wait instruction does not authorize rerunning CI or imply that a watcher grants approval.
3. AC4–5. In docs/specs/workflow.md and skills/devflow-maintain/SKILL.md preserve the shared diagnosis link.
   Add the inconclusive exit, recurrence comparison, read-only endpoint and post-fix checks. Keep citations and
   private data rules. Reuse existing incident and regression controls without changing evaluation inputs.
4. AC1–5. Check both stages against positive and adverse scenarios, reviewed-head exceptions and unchanged entry
   paths. Use synthetic local examples. Separate instruction coverage from observed host behavior in the report.

## Git
Local base d5897dd3772e56b7820aa61b95f019c10e4b2b47. Branch change/deploy-maintain, worktree
.work/worktrees/deploy-maintain. Preserve prior worktrees. Do not publish rehearsal history.

## Inputs and conditions
Read the base owners, stage files, shared diagnosis reference, tests and project instructions. No tracked root
REVIEW.md exists at this base. Use existing test dependencies and o200k_base with LF. No provider account or
live environment is needed for instruction tests. A real deployment needs project-defined signals and thresholds.

## Commands and expected assertions
- During edits run node --test --test-timeout=120000 tests/skills.test.js tests/links.test.js. Verify failures
  on the original gaps and pass the same assertions after correction. No required check may be weakened.
- At fixed HEAD run node --test --test-timeout=120000 tests/*.test.js once, the suite in scripts/verify.sh.
  Require no failures or cancellations and account for exclusions. Run node tests/devflow-token-budget.cjs
  separately. Keep entry plus either stage within 1,300 including optional full, each stage within 600 and
  each owner document below 5,000. Run git diff --check against the base.
- Run a fresh independent review on the fixed head. On a separate disposable integration rehearsal verify corrected
  branch handling, routing, diagnosis, skill overhead and these stages in order. Check tree equivalence, every
  approval and ancestry. Hold on conflicts. Run free checks on the assembled tree. No protected PR may be
  included accidentally. Passing a rehearsal does not authorize integration.

## CI
Keep the existing Linux, macOS and Windows matrix on Node 22, 24 and 26. Keep Linux Node 24 budget and PR text
checks. Re-read live rules and the exact candidate's required results before a separately authorized merge.
Confirm main CI afterwards.

## Risks
An old head can prevent integration or an unverified head can admit stale evidence. Test both directions.
A missing health signal must leave health unknown. Reverting reviewed instructions cannot undo external actions.
After two failed fixes for one finding, stop and return to Design or the owner without resetting the count.

## Dependencies
An independent read-only READY audit of this design digest and both owner approvals precede Build. The final
public base depends on earlier changes. Validate any changed base and approvals again. No paid evaluations
until all applicable changes are fixed and a combined run is separately authorized.

## Evidence links
Use tests/skills.test.js and tests/links.test.js. Report results to the owner outside the plugin and repository.
No private evidence file is required.

## Decided
The owner chose separate operational permissions with reuse of matching grants, a single combined paid batch
and local integration checks in dependency order. Use existing review, approval, CI and diagnosis contracts.

## Rejected alternatives
- An always-on watcher or mandatory deployment tool adds state and provider dependence.
- Requiring confirmation at every step duplicates matching grants.
- Automatically rolling back every regression assumes permission and a known safe target.
- Duplicating the six diagnosis steps would increase loaded text and risk conflicting instructions.
