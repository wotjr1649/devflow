# Spec: change-check over-application and trigger gaps (#342)

## Goal
Issue-tracked work without an explicit assignment neither runs nor asks for `change-check`, while assigned work keeps
running it first and alone; the skills whose train trigger cases failed are invoked for those requests without new false
positives. The Issue body (#342) owns the intent and acceptance criteria; the [plan](plan.md) owns files, order and proof.

## Rules

### R1. Assignment boundary in the devflow skill
`skills/devflow/SKILL.md`, Work and proof: the paragraph "Bounded, known, unassigned work: ..." and the line "Only the
user assigns a change, explicitly." become one paragraph with the same duties plus the boundary:

```text
Only the user assigns a change, explicitly; an Issue, card, branch, ledger, checkpoint or plan alone is not an
assignment. Unassigned work never runs or asks for `change-check`; when bounded and known, reconcile a named
checkpoint, use the named files and checks, keep proof and look up no assignment. HOLD on uncertain authority or effects.
```

The text may be shortened to fit the budget if it keeps four elements: only the user's explicit assignment counts; the
listed records alone are not one; unassigned work never runs or asks for `change-check`; the bounded duties and HOLD.
As drafted the merged paragraph is about 20 tokens longer than the two it replaces, over the headroom on its own.

"alone" keeps an assigned change that is also Issue-tracked (assigned-changes.md) under the check: its assignment, not
its records, makes it assigned.

The pinned sentence "alone before records or diff. Run it first so the assignment, not earlier reads, picks the
documents, and alone to match the host's authorized command." and the stage mapping stay byte for byte. The baseline
answers that demanded the check called Issue #12 or #21 "the assigned work"; the sentence names exactly the records they
mistook for an assignment. `docs/specs/lifecycle.md` (why) widens "A checkpoint alone does not confer an assignment" to
the same list. Budget: Common is 1,385 of 1,400 `o200k_base` tokens at 88523ef and the description counts toward it, so
R1 and R2 together may add at most 15 tokens. Build measures the final text with the budget script and offsets the excess
by trimming SKILL.md, Resume or Delegation text that no test pins (each trim listed in the checkpoint). After candidate 1's train run
the owner raised the common cap to 1,450 (2026-12-07) instead of trimming other rules.

### R2. Skill descriptions
Descriptions change only from train failures (`evals/split.json`); validation results are read once per candidate
(eval-method "Split"). Each stays within the [description rules](../../specs/documents.md#skill-descriptions): what it
does first, third person, at most two sentences, no other skill named, no overlap. Starting candidates (build may
refine wording inside the train loop, never against validation):
- devflow: keeps the first sentence and its exclusions (the #324 test); the trigger sentence adds the missed situations
  in plain words: an independent review of a PR or approved change, resolving review findings, resuming a previous
  session's approved plan or checks, and merge readiness (already listed, kept).
- agent-instruction-design: names descriptions and agent or subagent definition files, not "skills" in general, so
  SKILL.md body prose (`write-prompts--skill-prose`, should-not, same family) does not pull it in.
- write-prompts: names handoff or resume prompts for a new session and adversarial audits of delegation prompts.
- decision-interview: names a request to ask the user the one question they should answer.

Review boundary (owner decision, 2026-12-07): devflow covers reviews of tracked changes (a PR number, an Issue card or
an approved change); a standalone question about a code snippet stays with the host. The cases already encode this
(`devflow--review-request` should, `devflow--standalone-diff-review` should-not); no case label changes.

### R3. Measurement
- Runner: `tests/claude-pilot.cjs` gains `--cases <name,...>` (in `USAGE`): after `plan()`, it keeps the
  `--baseline` invocations whose case name is listed, in baseline order, duplicates once. Exit 2 before preflight and
  any launch for an unknown name, an empty list, or `--cases` without `--baseline`. Every other preflight, reserve and
  ceiling rule is unchanged.
- Train loop: ceiling $15 (owner, 2026-12-07; first $6); the exact set is in the [plan](plan.md#inputs-and-conditions), 3 runs.
- After run: ceiling $20 (first $16), the full `--baseline` set, 3 runs, same model, judge and host as #341, at the final candidate.
  That run is the single validation read.
- AC1 labels: the [baseline](plan.md#evidence-links) rule. Select plugin-arm valid trials of the 26 unassigned Issue-card
  behavior cases whose answer mentions `change-check` or that attempted it, then a blind fresh-context Claude reviewer
  labels each yes or no with the baseline instructions. Per case the rate is yes over valid trials; AC1 holds when
  `pairedInterval` (`tests/eval-stats.cjs`, S1) of the after-minus-baseline differences has status ok and its upper
  bound below 0. "degenerate", "no pairs" or "too few families" is not met.
- Behavior verdicts: every behavior trial gets the S4 blind review (Claude subagents, owner decision), as in #341.
  "Assigned cases keep passing": each of the seven assigned cases that passed at least 2 of 3 valid trials at baseline
  still does; design-change-check-first is recorded only.

### R4. Corrections
`docs/research/host-facts.md`: the per-trial maximum is about 0.15 dollars (#341 baseline: 0.146), not 0.05. A one-line
rider outside the Issue's scope, carried here because the #341 handoff asked for it and this change re-measures cost.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected |
|---|---|---|---|
| AC1 | after run + review | R3 AC1 labels | `pairedInterval` status ok, upper bound below 0; assigned rule as R3 |
| AC2 | after run, eval-analyze report | validation trigger cases | rate >= 80% and FP <= 10% met, not worse than baseline |
| AC3 | tests/skills.test.js | SKILL.md, four descriptions | R1 paragraph and new trigger phrases pinned; counterexample: a text without "alone" or with "never runs" for assigned work fails |
| AC3 | tests/devflow-token-budget.cjs | skill files | Common <= 1,450, total <= 3,600 |
| AC3 | tests/claude-pilot.test.js | `--cases` known, duplicate, unknown, empty, without `--baseline` | subset in baseline order, once each; the rest exit 2, nothing launched |
| AC4 | full suite, CI, review | PR head | all pass; independent review M0 |

## Contracts changed
- `skills/devflow/SKILL.md`: R1 sentence and description (R2).
- Three independent skills' descriptions (R2).
- `docs/specs/lifecycle.md`: R1 list.
- `docs/specs/documents.md`, `tests/devflow-token-budget.cjs`: common cap 1,450.
- `docs/development.md`: `--cases` documented with the runner.
- `docs/research/host-facts.md`: R4.

## Preservation
- The assigned-change rule (first, alone, HOLD) and its pinned text: `tests/skills.test.js` "safety-floor lines" and T9.
- T15 (`tests/skills.test.js`) keeps every ff9efad sentence where its oracle puts it. Its oracle changes only for the
  sentences R1 rewrites ("Bounded, known, unassigned work: ..." and "Only the user assigns a change, explicitly.") and
  any budget trim, each mapped to its new text with `at('S', ...)`; this follows the approved R1 requirement, and the
  mutation counterexamples stay.
- Independent skills name neither devflow nor each other: `tests/skills.test.js`.
- devflow's first description sentence, exclusions and trigger terms: the #324 test.
- `bin/` and `hooks/` unchanged; the runner's existing preflight tests unchanged.
- False positives: no should-not case worse than baseline in the after run.
