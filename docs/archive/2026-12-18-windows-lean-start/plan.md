# Plan: Windows lean delivery through 0.20.0

## Goal
Implement the [spec](spec.md) as one corrective change, then integrate the reviewed stack and release.

## Files and order
1. AC1. Reproduce missing discovery with the current package. Extend tests/lean-session.test.js,
   tests/plugin-package.test.js and manifest checks. Replace the manual registration in hooks/ with
   one bundled definition and a bounded handler. Update scripts/build-plugin-package.cjs. Verify
   activation with the host, including paths with spaces, preloads, child events and recovery.
2. AC2 and AC3. Update skills/devflow, skills/devflow-build and affected AGENTS.md guidance with
   evals/routing/fixture. Use existing counterexamples in tests/skills.test.js and branch checks.
   Preserve equivalent evidence paths. Cover missing delivery, disabled tools and default-branch holds.
3. AC1–AC4. Align docs/specs/workflow.md, packaging.md and eval.md, docs/development.md, both READMEs
   and affected sources. Inspect all changed instructions, call sites, fixtures and shipped files for
   obsolete or duplicate content. Keep one source of the lean body. Keep previous approvals in Git history.
4. AC4. Run the checks below, independent Sol review and free delivery probes before a single bounded
   subscription series. Preserve serial warning state, exact input and outcome evidence, case and
   session identity, admission checks, usage counters and the initial defect history privately.
5. AC5. Validate original approvals, criteria, reviews and per-head checks. Archive completed folders
   unchanged on their own branches. Integrate in order, refreshing the base between PRs. Review the whole
   result before merging the integration PR. Make the matching 0.20.0 manifest bump in a separate
   release PR. Follow the packaging contract through release and isolated install verification.

## Git
Base 31e4510799bf4f7e094dd8d5eaa2f8cb0efe03de. Work in change/windows-lean-start in the integration
worktree. Commit approval alone. Preserve ancestry. Stack trigger-tool-boundaries, lean-outcome-gates,
lean-session-delivery, compact-skill-comparison, reconciled-evaluation, practical-workflow and this change
as separate PRs targeting the head branch of #465. Keep its existing Change and preserve #463 and #464.
Before shared actions require matching authority and evidence. Use a separate checkout for distribution.
Reapprove the narrow functional/research split in lean-outcome-gates, lean-session-delivery and
compact-skill-comparison in their individual release-stack branches. Retain prior records in history.
Use these revisions for integration. Each historical criterion is checked in its original scope.
Require separate proof for savings, unchanged technical checks for integration and a full final review.

## Inputs and conditions
Windows, trusted stock runtimes, Claude Code 2.1.347 and Codex CLI 0.177.4 or revalidated equivalents.
Use only dedicated profiles. Back up and replace only verified old manual lean registrations.
Never copy credentials. The user reviews any new hook or folder trust. Before migration compare
the live test configuration against the last generated definition and installed files. Record only
the relevant manual registration and key privately, never an entire authentication configuration.
Verify one active bundled handler and zero old registrations or hold. Use a local test response for
delivery and separate real sessions for behavior. Hold an affected path if trust or isolation is unproven.

## Commands and expected assertions
- Run node --test tests/*.test.js and git diff --check. Expect no failures or cancellations. Report skips.
  Run node tests/devflow-token-budget.cjs, node tests/eval-fixture.cjs smoke and approval checks.
  Build twice with node scripts/build-plugin-package.cjs and the full reviewed revision. Require identical
  package trees and verified runtime matches. Run the same focused negative checks before and after.
- On confirmed hosts exercise ordinary installation, control without delivery, startup, clear, child,
  resume, fork, compact, branch evidence and skill use. Compare actual tool events to outcomes and
  before/after state. Flag incorrect language, unnecessary lookups and unexplained tool failures.
- Up to 155 new subscription cases. Start with six prior-risk controls across Claude and Codex covering
  blocked main, task evidence, lean reuse and skill routing. Run blocked main on both hosts,
  project typo on Sonnet, branch target on Sol and a continuation on both. Use Claude Sonnet 5.5
  and Codex gpt-6.1-sol. Then 47 triggers and 11 routing prompts in each of A and B, once per
  condition, on each of Sonnet and Opus 5.5, plus 11 supported Sonnet file cases (6+94+44+11).
  Bind each case to its exact setup. Preserve machine evidence of attempts, denials, tool
  outcomes and branch observations without public raw logs. Require all mandatory
  outcomes, at least 80% required calls and at most 10% false positives per model. Record gaps separately.
  No POSIX host trials, paid comparison or hidden retry. Check Claude credit usage is disabled.
  Check Codex allowance and credit balance before and after each case. Stop on first debit,
  unavailable check, approaching limit, prohibited attempt or setup mismatch. No credit purchases.

## CI
Check closing keywords and dispatch the existing workflow once per authorized intermediate head.
Require current mandatory jobs from the expected app, independent review and merge-impact as applicable.
Use automatic main-target PR checks, refresh protection and refs before each merge and verify main CI.
Never retry without matching authority. Verify the tag, release, both marketplace entries and installed files.

## Risks
Stale trust, double delivery, protected branches or incomplete evidence block affected work. Stop and
report. Preserve previous verified catalog pins for any separately authorized rollback. Shared history,
model usage and public distribution cannot be undone by local cleanup.

## Dependencies
Independent design audit on the exact digest, explicit user approval, host and spending grants, and
separate release authority. No new service or evaluator.

## Evidence links
Use repository-relative paths for tests and a sanitized report for private results.

## Decided
Owner chose automatic discovery on trusted Windows installations, trial profiles only, existing role
and token constraints, subscription functional verification and release before external comparisons.

## Rejected alternatives
Manual registration misses ordinary installations. A per-message hook or saved mode adds work and
state. A billing benchmark cannot establish correct branch decisions.
