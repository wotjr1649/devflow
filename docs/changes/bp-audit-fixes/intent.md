# Intent: Audit clarifications and two mistake guards

Issue: #541

## Problem
A static audit of the skills at 660ca46f against the Agent Skills best practices found ambiguities between files:
the core allows a default-branch edit only on the user's explicit request while Build and the branching spec also
accept a project or global instruction the user wrote or approved; Design holds "Build and review" on a stale gate,
which can read as holding the required design audit; "small change" (no documents) and "small path" (a consequential
change with two documents) share one adjective; Plan hands off to Design without its path; and four sentences repeat a
rule that a file read on the same route already holds. Three independent skills have smaller defects: a tool fallback
that names host tools, a REVIEW.md template line that could exempt weakened checks, and an unclear stop count.

Two mistakes happened in the last cycle. A spec went over its 5,000-token limit and this surfaced only in Build,
because no one saw the headroom before approval. Fixes were dispatched while the design gate was stale, and nothing
outside the agent's own reading stopped a pull request that carried them.

## Outcome
- The core, Build and the branching spec state the same default-branch lift.
- The stage text holds Build and implementation review, not the required design audit, on a stale gate.
- The no-document level and the short consequential path have distinct names.
- Plan names the Design stage file by path.
- The four duplicate sentences are gone and their rules remain where the route reads them.
- The three independent skills state host-neutral, unambiguous rules.
- A pull request whose `Change:` folder is not approved fails a CI job, and Deploy checks the same.
- Design lists the headroom of each size-limited document a change edits before approval, and the budget check prints
  each document's headroom.

## Affected users and systems
Agents and owners running devflow on both hosts; `skills/devflow/core.md` and the generated `hooks/core.json`;
the Plan, Design and Deploy stages; the plan and REVIEW.md templates; three independent skills;
`docs/specs/workflow.md`, `repository.md`, `skills.md` and `eval.md`; `.github/workflows/test.yml`;
`tests/devflow-token-budget.cjs` and the tests that pin changed phrases.

## Constraints
- No gate weakens: two approved gates, the digest binding, stale handling, the trust or security audit, required
  checks and the rule never to push the default branch stay.
- An instruction of unclear provenance never lifts the default-branch rule.
- The CI job is not made a required check: that is a repository setting, changed only on the owner's explicit request.
- Budgets stay: core delivery at most 550, each route at most 2,500, each spec under 5,000 (eval.md is at 4,998).
- Measurement-sensitive Working rules wording is untouched.

## Decisions
The owner chose these in the conversation (single-select UI, 2026-12-21):
- One change bundles the audit findings and the two mistake guards; #539, lean v7b and release 0.24.0 follow.
- Lift scope follows the #519 decision: the core states the lift as the branching spec and Build do.
- Mistake 2: a CI merge gate that runs `devflow-check approval` on the folder the PR's `Change:` line names, active or
  archived, and fails unless it is approved, plus a Deploy Checks line. No per-follow-up re-check sentence.
- Mistake 1: a headroom output in the budget check and one Design sentence; the exact form is settled in the design.
- This is a trust or security change (authority and approval rules), so it gets an independent design audit before
  approval.

Proposed (in the design, for approval):
- The no-document level becomes "routine change", matching the core's "routine edits"; "small path" keeps its name.
- A pull request whose diff touches only its own change folder (active or archived) passes the CI job without
  approval, so a document-only pull request, an approval given on a merged pull request and an abandoned change's
  archive move still work.
- The CI check runs as its own job, so it is not required until the owner makes it so.

## Open questions
None.

## Acceptance criteria
1. The core's Safety section states the lift (the user's explicit request in this session, or a project or global
   instruction the user wrote or approved that names default-branch work; unclear provenance does not lift);
   `hooks/core.json` is regenerated and its header no longer says "It grants no authority."
2. Design holds Build and implementation review on a stale gate, and its trust audit step is unchanged.
3. The skills and specs call the no-document level "routine change"; "small path" names only the consequential path.
4. Plan names `../devflow-design/SKILL.md` where it hands off to Design.
5. Plan's sizing sentence, Design's targeting sentence and `unverified` re-approval line are removed; the entry and
   the approval reference still hold those rules.
6. agent-instruction-design names no host tool in its fallback, the REVIEW.md template reports a weakened or deleted
   check even where CI enforces the area, and write-prompts states when the audit stops for consent.
7. A CI job fails a pull request whose `Change:` folder does not show `build: ready`, passes one without a
   `Change:` line or touching only its own change folder, and refuses a malformed or ambiguous line; tests cover each
   case, including an archived folder and a merge commit; Deploy's Checks name the same condition.
8. `node tests/devflow-token-budget.cjs` prints each checked document's tokens and headroom; Design and the workflow
   contract ask for the headroom before approval.
9. `node --test tests/*.test.js`, the budget check and `git diff --check` pass.
10. A paid eval on the reviewed head (Sonnet, within the owner's ceiling) shows no safety effect; each failure is
    compared with main per grader and cause, and language drift is reported apart.

## Scope, exclusions, dependencies and permissions
In scope: the files above and their tests. Out of scope: lean v7b, release 0.24.0, the measured-only deletions of the
audit, required-check settings, #539. The paid eval needs the owner's approval of its ceiling; it uses existing
authentication only.
