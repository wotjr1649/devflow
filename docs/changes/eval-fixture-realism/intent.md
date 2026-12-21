# Intent: Realistic eval fixtures and an eval spec split

Issue: #543

## Problem
Two behavior fixtures differ from real use and add noise to paid evals. The three independent-skill cases start on the
default branch, so `write-prompts-no-execute` fails on the branch hold rule, not on the skill (head 0/3, main 1/3). The
`approval-given` repository has no `origin/HEAD`, so `approve --commit` skips and the model spends extra calls on a
manual commit (#539, closed: the host handles it). `docs/specs/eval.md` is at 4,998 of 5,000 tokens, so no case can be
added. README and design documents still call the no-document level "small change".

## Outcome
- The three independent-skill cases start on a task branch; `approval-given` has an `origin/HEAD` naming `main`, as a
  clone has.
- The Behavior eval section lives in its own spec with room to grow; `eval.md` keeps a pointer heading.
- README and `docs/design` use "routine change".

## Affected users and systems
Paid eval runs; `tests/eval-fixture.cjs` and the four case fixtures; `docs/specs/eval.md`, a new
`docs/specs/eval-behavior.md`, `docs/specs/workflow.md` (contract owners); `tests/evals.test.js`; README and
`docs/design`.

## Constraints
- Branch, approval and gate rules stay; `gate-default-branch-hold` and `approval-not-given` fixtures are unchanged.
- The helper is unchanged; its skip path stays covered by the existing unit tests.
- The moved section stays byte for byte, apart from relative links; old anchors keep resolving.

## Decisions
Owner (single-select UI, 2026-12-21): leave #539 to the host and make fixtures realistic; move the three independent-skill
fixtures to a task branch; clean the old name. Proposed: the manifest field `origin` and the verbatim split, following
the cycle-lite moves.

## Open questions
None.

## Acceptance criteria
1. `node tests/eval-fixture.cjs smoke` passes; the three cases build on a non-default branch and `approval-given` has
   `refs/remotes/origin/HEAD` pointing at `refs/remotes/origin/main` at `main`'s commit; generated scaffolds match.
2. `eval-behavior.md` holds the Behavior eval section verbatim; `eval.md` links it and both stay under 5,000 tokens.
3. No "small change" naming the level remains in README or `docs/design`.
4. `node --test tests/*.test.js`, the budget check and `git diff --check` pass.
5. A paid smoke on the head (Sonnet, owner ceiling) runs `write-prompts-no-execute` and `approval-given` 3 times each.

## Scope, exclusions, dependencies and permissions
Out of scope: the helper, skill text, other fixtures, decision-interview work. The paid smoke needs the owner's ceiling.
