# Plan: Free trigger and routing correction

## Goal
Implement the [rules](spec.md) and verify the [criteria](intent.md) without spending an evaluation budget.

## Files and order
1. AC1–2. Extend tests/skills.test.js and tests/routing-eval.test.js with missing, conflicting and valid
   controls. Correct the entry, Plan, all three independent descriptions and bodies, AGENTS.md,
   docs/specs/repository.md and fixture B. Check all ten skills and implicit descriptions.
   Assert each independent path rejects absent shell and write attempts without relying on the entry.
   A write-prompts save request with no writer returns an inline draft or a blocked save report, never a
   write claim or invocation. Preserve question-only output, no dispatch and all existing approvals.
2. AC3. Use the existing Claude one-case report and result conventions in evals/serial-trigger.cjs with
   synthetic Node tests. Reuse the existing read-only policy and result checks where applicable. Accept
   supplied decoded evidence, never open model-specified paths. Test first and later stop, forbidden tools
   despite denial, cost, identity and incomplete results. Document the callback and operator limits in
   docs/specs/eval.md and docs/development.md. Do not add host launchers.
3. AC4. Replay prior evidence outside the tree, verify gates and budgets, keep a separate report, request
   independent Sol review of the exact revision. Keep the draft and prior CI untouched.

## Git
Continue integration/skill-token-savings locally at 3b6a31790da90d1f00d9bd2cba6e4c34adb9a48b.
Record approvals alone. Keep this folder active pending live qualification. No shared writes.

## Inputs and conditions
Windows, Node, existing encoder and sanitized controls. Operator evidence remains outside the checkout.
The trigger SDK delivers events after a case, not a reliable pre-action permission mechanism.

## Commands and expected assertions
Run focused node --test on skills, routing and serial evidence. Show the old instructions fail new checks.
Run node tests/devflow-token-budget.cjs, git diff --check and node --test --test-timeout=120000 tests/*.test.js.
Require no failure or cancellation and list skips. Check approval. Verify no live model launch in offline
tests and confirm no next trial starts after a forbidden attempt.

## CI
Record the prior PR result separately. New local commits have no CI until a later authorized push.

## Risks
Compact text can erase a safeguard. A model may ignore a cue. One-case startup costs time. The caller must
honor the callback contract and charge actual usage. Stop after two failed fixes per finding.

## Dependencies
Independent READY audit of this design and owner approval before Build. No new permission for spending.

## Evidence links
Use the affected tests, local report and commit identities. Keep logs and private material out of the tree.

## Decided
Keep existing thresholds and model support. Do not retry misses or relax the required evidence.

## Rejected alternatives
Inspecting only after the suite permits further attempts. Prepending routing text to isolated cases changes
their inputs. Hiding a model or weakening the graders invalidates the comparison.
