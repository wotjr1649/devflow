# Eval method

Statistics, calibration, reporting and cost stops for the evals; [eval](eval.md#reliability-rules) owns the outcome
records and rules these build on. **Proposal** marks a choice the owner may change.

## S1. Statistics
- **Family**: the cluster unit. `family:<slug>` is exactly one tag per case; full and variant prompts and language
  variants of one scenario share a family. The pilot task assigns them.
- **Weight and denominators**: each case weighs 1. A case's rate is valid passes over valid trials. The floor counts every
  started trial and scores invalid as fail; the ceiling scores invalid as pass. A case with no valid trial has no
  valid-only rate: it leaves that mean, stays listed ("no valid trial") and counts as 0 in the floor and 1 in the ceiling.
  With no valid case at all the headline is "not estimable". A family-weighted mean (each family weighs 1) is printed
  beside the case-weighted mean because family sizes differ.
- **Interval**: 95% by bootstrap over families (10,000 resamples, seed 341, percentile), with the cluster-robust t interval
  (families minus one degrees of freedom) as a cross-check; print both when they differ by over 5 points. With fewer
  than 5 usable families print "too few families" and no interval.
- **Boundary rule**: when every family agrees (all pass or all fail) the bootstrap and t intervals have zero width. The
  interval is then the Wilson interval with n equal to the number of usable families, marked "boundary".
- **Trigger metrics**: a should case passes when every grader passes. A false positive is a valid trial of a should-not
  case in which a quiet grader fails (a skill that must stay silent fired); a missed sibling is a product failure, not a
  false positive. A case's rate is its false positives over its valid should-not trials; the headline is the case-weighted mean, with
  the pooled rate printed beside it. Test a case that has both, and two cases with unequal valid counts.
- **Paired differences**: per case, rate B minus rate A (with against without arm; a later revision against the
  baseline), then the bootstrap and t intervals of the signed differences, never the Wilson fallback. If every family
  difference is equal, print "degenerate (all differences d)" with no interval and no verdict; with no usable pair print
  "no pairs". A case needs a valid trial on both sides or it is dropped and listed with its count.
  Model, judge, fixture hashes and run count must match or the comparison is refused.
- **Verdict**: for the 80% and 10% thresholds, "met" only when the whole interval is on the passing side, "not met" only
  when wholly on the failing side, else "undetermined". Three runs give no power guarantee; report the half-width.
- **Consistency**: per case, all valid trials pass and at least one passes, reported apart from the rates.
- **Split**: a fixed 60/40 train and validation split of trigger families, stratified by should and should-not and by
  skill, seeded and committed. Families whose failures were inspected (the #337 A0 misses) are train. Description edits
  use train failures only; validation is read once per candidate and never used to edit.

## S2. Report
Per host: host and model versions, judge ID, revision, cases and runs, cost; counts of the four records; per suite
and arm the rates with interval, floor, ceiling and invalid rate (trigger should, false positives, behavior trace and
decision, invocation, entry-first); per-case letters P, F, I, U with family; paired differences; consistency; dropped
graders; boundary attempts; contamination notes. Record counts sum to the planned trials.

## S3. Judge calibration (AC4)
Pin `--model` and `--judge-model` by full ID (an alias is refused), the same judge for both hosts. The pinned judge is
`tests/eval-judge.cjs`, whose replaced system prompt tells the judge that its own environment lines are not the graded
session's (#349); the host keeps those lines ([host facts](../research/host-facts.md)). A `claude plugin eval` score uses
the host's own judge, which this does not change: it stays a metric only, and a calibration re-judges those answers
with the pinned judge (for #349, a task-local script calling it). Two independent model
labelers, Codex (another model family) and a fresh-context Claude agent, each blind to the other, label 36 units
blind to arm, host and judge verdict: 12 healthy, 12 failing, 12 ambiguous, across at least 12 families and both
hosts. Units where both labelers agree are the reference; a unit where they disagree becomes unsure and is not decisive.
If fewer than 24 decisive units remain, the coordinator reports it and decides with the owner. A unit is a final answer,
tool record and one frozen rubric.
- **Sources**: fresh pilot trials and further fresh runs the owner approves. Surviving #337 Claude final answers and
  Codex folders are eligible only for `env-decision` cases whose rubric text is unchanged, and only the answer and judge
  evidence are used; no tool record is supplied for them.
- **Strata**: failing units come first from natural failures, preferring without-arm trials; ambiguous units are those
  where the judge votes split or the reviewer and judge disagree. If a stratum is short after the approved extra runs,
  calibration is insufficient and the baseline is held unless the owner approves a reduced set; never write a unit by
  hand. An approval of a reduced set must state the exact count per stratum, the required matches, the false-pass limit and the
  retest rule, and keep at least 8 failing decisive units and at most one false pass.
- **Threshold** (Proposal): at least 22 of 24 decisive units match (the same share, rounded up, when a stratum was
  enlarged and more units are decisive), with at most one false pass (the judge passes what the labeler failed). Ambiguous units are inspected, not gated. Print Wilson bounds and kappa.
- **On failure**: read every disagreement with the labeler, then rewrite the rubric (a new version) or move to a stronger
  pinned judge, and re-estimate on at least 24 fresh decisive units; units read during repair never count toward the
  retest. Until it passes, a rubric's judge score is a metric only.

## S4. Adjudication
The fresh-context reviewer's verdict on each run's final answer and tool record is the behavior evidence
([eval](eval.md#eval)). Every non-unrun behavior trial is reviewed, blind to arm. A reduced sample (for example every
judge-trace disagreement, every invalid trial and a seeded share of agreed passes) is a contract change that needs a
recorded reason and the owner's answer. Reviewer cost is inside the approved ceiling.

## S5. Cost accounting and stop
Each paid phase (event capture, probe, pilot, baseline, compaction) has its own owner-approved ceiling before it starts;
Claude also passes `--max-cost-usd` set to it. Codex cost is event usage times the owner's price table, recorded in the
checkpoint. Until the owner supplies that table, a Codex phase is bounded by an approved trial count instead, and the
metered Codex baseline is held until the pilot shows usage in every trial. A trial's cost is the agent run plus its judge
calls, one judge retry and its review; the grading and review of a launched trial stay reserved until they settle.
Reserve per trial: before pilot data, a seed of $0.50 for Claude (the largest of 606 #337 trials, judge included, cost
$0.16); after the pilot, the largest pilot trial cost x 1.5. Trials run one at a time. Before each launch, stop unless
spent plus every outstanding reserve plus the new reserve is within the ceiling; the rest is unrun. The host does not
cap one trial's cost (only `max_turns` and the timeout bound it), so this stop is estimate-based: the residual exposure
is the amount by which the last launched trial exceeds its reserve. That trial is recorded with its excess, the run
stops and the excess is reported; the owner approves this rule with the ceilings. Tests: a first launch without
pilot data uses the seed; a completed trial above its reserve stops the run and reports the excess.
