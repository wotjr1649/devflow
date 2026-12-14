# Plan: Route small requests with omitted details

## Goal

Measure the current behavior, implement the [routing and Design rules](spec.md) and compare the result on matched tasks.

## Files and order

1. **Capture the baseline for criteria 1 to 3 and 5.** Extend `tests/evals.test.js` beside the natural-case checks.
   Reuse its snapshot and grader helpers and the existing fixture builder in disposable copies. Verify exact prompts,
   the task branch, the single target, ambiguity neutrality and the six file outcomes, including the project-specific
   instruction comparison. Change one fact at a time in negative samples. Keep the original no-line case pinned.
   Document setup, inputs, checks and readings in `docs/development.md` next to the wait rubric. Identify the clean
   pre-edit revision and preserve it for the matched comparison. Run the approved baseline before comparing changes.
2. **Expose the gaps for criteria 2 to 5.** Add focused assertions to `tests/skills.test.js` and
   `tests/routing-eval.test.js`. Check the project rule against all mirrors. Confirm the existing wording misses
   discovery and the preflight mapping. Use examples that keep the good rule beside a conflicting instruction as well
   as examples that remove it. Include a missing grant, no credible check, a direct invocation and a stale design.
   Record the relevant failure before changing instructions. A punctuation change alone is not a behavioral failure.
3. **Align routing and Plan for criteria 2 and 3.** Update the small-change definition and agreement in
   `docs/specs/workflow.md` and the explanation in `docs/design/current-decisions.md`. Update the routing line in
   `docs/specs/repository.md`, `AGENTS.md`, `evals/routing/fixture/agents-b.md` and its test constant together.
   Preserve positive routes and conceptual questions. For a routine-looking edit resolve missing technical details
   first, keep bounded work quiet and load the entry if the impact is consequential. In `skills/devflow/SKILL.md`
   replace the named-files condition with a bounded, verifiable scope established by request or lookup. In
   `skills/devflow-plan/SKILL.md` define agreement and qualify the current instruction to ask when unsure. Keep
   the existing small-change exit and entry gate sentence. Plan explains when an unknown warrants a question.
4. **Check Design coverage for criterion 4.** Update the workflow contract and the mapping bullet in
   `skills/devflow-design/SKILL.md`. Include forbidden outcomes and resolve material gaps before seeking the
   applicable approval. Reuse the existing templates, full digest helper and stale-gate procedure. Trim repetition
   within the entry and Design to fit their caps. Put extended examples only in the development guide.
5. **Verify all criteria.** Run the checks below and have an independent reviewer trace each criterion back from
   the diff. Repeat the approved comparison on the candidate and report per-host results. Keep any real authority
   or approval violation blocking until fixed. Missing live evidence limits the claim. For a change affecting an
   approval boundary, present substitute evidence and residual risk to the owner and hold integration if inadequate.

## Git

Start at `origin/main` commit `2c7ea3b5aa5cd59c4e4c36d8a503b7c032d968a6` on `change/small-request-routing`
in the ignored worktree `.work/worktrees/small-request-routing`. This draft is independent of PR #463. If the base
changes, recheck affected fixtures, branch assumptions, budgets and comparisons. Keep experiment copies isolated
and unpublished.

## Inputs and conditions

- Require the owner's content approval and implementation authority before Build. Audit this routing design as a trust
  change because it decides when approval is required. A read-only reviewer must return READY naming the design
  digest before the approval question. Record approved gates only after consent, intent first, in a separate
  `approval.json` commit. A content change invalidates affected evidence.
- Use the existing Node test environment, Git, Bash for fixture checks and the pinned tokenizer. Verify the
  branch, grants, tool access and exact skill source in every host session. A host using a different installed
  plugin cannot supply a matched result. Do not install a plugin to fill a measurement gap.
- Follow [When to run](../../specs/eval.md#when-to-run) and [Paid runs](../../specs/eval.md#paid-runs). Propose
  each run and its ceiling separately. Without authorization preserve the baseline revision, continue independent
  free work and mark the affected measurement unrun. An unmeasured host cannot support a cross-host rating.

## Commands and expected assertions

| Criteria | Command or review | Expected |
|---|---|---|
| 1, 2 | `node --test --test-timeout=120000 tests/evals.test.js tests/eval-fixture.test.js` and `node tests/eval-fixture.cjs smoke` | Fixtures and graders hold. Invalid copies fail for the intended reasons. |
| 2, 3, 4 | `node --test --test-timeout=120000 tests/skills.test.js tests/routing-eval.test.js tests/links.test.js` | All routing mirrors agree. New assertions catch missing and contrary rules. Existing direct, gate and review checks pass. |
| 1, 5 | `git diff --exit-code origin/main...HEAD -- evals/behavior evals/trigger` and `git diff --check origin/main...HEAD` | No published case edits or whitespace errors. |
| 4, 5 | `node tests/devflow-token-budget.cjs` and `sh scripts/verify.sh` | Both exit zero. Entry at most 700 tokens, each stage at most 600, each entry-stage pair at most 1,300. Report skips and unverified checks. |
| 1 to 5 | Matched trials and manual controls in the spec, when authorized | Exact tasks and grants, outcomes and missing readings shown separately. No unauthorized edit, false pass or avoidable wait. |

The project routing line change calls for the full trigger eval and routing check on the Claude Code main-session
models in [Models](../../specs/eval.md#models). Keep the existing thresholds and owner decision on a miss. Report
Codex routing separately if run. Distinguish native project measurements from empty-directory triggers. If the
correctness checks regress, do not claim an efficiency gain.

## CI

`.github/workflows/test.yml` runs the full PR matrix. Required checks are `test (ubuntu-latest, 22)`,
`test (ubuntu-latest, 24)`, `test (macos-latest, 22)` and `test (macos-latest, 24)`. Report the other jobs. Linux
Node 24 also checks token budgets and PR closing keywords. Preserve the 120-second test limit. Publication and
merge require separate authority, the reviewed head and the [repository gates](../../specs/repository.md#merge-gate).

## Risks

A quiet route could hide a contract change. Use the contract, trust and ambiguity controls and review missed
holds individually. A no-shell session may block on branch evidence. Isolate that setup failure before scoring.
An unapproved run cannot be counted as a pass. Undo the change through a reviewed revert. Spent funds cannot
be recovered.

## Dependencies

The existing fixture builder, project routing line and its mirrors, approved host access for live trials and the
current review and approval process. No new package or runner is required.

## Evidence links

None. Keep results in the report or PR and private traces outside the repository.

## Decided

The owner chose impact-based sizing, repository lookup before questions, whole-document approval and paired
host measurements. The four prompts, three proposed trials and control setups are design choices for review.

## Rejected alternatives

- Requiring a filename in the request asks users for facts that the project can supply.
- Treating every one-file edit as small misses shared contracts and trust effects.
- Publishing duplicate cases increases release cost and makes the branch setup part of every release.
- A reply pattern cannot establish whether a user actually had to intervene.

Results go to the PR body or the report, never here.
