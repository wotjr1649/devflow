---
name: devflow-test
description: Runs Test. Use when explicitly invoked.
disable-model-invocation: true
---

# Test

Apply [devflow](../devflow/SKILL.md) first. Read unless current.
Before choosing checks or asking, read [restraint](../devflow-restraint/SKILL.md).

Reads: the diff from the merge base (full first, a delta only as allowed below), approved docs or agreed request, base REVIEW.md.
Leaves: PR/report with reviewer, scope, head SHA or file hashes, findings and handling.

## Independent review

- Brief a fresh read-only agent without author context per [Delegation](../devflow/references/delegation.md).
  Supply criteria, base, head, diff, contracts and base review rules, never an expected verdict.
- Label author-context reviews and forks same-context. Neither counts as independent.
- Check acceptance, regressions, weakened or removed checks and edits beyond planned files or contracts.
- The first independent review reads the full merge-base diff. A later fresh review may read a delta only if it cites an
  earlier complete review judged adequate (reviewer, scope, base, reviewed head or file hashes, evidence conditions) and
  covers every change since that revision plus affected callers and tests. A scope or contract change, a changed
  REVIEW.md, a different base, an evidence gap or an uncitable earlier review makes it full. Brief a later review with
  the cited one.
- Each review records its own head.
- Check each criterion in reverse for the forbidden outcome, the boundary and the omitted effect.
- Findings need file:line and input/state/outcome verified against callers/tests. Label gaps uncertain.

## Findings

Verify findings against code. Fix, refute with evidence or justify deferral. Only users decide follow-up Issues
and disputes over criteria, trust or data. Review changed scope or files anew. Exceptions
require proof that commits only merge the default branch with identical diff, change a change folder's `approval.json`
or move a change folder unchanged. Record both heads. Recheck CI.

On a failure read the [diagnosis](../devflow/references/diagnosis.md) reference as needed.

## Exit

- [ ] Record independent review and revision for current head.
- [ ] Record each fix, refutation or deferral.
