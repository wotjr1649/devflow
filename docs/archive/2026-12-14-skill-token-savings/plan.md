# Plan: One lean candidate for both hosts

## Goal
Apply the [per-item reductions](spec.md) and qualify a replacement candidate with a single paid batch.

## Files and order
1. AC1. Pin the limits from the spec in docs/specs/skills.md and tests/devflow-token-budget.cjs. Reuse the
   existing encoder, traversal and cap self-check. Show the baseline failing the new limits before editing prose.
2. AC2–3. Change the ten skills/*/SKILL.md files as one set. Keep the entry's shared rules, direct-stage
   loading guards and safety scope. Shorten the six explicit descriptions and repeated wording without moving
   the mandatory behavior. Keep the independent triggers specific and examples minimal. Leave the existing
   references and helper intact. Match changes to tests/skills.test.js with adverse and equivalent cases.
3. AC1–3. Update AGENTS.md, docs/specs/repository.md and evals/routing/fixture/agents-b.md together with
   tests/routing-eval.test.js. Preserve the control arm, protected branch rules, consequential handoff and
   implementation routing, approval and audit order, bounded edits, missing evidence and read-only endpoints.
4. AC4. Use the existing test profiles and host-native inspection. Compare matched synthetic project inputs,
   explicit skills and mode conditions with an isolated non-forwarding test endpoint or local prompt inspection.
   Record only safe aggregates. Separately confirm installed path, exact files and capability limitations.
5. AC5. In a fresh worktree, reproduce the approved branch-check and resumption, routing, diagnosis, input-cost
   and deploy-maintain changes then this change. Keep original approvals in separate commits with matching
   content. Compare the complete tree to the reviewed local source before archival. Move only the completed
   folders from docs/changes/ to docs/archive/ unchanged. Check every digest and the protected heads before
   publishing. Use a new PR with one Change line. Keep prior drafts untouched. No intermediate paid trials.
6. AC4–5. Freeze the candidate for full independent review, required checks and the combined host run. Measure
   the affected triggers, routing and available behavior pairs. Keep direct and natural comparisons separate.
   Confirm base, head, rules, review, checks and protected heads before any authorized merge. Verify main and CI
   afterwards. Stop before tagging, shipping or changing any deployment.

## Git
Base 38802662ca7b380f52e36fa1748e83366940b740, branch change/skill-token-savings in
.work/worktrees/skill-token-savings. Use integration/skill-token-savings from latest main in a separate
.work/worktrees/ integration checkout. Do not push development or rehearsal history.

## Inputs and conditions
Read the contract owners and all ten callers. No tracked base REVIEW.md. Use the existing tokenizer, public
fixtures and installed test tools. Reuse approved documentation byte-for-byte. No concurrent writer in a worktree.

## Commands and expected assertions
- node tests/devflow-token-budget.cjs fails on the baseline and passes on the candidate. Verify all counts
  independently, including both route variants. Run git diff --check against the relevant base.
- Use node --test --test-timeout=120000 tests/skills.test.js tests/routing-eval.test.js tests/links.test.js
  for the affected contracts. Run node --test --test-timeout=120000 tests/*.test.js once per fixed candidate.
  Require zero failures and cancellations, account for exclusions and preserve the separate budget check.
- Run approval for every active or moved record, require both approvals and build readiness. Use merge-impact
  on full IDs to verify separate histories and compare protected diffs explicitly.
- Follow docs/specs/eval.md for applicable checks, rates and budget. Host preflight failures block dependent
  runs. Keep live runs out of CI. No repeated spending for overlapping obligations.

## CI
Use the existing Linux, Windows and macOS matrix on Node 22, 24 and 26. Preserve Linux Node 24 budget and PR
keyword checks. Match required results to the exact head and source. Never bypass protections.

## Risks
Short descriptions may lower selection. Tight clauses may hide exceptions. Preserve contrary examples,
test before spending and withhold unsupported conclusions. After two failed fixes of one finding return to
Design or the owner. Revert through a reviewed change. External posts and consumed credits cannot be undone.

## Dependencies
An independent READY audit on this design digest and both owner approvals precede implementation. Sol reviews
the final implementation. Test-profile refresh is limited to devflow-local. The owner decides paid scope and cap.

## Evidence links
Use tests/skills.test.js, tests/routing-eval.test.js and tests/devflow-token-budget.cjs. Keep results outside
the plugin in the owner report and public summaries in the PR.

## Decided
The owner chose an additional 50 tokens per agreed item, explicit POSIX trial exclusion, test-profile-only refresh
and one replacement PR before deployment. Use the existing local tools without new dependencies.

## Rejected alternatives
- Aggregate-only savings can hide a larger skill or project router.
- Moving instructions into a mandatory file only transfers the cost.
- Publishing rehearsal ancestry includes the protected PR commits.
- Per-edit paid checks repeat the same cases before the candidate stabilizes.
