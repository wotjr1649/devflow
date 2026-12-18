# Plan: Reduce recurring instructions and protect evidence

## Goal
Implement the [spec](spec.md) in bounded passes with the existing skills, tests and evaluation runner.

## Files and order

1. AC4. In tests/routing-eval.test.js reproduce status-zero failure and incomplete events beside successful
   controls. Update evals/routing/run.cjs, docs/specs/eval.md and docs/development.md together.
   Replace the old cost-only success fixture with a complete success and retain the old input as a negative
   control. Exercise classify, recordedCost, load detection and the saved output with synthetic events only.
   A failed attempt with known cost still counts. Test output collisions before any host call.
2. AC1–3. Capture the current token report. Cover paraphrases and adverse controls in tests/skills.test.js and
   tests/routing-eval.test.js before changing prose. Retain exact public names, commands, digest rules and formats.
   Test omissions, wrong actor, wrong checkout, wrong timing, contradictory clauses and legitimate exceptions.
   Keep original failure inputs fixed. Preserve the read-head grader, reported-switch controls, trust audit,
   rejection of default edits even with approval and two-failure stop across workers. Replace a wording
   assertion only after proving equal coverage.
3. AC1–3. Synchronize AGENTS.md, docs/specs/repository.md and evals/routing/fixture/agents-b.md.
   Keep agents-a.md unchanged. Preserve CLAUDE.md as a single import. Update docs/specs/skills.md and
   docs/specs/workflow.md with the entry. Document use and limits in README.md and distribution/README.md.
   Use tests/devflow-token-budget.cjs for counts, extending its output only where needed.
4. AC1–3, AC5. Edit each SKILL.md under skills/ using the table below. Reuse existing diagnosis, recovery and
   delegation references under their present conditions. Keep mode controls outside those references.
   Add only skills/devflow/references/full.md, with a 60-token cap, a conditional entry link,
   docs/specs/packaging.md and scripts/build-plugin-package.cjs and tests/plugin-package.test.js allowlists.
   Extend the budget test to include the optional path.
   Check both directions and invalid controls with synthetic examples before live host evaluation.
   In tests/skills.test.js cover the conditional link, reference budget coverage and required mode clauses.
   Static checks establish text and structure only. Exercise choices in fresh and continuing conversations
   on both hosts before claiming behavioral compliance.
5. AC6. Compare the final inputs and record changes, remaining risks and required host checks in the report.
   Run separately authorized host checks only on a frozen candidate. Keep the measurement report outside the plugin.

| Skill | Compression focus | Required control |
|---|---|---|
| devflow | consolidate stage lookup, evidence and optional guidance | handoff advice, target conflict, approval and safety |
| devflow-plan | combine lookup and sizing decisions | missing fact vs missing authority vs no credible check |
| devflow-design | combine reuse and coverage checks | stale digest, independent audit, both gates |
| devflow-build | remove duplicated branch and failure prose | direct checkout proof, preservation, two failed fixes across workers |
| devflow-test | align evidence reuse with Deploy | fresh full review, delta prerequisites, changed base |
| devflow-deploy | consolidate readiness and archive checks | exact head, merge authority, deployment scope and rollback |
| devflow-maintain | remove repeated diagnosis instructions | observation vs cause, repeated incident, regression test |
| decision-interview | shorten choice example and repeated waiting rules | one-line request, deferral, delayed or duplicate answer |
| write-prompts | combine audit definitions and report fields | read-only exception, non-author PASS, pass zero and two-pass stop |
| agent-instruction-design | shorten example and consolidate measurement | audit-only, host evidence, adverse and non-trigger cases |

## Git
Local base 4f52cdf098143788a0f591a37472e7b052d1a402. Branch change/skill-input-cost in
.work/worktrees/skill-input-cost. Never publish rehearsal history. Transfer only this change onto the integrated
main base and verify approval provenance, scope, checks and review again before any PR.

## Inputs and conditions
Use the same tokenizer, LF normalization, synthetic routing fixture and one clean worktree per writer.
Check actual host versions and loaded plugin revision. A mismatched installed Codex plugin cannot score a candidate.
Keep the original official branch grader separate from broader host evidence. No tracked REVIEW.md exists at the base.

## Commands and expected assertions
- Reproduce the three erroneous quiet results with focused synthetic tests. Rerun unchanged after the fix.
- During editing, run affected tests with node --test --test-timeout=120000 and the relevant named test files.
  Include tests/links.test.js and tests/plugin-package.test.js for link and layout changes.
- On the fixed head run node --test --test-timeout=120000 tests/*.test.js once. This is the suite in
  scripts/verify.sh. No failures or cancellations. Account for every exclusion.
- Run node tests/devflow-token-budget.cjs separately with the existing test dependencies. Confirm AC1 and all caps.
  Run git diff --check against the base. Require no whitespace errors. Keep implementation review independent.
- Per docs/specs/eval.md, a changed routing line or entry invocation requires full Claude trigger and routing checks.
  Changed independent descriptions require their trigger and boundary cases. Changed runners require free checks
  first and affected live cases with their controls. Record unrun obligations. Never start a paid run on this
plan alone.

## CI
PR merge result on Linux, macOS and Windows with Node 22, 24 and 26. Linux Node 24 also checks the token budget
and PR closing keywords. Confirm main CI after authorized integration. Missing or stale checks remain open.

## Risks
Compression can hide a stop or increase repeated reads. Keep authority rules inline and compare adverse cases
before and after. A repeated failure of the same finding stops after two unsuccessful fixes across workers.
Revert the affected local change as a unit through normal review. Already consumed input and spend cannot be recovered.

## Dependencies
An independent read-only audit must name the exact design digest before Build. The user approves both gates.
Live evaluation needs separate authorization. Resolve earlier branch and routing evidence before integrating.

## Evidence links
Tests live in tests/ and synthetic routing inputs in evals/routing/fixture/. No private evidence is committed.
Use the owner report for results and keep evaluation records outside the worktree.

## Decided
The owner chose conversation-scoped full and off, paired comparisons and recurring input first.
The design reuses existing host discovery, stage links, classification and checks. No new dependency is needed.

## Rejected alternatives
- A startup hook or mode file would affect unrelated sessions and add state.
- Repeating optional guidance in ten skills increases input and couples independent skills to the workflow.
- Moving mandatory safeguards behind a link would weaken the failure path when routing misses.
- Treating all descriptions as billed input or merging host results would hide differences in delivery.
