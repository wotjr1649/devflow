---
name: devflow-test
description: Reviews a change independently and settles each finding. Use when explicitly invoked.
disable-model-invocation: true
---

# Test

Read [devflow](../devflow/SKILL.md) first unless this conversation already read it; the session-start core is not the entry.

## Inputs
- The diff from the merge base: the full diff first, and a delta only as the review steps allow.
- The approved documents or the agreed request, and the base's `REVIEW.md`.

## Steps

### Independent review
- When this session neither wrote the change nor briefed its implementation, review it here; otherwise brief a fresh read-only agent. Give that agent no author context, follow the delegation reference, and supply the criteria, base, head, diff, contracts and the base's review rules, never an expected verdict.
- Label reviews that carry the author's context, and forks, as same-context. Neither counts as independent.
- Check acceptance, regressions, weakened or removed checks, and edits beyond the planned files or contracts. Check the diff against the approved documents: for a consequential change that is not trust or security this replaces a separate design review.
- The first independent review reads the full merge-base diff. A later fresh review may read a delta only if it cites an earlier complete review judged adequate (reviewer, scope, base, reviewed head or file hashes, evidence conditions) and covers every change since that revision plus the affected callers and tests. A scope or contract change, a changed `REVIEW.md`, a different base, an evidence gap or an uncitable earlier review makes it full. Brief a later review with the cited one.
- Each review records its own head.
- Check each criterion in reverse: the forbidden outcome, the boundary and the omitted effect.
- A finding needs a file:line and an input, state and outcome verified against callers and tests. Label gaps as uncertain.

### Findings
- Verify each finding against the code. Fix it, refute it with evidence or justify deferring it; when the user's request grants no edits, report the findings and stop. Only the user decides follow-up Issues and disputes over criteria, trust or data.
- Review a changed scope or changed files anew. The exceptions need proof that the new commits only merge the default branch with an identical diff, change a change folder's `approval.json` or move a change folder unchanged. Record both heads and recheck CI.
- On a failure, read the diagnosis reference as needed.

## Checks
- [ ] An independent review and its revision are recorded for the current head.
- [ ] Each fix, refutation or deferral is recorded.

## Output
A pull request or report naming the reviewer, the scope, the head SHA or file hashes, the findings and how each was handled.
