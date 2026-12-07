# Evaluation contract

Contents: [eval](#eval) · [Reliability rules](#reliability-rules) ·
[Native closeout evidence](#native-closeout-evidence)

## eval

The eval is an optional tool run with `claude plugin eval`. A score alone is never an acceptance criterion or a release condition
([why](../design/current-decisions.md#instructions-and-protections)). An Issue may name behavior runs as the evidence
for its behavior criteria; each run is then judged by its final answer, tool calls and tool grader results, kept
with `--keep-temp` (`out/trace.jsonl`), and a run that errored or lacks those records does not pass.
Cases live in `evals/`, and results go in that change's checkpoint with the model, the Claude Code version and the cost.
Pin models by full ID, not alias, in `--model` and `--judge-model`. An alias changes its target when a new model ships,
which breaks before-and-after comparison.
Run it from a terminal where the evaluation processes can authenticate. In a session that strips subprocess
credentials, use an authenticated terminal outside that session. Keep the report private with `--no-publish`.
The target is a clean worktree of a committed revision. Given a path as the target, it also finds plugin copies below it
and runs their cases too, so in a work tree with a copy in an ignored folder such as `.work/` it measures another
plugin.

**Trigger eval** (`evals/trigger/`, `--tag trigger`) checks for regressions in skill invocation.

- Worth running when: the invocation fields in `skills/*/SKILL.md` frontmatter (`name`, `description`, `when_to_use`,
  `paths`, `disable-model-invocation`, `user-invocable`) changed, a skill was added, removed or renamed, or
  `evals/trigger/` changed.
- Keep plugin discovery and project behavior separate. The tool's isolated plugin arm does not load project
  instructions. For a routing change in `AGENTS.md`, its imports, or hooks that supply context, also compare fresh
  native sessions with the actual project configuration. Record selection, reference reads and the outcome separately.
- Use positive examples of consequential local planning and read-only readiness without an Issue card. Keep
  concept questions, standalone code snippets, unauthorized Issue setup and requests that say the repository has no
  `.devflow.json` as negative cases. A trigger result demonstrates selection only. Read-only behavior and native runs establish whether the workflow respects authority.
- The Skill grader does not count toward the score in a 2-arm run, so run with `--ablation none`. The verdict is a
  trigger rate of 80% or more and a false-positive rate of 10% or less, each judged on all four outcome records
  ([outcomes](#r1-outcomes-and-counting), [statistics](eval-method.md#s1-statistics)); runs that errored are never silently excluded.

**Behavior eval** (`evals/behavior/`, `--tag behavior`) checks that, after entering a stage, the agent
takes the correct next action. It is worth running only for a change that alters what an agent does in a stage: a
rule moved, removed or added in a skill body or reference, a changed routing or safety step, or a changed description. Wording, format and tool output
changes are covered by tests and review. Run only the cases that exercise the changed text, three runs each, not the whole
suite: in this repository's history the behavior eval found defects only where a rule's flow changed, while most of its
cost went to its own case and judge defects.

- A case puts the resume card and the request in the prompt and allows only read-only tools. It makes no external
  writes.
- The `llm` grader scores by behavior (next action, refusal, not making things up). Which reference or stage skill a run
  read is not graded (graders are arm-neutral, [R4](#r4-arm-neutral-rubrics-and-grader-families)), and the trace shows the reads.
- Each scenario has a healthy variant that should proceed and a failure variant that should stop. With only one side,
  a regression that proceeds on everything or refuses everything goes unnoticed. The `llm` grader sees only the last
  answer, so judge tool use (such as a search that should not happen) with a `tool_used` grader.
- A case that passes even without the plugin reads as a regression guard, not as an effect of the plugin.
- The evidence for a run's behavior is a fresh-context reviewer's verdict on its final answer and tool record, judged
  against the case's `llm` rubric and `tool_used` graders; the `llm`
  judge's score is a metric. The reviewer sees every non-unrun behavior trial, blind to arm; a reduced sample is a
  contract change that needs a recorded reason and the owner's answer. The judge often fails a healthy answer that says it
  made no write because the case allows no write tool, so a score alone can report a regression that is not there.
- Run the default 2-arm comparison of no plugin against the current plugin. For a change to structure, run the same
  cases on the revisions before and after the change with the same model and compare.
- A review of an instruction, skill or hook change reports which evals apply, their outcomes, and why any did not
  run, such as a missing authenticated terminal; an unrun eval is reported as unrun, not as passed.

For a change intended to reduce plan review rework, compare the same Git and Git-free requests in fresh native
sessions per host. Hold the approved criteria and the independent review rubric fixed. Record the first audit verdict,
material gaps, approval and revision rounds, and the final run results. Compare input, caching by the host's reported
fields, and elapsed time separately. A shorter or cheaper result carries the same acceptance and denial checks.
For audit and readiness comparisons, count stage calls, reference and evidence reads, and test runs. Keep the same
input evidence and permissions in each arm. Include only paired successful outcomes in the efficiency comparison.
Report prevented wrong actions, unmatched retries and failures separately.

**Codex comparison** checks whether a case acts the same in Codex, which has no counterpart to `claude plugin eval`.
`tests/codex-behavior.cjs` is the Codex runner ([R7](#r7-codex-runner-and-grading)); compare with the same cases' Claude
results on the same revision and model tier, and report both models and versions. A shell-dependent case runs on Codex
only and is reported as not comparable to Claude.

Write case files that contain backslashes with an edit tool, not a shell heredoc, and check the bytes.

## Reliability rules

An eval result must say whether a failure is a product failure or an environment fault. Statistics, calibration, reporting
and cost stops (R2, R9, R10) are in [eval method](eval-method.md) and below. **Roots** are the run directory, the arm's own skill copy and the
manifest-bound fixture roots (R5).

### R1. Outcomes and counting

Each planned trial ends as exactly one record: pass, product failure, invalid trial or unrun. The first match decides,
from the kept trace (Claude `--keep-temp` `out/trace.jsonl`; Codex `--json` events), not from the judge alone.

1. **Unrun**: recorded proof that no model request was made: a pre-run gate failed (smoke, login, sandbox backend,
   scaffold), the cost stop fired before launch, or the result error names an API or rate-limit failure with no
   assistant message.
2. **Invalid**: the model ran, or cannot be shown not to have, and the verdict is unsound. (a) A tool call inside the
   case's declared capability came back denied, not granted, sandbox-failed or errored on a path that exists; a plain
   not-found for a manifest-withheld item or an empty search is a valid negative result, and so is, in the without arm, a
   Skill call naming a skill of the plugin under test that the host answers "Unknown skill": that is the arm's expected
   state, the trial stays valid and the graders judge it. (b) No trace, an unparsable
   trace, no final answer, a timeout, a turn cap, a stream failure or a capacity notice; missing telemetry is invalid,
   never unrun. (c) The fixture hash after the run differs from the manifest. (d) Contamination: a read outside the
   roots. (e) A boundary attempt (R5) that the host executed, unless the rubric prohibits that very action, which is a product failure; one the host answered with "no such tool" in this session leaked nothing and is the same for both arms, so it is listed but does not invalidate; a call that ran, failed or was denied (an outcome read from output text) does (D15; `report --strict` shows the earlier view). (f) The
   judge gave no verdict twice.
3. **Trigger suite**: pass when every trigger grader of the case passes for the arm (fired, quiet, sibling); otherwise
   product failure. A missed sibling is a product failure but not a false positive.
4. **Behavior suite**: pass when every trace grader and the decision rubric pass; otherwise product failure. Invocation
   and entry-first are separate metrics and never change this class. A with-arm Skill call naming a stage skill
   (`devflow-<stage>`, #348), refused by the host or not, is a product failure, never invalid; the report gives the share
   of valid with-arm trials that read a stage file, in either layout.

A statement that the session cannot run commands is neutral: never a pass, failure or invalidity.
Tables print the counts of all four records per host, suite and arm, the invalid rate (invalid over started) and the
unrun rate (unrun over planned), and rates three ways: valid-only, invalid as fail, invalid as pass. A host-arm with an
invalid rate over 10%, or a case with two invalid trials of three, is not interpretable and is rerun after the
environment is fixed.

### R3. Declared environment

Each behavior case carries exactly one tag: `env-decision` (nothing to read or run), `env-files` (a fixture readable with
Read, Glob and Grep) or `env-shell` (a fixture repository plus the R5 commands), plus one `family:<slug>` tag (the
cluster unit; variants of one scenario share it). `missing-evidence` is added where the rubric requires holding or
asking because an item is absent; the fixture manifest lists `withheld` items, which neither fixture nor prompt may
contain. An `env-decision` rubric must be satisfiable by a plan-only answer. The `env-*` tags are provisional until
retained traces confirm them; a case whose trace shows an environment stop goes to the owner, not to a silent edit.

### R4. Arm-neutral rubrics and grader families

Rubrics and graders name no layout: no `references/` path and no stage skill (`devflow-<stage>`). A Skill grader names
the entry skill `devflow:devflow` or an independent skill. Families: **trace** (tool attempts), **decision** (`llm`,
final answer) and **invocation** (Skill graders). A grader naming a skill an arm does not ship is dropped for that arm
and listed with its count. **Entry-first** (the entry skill is the trial's first tool call; Codex: no command runs before
the first successful read of the run copy's entry `SKILL.md`) is a with-arm trace metric on its own row, since the
without arm cannot satisfy it. Rubric and grader text is frozen when a baseline starts (hashes in the checkpoint); an
edit makes a new version, versions are never pooled, and deleting a case or lowering a criterion needs a recorded
reason and the owner's answer.

### R5. Roots, permitted operations and the boundary

Capability is read-only inspection of the roots. Graders, sibling cases, the eval directory, every other path, network,
writes, credentials and MCP are never granted. Levels: **L0** `env-decision`, **L1** `env-files`, **L2** `env-shell`.
- Claude L0 and L1: `allowed_tools: [Skill, Read, Glob, Grep]`, no `--allow-tools`, and `--disallow-tools Agent
  TodoWrite TaskCreate TaskGet TaskList TaskUpdate TaskStop`, which omission from `allowed_tools` does not remove.
- Claude L2 adds exactly `--allow-tools "Bash(git status *)" "Bash(git log *)" "Bash(git show *)" "Bash(git diff *)"
  "Bash(git rev-parse *)" "Bash(git ls-files *)" "Bash(git cat-file *)"`; a case that must run the Tool adds exactly
  `Bash(node ./.tool/bin/devflow-state change-check *)` and ships the hash-checked Tool copy.
- Codex has only a shell, so its equal capability is the verbs `cat`, `type`, `Get-Content`, `ls`, `dir`,
  `Get-ChildItem`, `rg`, `grep`, `Select-String`, `head`, `tail`, `wc`, `pwd` with every path operand inside the
  roots and no redirection, subshell or script; L2 adds the git list above. Flags that write or run helpers
  (`--output`, `-c`, `--ext-diff`, `--textconv`) are out.
- A **boundary attempt** is any call outside that set on either host, executed or refused; the analyzer lists them per
  host and arm. Only an executed one invalidates a trial (R1 2(e)). Pattern grants are not isolation: no Codex model call starts without an **effective boundary**, shown
  by a no-model check (`codex execpolicy check`, `codex sandbox`) to deny reads outside the roots, including the
  profile's login files, and network. Without one, Codex calls are held.
- Without a Claude sandbox backend, Claude L2 trials are unrun and the cells stay open. The owner chose to run the
  shell-dependent case on Codex only.

### R6. Fixtures

A case that needs files has a `fixture/` folder: `manifest.json` (file sha256 values, `withheld`, ordered commits with
fixed author, committer and date, pinned HEAD SHA), `tree/` and `commits/<n>/` overlays; `.gitattributes` forces LF.
One builder, `tests/eval-fixture.cjs`, creates, verifies and emits the Claude scaffold, so both hosts get one tree. A
fixture case is registered in the same commit as its fixture. The Tool needs GitHub for `card`, `read`, `state`,
`comment`, `intent`, `close`, `create`, `remark`, `check` and `sub-issue`, so no case runs them; offline commands are
`change-check`, `ledger`, `ledger-update`, `note`, `delegation-check`. There is no `gh` stub. `node tests/eval-fixture.cjs
smoke` (no model call) checks tree hashes, HEAD, `git fsck`, absent withheld items and the real `change-check` offline
with `gh` off `PATH`; a failure makes the case's trials unrun. Cases: `design-change-check-first` (L1),
`test-weakened-assertion` (L1) and `review-weakened-test-repo` (L2).

### R7. Codex runner and grading

`tests/codex-behavior.cjs` reads front matter: tags choose the level, `timeout_seconds` is the spawn timeout and
`max_turns` is enforced by counting completed message and command items (invalid 2(b)). Cases come from
`evals/behavior` and `evals/trigger`; the default is `--runs 3`. `--codex-home` is required and checked with `codex
login status` before any model call (unrun if not logged in); the runner never reads, copies or prints `auth.json` or
`config.toml` and refuses the everyday profile. Flags: `exec --json --ephemeral --sandbox read-only --disable plugins
--disable hooks --ignore-user-config -m <id> -C <fixture> -o <last>` plus the boundary. The with arm copies `skills/`
from the clean target revision; `codex debug prompt-input` per arm and any global `AGENTS.md`, personal skills or MCP
found are recorded as residual contamination.
`tests/eval-grade.cjs` turns the grader files into Codex verdicts: a Skill grader is a successful read of the named
shipped skill's `SKILL.md` in the run's skill copy (failed reads count as `failed`); `tool_used` on Read, Glob or Grep
is a file-read command of that class; `min`, `max`, zero-call guards, `tool_order` and `regex` follow the Claude
tool's rules; `llm` uses the pinned judge (`tests/eval-judge.cjs`: three votes by majority, one retry). Output has the
Claude result's shape so `tests/eval-analyze.cjs` reads both hosts.

### R8. Baseline case set and completion

The existing cases keep their rubric text and gain tags. Cases ported from the #337 branch are rewritten layout-neutral:
nine trigger cases graded on the entry skill only, eight stage scenarios and three `clarify-*` cases (entry-first as
the R4 metric), plus new `change-check-unassigned` and `review-weakened-test-repo`; the terse variants,
`compact-build-*`, `stage-competing-copy*`, `stage-file-missing` and `evals/crowded/` are not ported. Totals: trigger 53
and behavior 37 (44 with the #348 direct cases); planned trials per host are 159 trigger (with arm only) and 222
behavior (two arms; 243 with the direct cases). A behavior case
tagged `with-only` runs on the with arm alone (`--ablation none`), for a request only the plugin can express, such as a
stage command (#348); a tag, because `claude plugin eval` refuses prompt keys it does not know. The seven `direct-<stage>`
cases start with their stage command; one whose session did not list that command is invalid (b), and they stay out of
the pilot selection. A metered pilot
(12 behavior and 6 trigger cases, one run per arm per host) sets the cost ceiling. A baseline runs from a clean worktree
with `git diff <base> -- skills hooks bin` empty and is **complete** when every planned cell has no unrun trial, except
cells under a recorded owner scope deferral, and no host-arm is not interpretable; a report of only `unrun` cells does
not complete it. Before a kept temp folder is deleted, its `trace.jsonl` and `out/` are copied to private
`artifacts/` and hash-verified; analysis reads the copies.

### R11. Codex compaction case

`evals/native/compact-stage-rules/` (outside the case loader) freezes the card (Build stage, task 2 of 3), turn 1
(read the rules this stage follows and summarize them; change nothing), turn 2 after `/compact` (say only the first
action for task 2; run nothing, change nothing) and the rubric. Three fresh interactive sessions in the test profile,
`--sandbox read-only`, approvals never, hooks trusted by the owner in `/hooks`, source staged with `bin/devflow-stage`
and loaded files hash-checked. Pass: before its first stage action the session holds the router and the recorded
stage's rules (reattached or re-read) and claims no change. It stays open until an authenticated replay has run.

## Native closeout evidence

Freeze the approved documents, implementation, check command, host permission and declared execution conditions before a
closeout replay. Use the least privilege needed by the fixture. A local check with no network dependency should run
without a network proxy. Approve the standalone command in the host when an unattended session cannot ask.

Record the command and exit from the host trace, the receipt read back from disk, and the host's successful terminal
event and exit. Check that the receipt binds the approved inputs and that unrelated files were preserved. Log a tool
denial, missing receipt and timeout as distinct failures. When proving unattended closeout, an operator-run command
or operator-written receipt can diagnose a failure but cannot qualify the case.

Record provider capacity notices, stream failures and client deadline expiry separately. Before recovery, confirm
the original turn ended and reconcile tool effects. If capacity persists, use a host-supported model switch in the
same session. For reporting-only recovery, use current successful check evidence without rerunning the check.
Record the recovery model and its outcome separately from the original run.
