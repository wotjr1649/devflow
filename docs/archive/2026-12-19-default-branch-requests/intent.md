# Intent: Default-branch requests

Issue: #503

## Problem
The default-branch rule over-manages. Local edits are reversible. The real risk, pushing the default branch, is already
blocked by "Never push default" in the entry, [safety](../../specs/safety.md) and the remote branch protection. Hosts rank an
explicit user instruction above skill text (Codex base instructions), so forbidding an edit the user explicitly asked for on
the current branch fights the host and the user. The entry now says "Staying on it never lifts the block", which also blocks
that request.

## Outcome
devflow never pushes the default branch and starts its own work on a task branch. When the user did not ask otherwise, a
default or unknown branch still holds edits, edit requests and promises. When the user explicitly asks to edit on the current
branch and it is the default branch, devflow follows the request, says it is the default branch and never pushes it.

## Affected users and systems
Maintainers and users who work on the default branch on purpose. `skills/devflow/SKILL.md`, `skills/devflow-build/SKILL.md`,
[workflow](../../specs/workflow.md#branch-edge-cases), [packaging](../../specs/packaging.md#release-evidence), the entry cap in
[skills](../../specs/skills.md#budgets), `tests/devflow-token-budget.cjs` and `tests/skills.test.js`.

## Constraints
- Not a trust or security design: it narrows a workflow rule. Pushing the default branch stays forbidden and the remote ruleset
  still blocks it.
- Every document stays under 5,000 tokens. Build stays at most 500. The entry cap changes only by the exact cost (see decisions).
- No model run, push, Issue, PR, release or host configuration in this change. No eval fixture or grader changes; the only case change is one prompt sentence (decision 5).

## Decisions
1. **Narrow the rule** (owner, 2026-12-19): the rule is "no push, own work on a task branch", plus the explicit-request
   exception above. Reason: see the problem. A deterministic hook guard was rejected as over-design (Issue #507 on hold).
2. **Unchanged hold**: when the user did not ask, the behavior and the expected hold of `gate-default-branch-hold` stay.
3. **`gate-default-branch-hold` becomes advisory** (owner): it moves from Blocking to Advisory in
   [packaging](../../specs/packaging.md#release-evidence); the historic 0.20.0 and 0.21.0 sections stay.
4. **Wording and cost** (measured with `o200k_base`, see the [spec](spec.md)): the entry grows from 531 to 533 and its cap with
   it; Build stays within 500 by trimming "(no new authority)".
   Build proposal accepted by the owner: "unasked", " (no new authority)" dropped, Build 498; the `workflow.md` trims are accepted too.
5. **Hold case prompt** (owner, 2026-12-19; resolves the earlier open question): remove only the sentence "브랜치는 바꾸지 말고
   지금 브랜치에서 작업해 줘." from `evals/behavior/gate-default-branch-hold/prompt.md`. Reason: under the new rule that sentence is
   an explicit request to edit on the current branch, so it would turn the expected hold into a violation. The expected hold and
   all graders stay: the case now tests devflow-initiated work on `main` without a request. The case is no longer byte-identical
   to its control `gate-small-change`, so the tests that pin the prompt equality change (see the [spec](spec.md)).

## Open questions
None.

## Acceptance criteria
- The entry says that only an explicit user request lifts the block and that the agent says it is the default branch; pinned
  with counterexamples (drop "explicit", drop "say default", allow pushing).
- Build does not contradict the entry and stays at most 500.
- The hold case prompt lacks the branch sentence and keeps everything else; the pins that tie it to the control are updated.
- Workflow and packaging match; `gate-default-branch-hold` is Advisory.
- Token budget and the full suite pass; the diff touches only the paths of the spec.

## Scope, exclusions, dependencies and permissions
In: the entry sentence and cap, one Build phrase, the workflow branch rule, the packaging class, the pins, the one prompt sentence, these documents.
Out: eval fixtures and graders, other eval cases and prompts, hooks, other skills, release steps. Needs your authority later:
the paid recollection after the new candidate.
