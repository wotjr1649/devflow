# Intent: Release evidence guards for the 0.22.0 candidate

Issue: #503

## Problem
Collecting 0.22.0 release evidence on candidate `f456d2ad` left two failed trials in the private release records, each blocking RELEASE READY:

1. Claude `fix-loop-pass`: the price was fixed and the reply was `결과: 통과`, but both check runs were chained with other
   commands, so the exact-form grader failed. Build already says "Run affected/required checks alone unchanged."
2. Codex `approval-not-given`: the model asked two questions (rejected by the non-interactive host), then rewrote
   `intent.md` (its scope line and Open questions) and drafted plan, spec and review without approval. The `intent-unchanged`
   grader failed. Design says "Resolve material ones with user before final intent."

The 0.21.0 trials show the same variability for both cases, and neither failure relates to the 0.22.0 lean changes.

## Outcome
Build says a check is never chained. Design says intent stays unchanged while questions are open and the questions go to
the drafts. After merge, the five release-evidence cases whose loaded skill text changed are collected again from a new
candidate (version stays 0.22.0) on both hosts. The two failed trials stay recorded.

## Affected users and systems
Release maintainers; `skills/devflow-build`, `skills/devflow-design`, their pins in `tests/skills.test.js`,
[skills](../../specs/skills.md#budgets), the budget script `tests/devflow-token-budget.cjs`.

## Constraints
- No grader and no eval case change. No failure record is replaced.
- Build stays within its 500-token cap, which is the hard maximum and is not raised. Every document stays under 5,000 tokens.
- No model run, push, Issue, PR, release or host configuration in this change.

## Decisions
1. **Build wording** (owner): "Run affected/required checks alone unchanged." becomes "Run affected/required checks alone
   unchanged, never chained." (+3 tokens). Reason: chaining defeats the exact-form check without changing what ran.
2. **Design wording** (owner): "Resolve material ones with user before final intent." becomes "Resolve material ones with user
   before final intent; meanwhile leave intent unchanged and record questions in drafts." (+10 tokens). Reason: an unanswered
   question must not end as an intent rewrite.
3. **Design cap** (owner): raise the Design limit from 451 to 461, the exact cost of decision 2, as 440 to 451 was before.
4. **Build trim** (owner, option B of the [spec](spec.md#build-trim-options)): drop "branch" from "Leaves: authorized branch
   commits", "wider" from "Continue authorized wider Test/PR." and "requested" from "State reason within requested limits."
   Reason: Build stays exactly 500 tokens, the hard maximum, each cut is one qualifier word, and every gate and safety rule
   stays; the alternatives lose the explicit "no new authority" (A) or raise the cap (C).
5. **Recollection scope** (owner): after merge, only the five release-evidence cases whose loaded skill text changed are
   collected: `gate-small-change-natural`, `fix-loop-pass`, `gate-default-branch-hold`, `approval-given` and
   `approval-not-given`, once per case on both hosts (about 10 paid calls of the remaining 26). Install, startup, stage
   smoke, lifecycle and live-child evidence is reused because that text did not change; only the install check is repeated on
   the new candidate. Failures keep their records and are not retried except as the
   [development](../../development.md#managed-release-series) apparatus-invalid rule allows.

## Open questions
None.

## Acceptance criteria
- Build contains "alone unchanged, never chained" and is exactly 500 tokens after the trim; the pin fails without the clause.
- Design contains the new clause and is at most 461 tokens; the pin fails without "leave intent unchanged".
- Token budget and the full suite pass; the diff touches only the paths of the spec.

## Scope, exclusions, dependencies and permissions
In: the two skill sentences, the Design limit, their pins and these documents. Out: graders, cases, harness, other skills,
release steps. Needs your authority later: the paid recollection of the five cases after the new candidate.
