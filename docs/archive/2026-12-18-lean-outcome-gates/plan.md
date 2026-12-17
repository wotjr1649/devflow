# Plan: Implement and review lean qualification

## Goal
Implement the [spec](spec.md) with the existing checks and the least new policy.

## Files and order
1. AC1. Update entry, optional reference, README, distribution, workflow, skills, packaging, builder and
   corresponding skill, package and budget checks. Exercise stale and legacy controls. Check both hosts'
   package structure without installing. Reduce duplication before adding text.
2. AC2. Change Design, selection guidance, target pair and tests/evals.test.js together. Keep observed outcomes
   separate from diagnostic tool signals. Record the reason for the two removed graders and verify controls.
3. AC3. Extend evals/serial-trigger.cjs and its tests. Reuse the existing ordered trace and callback boundary.
   No host launcher, policy service, command parser or new dependency. Prove later callbacks stay blocked
   on every adverse path and the operator cannot excuse a write or modify a grade.
4. AC4–5. Update eval and development guidance in place. Reuse the frozen paired inputs and existing encoder.
   Compare pre-port, prior and current variants, separate external hook estimates, scan repeated instructions,
   and test a paired comparison offline outside the package. Assess reuse, focused edits and checks against
   observable evidence. Report residual risks and independent review separately.

## Git
Local integration/skill-token-savings at 22d9e0bd59a937a469d3281b7a65a4911d081667. Commit approval alone.
Keep active records pending live qualification. Do not amend approved documents.

## Inputs and conditions
Windows, clean checkout, the 3880266 per-item baseline, pinned synthetic cases and redacted historical traces.
No execution of third-party plugin code. Use read-only sources and matched configurations.

## Commands and expected assertions
Show old behavior failing new focused tests, then pass them. Run node tests/devflow-token-budget.cjs,
node tests/eval-fixture.cjs smoke, git diff --check and node --test tests/*.test.js. Preserve assertions,
record skips and require zero failures or cancellations. Check approval and review the complete local change.

## CI
The remote head stays unchanged. Its results cannot transfer to this implementation.

## Risks
Treat an ambiguous denial as a stop. Prevent loss of direct invocation safety during compression.
Keep the two-fix limit per finding. Avoid claiming a runtime benefit from static checks.

## Dependencies
Sol trust audit and owner digest approval precede implementation. Sol reviews the resulting diff.

## Evidence links
Use the affected tests and external local comparison report. No private traces or environment details in Git.

## Decided
No live budget, no legacy aliases, no implicit startup behavior.

## Rejected alternatives
A shell string allowlist cannot prove nonexecution. A universal path grader rejects valid work.
A token-only score can reward incomplete code.
