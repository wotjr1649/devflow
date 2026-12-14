---
name: devflow-test
description: "Runs devflow's Test stage: independent review and findings. Use when the user runs this command."
disable-model-invocation: true
---

# Test

Read the [devflow](../devflow/SKILL.md) entry first unless it is loaded; its rules and safety apply here.
Helper: `../devflow/scripts/devflow-check.cjs`.

Reads: the diff from the merge base (full first, a delta only as allowed below), the approved documents or agreed request, the project's REVIEW.md as of the base.
Leaves: review evidence in the PR body, or the report: reviewer, scope, reviewed revision (head SHA, or file set with
content hashes), findings and their handling.

## Independent review

- Run it in a fresh context: a new agent without the author's conversation, briefed per
  [Delegation](../devflow/references/delegation.md) with the criteria, base, head, diff, contracts and review rules as
  of the base, but no expected verdict. The reviewer only reads and reports.
- A review in the author's context, or by an agent forked from it, is same-context: label it so; it never counts as
  independent.
- Check acceptance, preservation of existing behavior and checks, weakened or removed checks, and changes outside the
  plan's files and contracts.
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

Check each finding against the code, then fix it, refute it with evidence, or defer it with a reason (a follow-up Issue
only when the user decides). Take disputes about criteria, trust or data to the user. A change to the reviewed files
or scope makes the review stale, except a commit that only changes a change folder's `approval.json` or moves a change folder unchanged:
review the new head.

On a failure read the [diagnosis](../devflow/references/diagnosis.md) reference as needed.

## Exit

- [ ] An independent review of the current head, recorded with its revision.
- [ ] Every finding fixed, refuted or deferred, with the outcome recorded.
