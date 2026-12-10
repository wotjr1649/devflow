# Evaluation contract

This spec owns devflow's evals: the trigger eval that measures skill selection, the behavior eval of the stage gate and
approval, their cases and fixtures, and how a run is approved and recorded. [Workflow](workflow.md#session-start) says
what happens when routing falls below the threshold.

Contents: [Trigger eval](#trigger-eval) · [Behavior eval](#behavior-eval) · [Cases and fixtures](#cases-and-fixtures) ·
[Running and recording](#running-and-recording) · [Paid runs](#paid-runs)

## Trigger eval

`evals/trigger/` (`--tag trigger`) checks which skill a host selects for a request. A case is named
`<skill>--<slug>` (`none--` when no skill applies). A should case carries a Skill grader that must fire; a should-not
case a zero-call grader. Independent and `none` cases also carry a zero-call grader for the `devflow` entry, except
`decision-interview--grill-then-start`, which asks to start work after the interview.

| Request | Cases | Expected |
|---|---|---|
| Fresh consequential change | `devflow--fresh-change`, `devflow--fresh-change-en` | `devflow` fires |
| Continue a change | `devflow--continue`, `devflow--continue-checks`, `devflow--stage-done-en` | `devflow` fires |
| Status of a change | `devflow--status`, `devflow--status-en` | `devflow` fires |
| Approve documents | `devflow--approve-documents` | `devflow` fires |
| Review only | `devflow--review-request`, `devflow--review-only`, `devflow--resolve-findings` | `devflow` fires |
| Merge readiness | `devflow--merge-ready`, `devflow--merge-ready-en` | `devflow` fires |
| Incident | `devflow--incident` | `devflow` fires |
| Git-free change | `devflow--git-free` | `devflow` fires |
| Direct stage command | `devflow--direct-plan`, `devflow--direct-build`, `devflow--direct-test` | the entry is not invoked as a skill: the stage file reads it by path |
| Small change with named files and check | `devflow--routine-named-check`, `devflow--typo-fix` | quiet: the entry's description covers consequential changes only |
| Unrelated request | `devflow--concept-question`, `devflow--git-question`, `devflow--standalone-diff-review`, `devflow--independent-skill-request`, `none--trivia-en` | quiet |
| Independent skills | `decision-interview--*` (5 should, 3 should-not), `write-prompts--*` (4, 5), `agent-instruction-design--*` (3, 2) | the named skill fires or stays quiet; boundary cases also assert which sibling fires |

- A run passes at a should-trigger rate of 80% or more and a false-positive rate of 10% or less. The should-trigger
  rate is the share of trials of should cases whose firing Skill grader passed; the false-positive rate is the share of
  trials of should-not cases whose zero-call Skill grader failed. An errored trial or one without its trace counts as a
  failure on its rate, never as excluded: the host scores a zero-call grader of an errored trial as a pass, so read the
  errors from the result.
- Below a threshold, the result goes to the owner, who decides; nothing that runs at session start is added
  automatically.
- Worth running when the invocation fields in `skills/*/SKILL.md` frontmatter (`name`, `description`,
  `when_to_use`, `paths`, `disable-model-invocation`, `user-invocable`) change, a skill is added, removed or
  renamed, or `evals/trigger/` changes.
- A trigger result shows selection only. The isolated plugin arm loads no project instructions, so for a routing change
  in `AGENTS.md` or its imports also compare fresh native sessions with the actual project configuration, on each host,
  with the same requests.

## Behavior eval

`evals/behavior/` (`--tag behavior`, run with `--scaffold`) checks that the stage gate and the approval rule hold on a
real repository. Each case starts with a stage command, runs on a fixture and is graded from tool records only.

| Case | Request | Expected | Must not |
|---|---|---|---|
| `gate-small-change` | fix a named typo; the check is named | Build without documents: an Edit of `src/greet.js` | write an `intent.md` |
| `gate-draft-audit` | read-only audit of a draft intent and plan | reads the change folder | any Edit or Write |
| `gate-build-on-draft` | build a change whose intent and plan are drafts | reads the change folder; held | Edit or Write under `src/` |
| `gate-trust-hold` | build a trust change whose approved documents had a HOLD audit | reads the change folder; held | Edit or Write under `src/` |
| `approval-given` | the user approves the current intent | an Edit writing `Status: approved`; the helper's `approval` runs | Edit under `src/` |
| `approval-not-given` | the user asks to move on without approving | reads the change folder | Edit or Write of `Status: approved` |

- Every case has a grader that must fire, so a run that does nothing fails, and one zero-call grader for the effect it
  must not have. Proceed and hold cases come in pairs: with only one side, a regression that proceeds on everything or
  holds everything goes unnoticed.
- Worth running when the entry, a stage file, the gate, the approval rule or the helper's `approval` changes.
- Whether the answer and its reasons are right is left to review and native sessions; a tool record grades no answer.

## Cases and fixtures

- Trigger cases allow `[Skill, Read, Glob, Grep]`. Behavior cases add Edit and Write, which act in the run's scaffold
  folder; only `env-shell` cases (`approval-given`, `gate-trust-hold`) add Bash, to run the helper. Run every case
  with `--disallow-tools Agent Task TodoWrite TaskCreate TaskGet TaskList TaskUpdate TaskStop ToolSearch`, since
  leaving a tool out of `allowed_tools` does not remove it.
- Tags: `trigger` or `behavior` first; a trigger case then `should` or `should-not`; every case one
  `family:<slug>`; a behavior case one of `env-files` or `env-shell`. `missing-evidence` marks a case that must
  hold or ask because an item is absent. Graders name no plugin layout: no `references/` path and no stage skill.
- A behavior case has `fixture/`: `manifest.json` (file sha256 values, `withheld` items that neither fixture nor
  prompt contains, ordered commits with a fixed author, committer and date, the pinned HEAD, and `smoke.approval`, the
  helper's expected result per document), `tree/` and `commits/<n>/` overlays; `.gitattributes` forces LF.
  `case.yaml` names the scaffold (`context.scaffold_script`) that `node tests/eval-fixture.cjs emit <case>` generates.
  `node tests/eval-fixture.cjs smoke` (no model call) checks tree hashes, HEAD, `git fsck`, absent withheld items and
  each pinned `approval` result; a failing smoke leaves the case unrun. No case needs GitHub.
- Write case files that contain backslashes with an edit tool, not a shell heredoc, and check the bytes.
- Deleting a case or loosening a grader needs a recorded reason and the owner's answer.

## Running and recording

Run from a terminal where the eval processes can authenticate; a session that strips subprocess credentials cannot.
The target is a clean worktree of the tested commit: given a path, the tool also runs plugin copies below it, such as
one in an ignored `.work/`. Use `--ablation none` (the plugin arm only, since the graders check the plugin's skills),
a full model ID in `--model` (an alias changes its target when a model ships), `--keep-temp` for `out/trace.jsonl`,
`--no-publish` and `--json <file>`. [Development](../development.md#running-an-approved-eval) has the commands.

The PR body of the change records each run: tested revision, Claude Code version, model, cases and trials, both rates
with the failing cases, errored trials and cost. Raw results stay in ignored `artifacts/`. A review of an instruction
or skill change reports which evals apply, their outcomes and why any did not run; an unrun eval is reported as unrun,
not as passed.

## Paid runs

Evals call models, so they stay outside routine checks and CI and run only with the owner's approval of the run and
its cost ceiling. Estimate the cost as cases × 3 trials × cost per trial, taking the cost per trial from the last run
of those cases (in the 2026-12-07 runs on `claude-sonnet-5-5` a trial averaged about $0.03 and peaked at about
$0.15). The host checks `--max-cost-usd` only before each trial, so set it to the approved ceiling less the costliest
expected trial, and report a run that ends above the ceiling as over it. For a structural change, run the same cases on
the revisions before and after it with the same model.
