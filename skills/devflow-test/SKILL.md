---
name: devflow-test
description: "Runs devflow Test: independent review and findings. Use when the user runs this command."
disable-model-invocation: true
---

# Test

Read [devflow](../devflow/SKILL.md) first unless current version loaded. Follow its rules and safeguards.
Helper: `../devflow/scripts/devflow-check.cjs`.

Reads: the diff from the merge base (full first, a delta only as allowed below), the approved documents or agreed request, the project's REVIEW.md as of the base.
Leaves: review evidence in the PR body, or the report: reviewer, scope, reviewed revision (head SHA, or file set with
content hashes), findings and their handling.

## Independent review

- Run it in a fresh context: a new agent without the author's conversation, briefed per
  [Delegation](../devflow/references/delegation.md) with the criteria, base, head, diff, contracts and review rules as
  of the base, but no expected verdict. The reviewer only reads and reports.
- Label author-context reviews and forks same-context. Neither counts as independent.
- Check acceptance, regressions, weakened or removed checks and edits beyond planned files or contracts.
- The first independent review reads the full merge-base diff. A later fresh review may read a delta only if it cites an
  earlier complete review judged adequate (reviewer, scope, base, reviewed head or file hashes, evidence conditions) and
  covers every change since that revision plus affected callers and tests. A scope or contract change, a changed
  REVIEW.md, a different base, an evidence gap or an uncitable earlier review makes it full. Brief a later review with
  the cited one.
- Each review records its own head.
- Check each criterion in reverse for the forbidden outcome, the boundary and the omitted effect.
- Each finding names file and line and a failure scenario (input, state, outcome), checked against callers and tests;
  label one without them uncertain.

## Findings

Verify findings against code. Fix, refute with evidence or justify deferral. Only users decide follow-up Issues
and disputes over criteria, trust or data. Review changed scope or files anew. Exceptions
require proof that commits only merge the default branch with identical diff, change a change folder's `approval.json`
or move a change folder unchanged. Record both heads. Recheck CI.

On a failure read the [diagnosis](../devflow/references/diagnosis.md) reference as needed.

## Exit

- [ ] An independent review of the current head, recorded with its revision.
- [ ] Every finding fixed, refuted or deferred, with the outcome recorded.
