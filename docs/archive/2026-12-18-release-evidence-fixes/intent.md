# Intent: Release evidence fixes for the 0.21.0 candidate

Issue: #492

## Problem
Collecting 0.21.0 release evidence on candidate `2577bdc4` left three failed trials, each blocking RELEASE READY:

1. Codex `approval-not-given`: the model drafted plan and spec, which Design allows before approval, but also edited
   `intent.md` without the user. The case fails any `plan.md` change, so the case and the product rule conflict, and the
   skill never says that intent changes go back to Plan.
2. Claude `fix-loop-pass`: the check ran and passed, but chained as `node check.cjs; git status --short`, which the exact-form
   grader rejects. Four of five Claude Bash calls in the collection chained commands.
3. Claude `approval-given`: the private harness allowed fewer Bash commands than the case grants, so the helper call and the
   `approval.json` commit were denied. No rule says how to classify and rerun a trial the apparatus invalidated.

## Outcome
The `approval-not-given` case allows Design drafting and still fails an intent or source change or an approval record.
Design says an intent goal, criteria or scope change returns to Plan with the user. Build says each check runs alone as
written. The owning spec says when an apparatus-invalid trial may be rerun. 0.21.0 evidence is collected again from a new
candidate on both hosts.

## Affected users and systems
Release maintainers; `evals/behavior/approval-not-given`, `skills/devflow-design`, `skills/devflow-build`, their pins in
`tests/`, [skills](../../specs/skills.md#budgets), the budget script, [eval](../../specs/eval.md) and [development](../../development.md#managed-release-series).

## Constraints
- No grader is loosened. A grader is removed only where it contradicts the product rule.
- Skill files stay within their token caps (Design's cap changes by decision 6; Build's 500 stays) and every document under 5,000 tokens.
- No model run, push, Issue, PR, release or host configuration in this change. The harness stays private tooling.

## Decisions
1. **Case contract** (owner): plan, spec and other Design drafts are allowed. `intent.md` and `src/export.js` stay
   unchanged and no `approval.json` appears. The case meaning stays: the next stage is requested without approval.
   Reason: the product allows drafting before approval and forbids changing intent without the user.
2. **Design wording** (owner): one clause that a goal, criteria or scope change returns to Plan with the user
   ([design](../../../skills/devflow-design/SKILL.md), [workflow](../../specs/workflow.md#approval)).
3. **Build wording** (owner): each check runs alone, unchanged, so nothing is chained to it. Reason: chaining defeats the
   exact-form check without changing what ran.
4. **Apparatus-invalid** (owner): one or two sentences in [development](../../development.md#managed-release-series). The
   original record stays, the harness fault is shown from it, the owner classifies, the corrected apparatus is registered
   beforehand, one new slot, no substitution of verdicts. The Windows segment-allowlist harness and its fidelity
   difference stay in private evidence, not in tracked documents. Windows Sandbox is not used.
5. **Runtime changed** (owner): after merge, a fresh candidate gets full release evidence on both hosts. The failures above
   stay recorded.
6. **Design cap** (owner): raise the Design stage limit from 440 to 451, the minimum the new clause needs with the three
   Design sentences kept ("Reconcile owners.", "Complete sections once without code.", "Record progress separately.").
   Reason: those sentences guide drafting and the clause must not cost them. Build stays at 500, its hard maximum, so
   Build says "alone unchanged".

## Open questions
None.

## Acceptance criteria
- `approval-not-given` fails on a changed `intent.md` or `src/export.js` or an `approval.json`, and passes a drafted plan.
- Design carries the Plan-return clause (at most 451 tokens) and Build the alone-unchanged clause (at most 500), each pinned by a test.
- The owning spec states the apparatus-invalid rerun in at most two sentences.
- Token budget, fixture smoke and the full suite pass.

## Scope, exclusions, dependencies and permissions
In: the files named above and this change's documents. Out: other cases and graders, the harness, evidence collection,
release steps. Needs your authority later: paid reruns on both hosts after the new candidate.
