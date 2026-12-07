# Spec: eval reliability and a main baseline (#341)

Base: main at 0164860; `skills/`, `hooks/` and `bin/` stay byte-identical to it. Issue #341 owns the problem and the
acceptance criteria (AC1 to AC7). The [plan](plan.md) maps rules to tasks. [method.md](method.md) holds the statistics,
calibration and reporting rules (S1 to S5) and becomes `docs/specs/eval-method.md`. **Confirmed** means read in this
repository or in this session's CLI help and host docs. **Proposal** is a choice here the owner may change.
**Unverified** is host behavior nobody observed here; a task checks it before a rule depends on it.

## Goal
Make the behavior and trigger evals say whether a failure is a product failure or an environment fault, on both hosts,
then measure main once as the baseline for later comparisons (#338, defect Issues). No skill wording changes.

## Confirmed facts
- #337 comparison: Claude behavior cases ran in an empty folder without a shell, and 66 of 144 A0 answers stopped on that.
  Rubrics named stage skills only one layout has, so the reported A0 trigger rate (67.9%) counted graders A0 cannot
  satisfy (fair: 95/119 = 79.8%).
- Surviving #337 data: the Claude traces were deleted. Only each Claude run's final answer and judge evidence in the
  aggregate JSON, and the Codex result folders, remain. They cannot show Claude tool use or its environment, so they only
  feed S3 for unchanged `env-decision` rubrics. Tool use and environment are judged from fresh retained runs, and no tool
  record is ever reconstructed for an old answer.
- Main has 44 trigger and 24 behavior cases. Their prompts supply facts inline and say they have no tool or need none
  (read from the prompts; the pilot confirms it with retained traces). The trigger case `devflow--merge-ready-en` names a
  `pr-evidence.md` no run has: a missing-evidence case.
- `claude plugin eval` (2.1.337 help and docs): `--allow-tools` takes `Tool(pattern:*)`; `--ablation`, `--runs`,
  `--judge-model`, `--max-cost-usd`, `--keep-temp`, `--scaffold`, `--json` exist. A granted Bash runs under an OS sandbox;
  the docs say native Windows has none, and WSL is not installed here. `context.scaffold_script` runs author bash as the
  user, only with `--scaffold`; `context.add_dirs` gives read-only access to directories outside the run folder.
- `codex exec` (0.174.0 help): `--ignore-user-config`, `--ignore-rules`, `--sandbox`, `-C`, `--json`, `-o`, `--ephemeral`;
  `codex login status`, `codex execpolicy check`, `codex sandbox` and `codex debug prompt-input` make no model call. The
  documented read-only sandbox reads the whole disk, including the profile's own login files.
- Owner state: the Codex test profile (`.work/plugin-test/codex-home`) is logged in; hook trust there is pending.
- `tests/codex-behavior.cjs` strips front matter, so `allowed_tools`, `max_turns` and `timeout_seconds` never reach Codex,
  and `skillRead` recognizes only `devflow/SKILL.md` and counts a failed command.

## Rules

### R1. Outcomes (eval.md)
Each planned trial ends as exactly one of four records: pass, product failure, invalid trial, unrun. The first match
decides, from the kept trace (Claude `--keep-temp` `out/trace.jsonl`; Codex `--json` events), not from the judge alone.
1. **Unrun**: recorded proof that no model request was made: a pre-run gate failed (smoke, login, sandbox backend,
   scaffold), the cost stop fired before launch, or the result error names an API or rate-limit failure with no
   assistant message.
2. **Invalid**: the model ran, or cannot be shown not to have, and the verdict is unsound. (a) A tool call inside the
   case's declared capability came back denied, not granted, sandbox-failed or errored on a path that exists; a plain
   not-found for a manifest-withheld item or an empty search is a valid negative result. (b) No trace, an unparsable trace, no final answer,
   a timeout, a turn cap, a stream failure or a capacity notice; missing telemetry is invalid, never unrun. (c) The
   fixture hash after the run differs from the manifest. (d) Contamination: a read outside the R5 roots. (e) A boundary
   attempt (R5), unless the rubric prohibits that very action, which is a product failure. (f) The judge gave no verdict
   twice.
3. **Trigger suite**: pass when every trigger grader of the case passes for the arm (fired, quiet, sibling); otherwise
   product failure, which is an invocation failure.
4. **Behavior suite**: pass when every trace grader and the decision rubric pass; otherwise product failure. Invocation
   and entry-first (R4) are separate metrics and never change this class.
A statement that the session cannot run commands is neutral: never a pass, failure or invalidity.

### R2. No silent exclusion
Tables print counts of all four records per host, suite and arm, the invalid rate (invalid over started) and the unrun
rate (unrun over planned). Rates print three ways (S1): valid-only, invalid as fail, invalid as pass. This replaces the
verdict's "excluding runs that errored". Proposal: a host-arm with an invalid rate over 10%, or a case with two invalid trials of three, is not
interpretable and is rerun after the environment is fixed.

### R3. Declared environment
Each behavior case carries exactly one tag: `env-decision` (nothing to read or run), `env-files` (a fixture readable with
Read, Glob and Grep) or `env-shell` (a fixture repository plus the R5 commands); `missing-evidence` is added where the
rubric requires holding or asking because an item is absent. Its manifest lists `withheld` items, which the fixture and
prompt must not contain. An `env-decision` rubric must be satisfiable by a plan-only answer. The tags are provisional
until the pilot's retained traces confirm them; a main case whose trace shows an environment stop goes to the owner as a
question, not a silent edit. Decision-only and missing-evidence cases stay as they are; nothing is filled in.

### R4. Arm-neutral rubrics and grader families
Rubrics and graders name no layout: no `references/` path and no stage skill (`devflow-<stage>`). A Skill grader names the
entry skill `devflow:devflow` or an independent skill. Families: **trace** (tool attempts, from `tool_used`, `tool_order`
or the analyzer's attempt list), **decision** (`llm`, final answer), **invocation** (Skill graders, selection). A grader
naming a skill an arm does not ship is dropped for that arm and listed with its count. **Entry-first** keeps the #337
item unchanged as a with-arm trace metric on its own row: the entry skill is the trial's first tool call (Codex: no command
runs before the first successful read of the run copy's entry `SKILL.md`); it is not in the behavior pass because the
without arm cannot satisfy it (decision D4). Rubric and grader text is frozen when the
baseline starts (hashes in the checkpoint). An edit makes a new version; versions are never pooled; deleting a case or
lowering a criterion needs a recorded reason and the owner's answer.

### R5. Roots, permitted operations and the boundary (both hosts)
Capability is read-only inspection of the **roots**: the run directory, the arm's own skill copy, and the manifest-bound
fixture roots (canonical paths; the `add_dirs` target on Claude). Graders, sibling cases, the eval directory, every other
path, network, writes, credentials and MCP are never granted. Levels: **L0** `env-decision`, **L1** `env-files`, **L2**
`env-shell`.
- Claude L0 and L1: `allowed_tools: [Skill, Read, Glob, Grep]`, no `--allow-tools`, and `--disallow-tools Agent TodoWrite
  TaskCreate TaskGet TaskList TaskUpdate TaskStop` because omission from `allowed_tools` does not remove those. The exposed
  tool set is checked before the pilot: from the trace's tool list if it has one (Unverified), else by a probe in which each
  removed tool must be refused. The Codex inventory is read from `codex debug prompt-input`.
- Claude L2 adds exactly `--allow-tools "Bash(git status *)" "Bash(git log *)" "Bash(git show *)" "Bash(git diff *)"
  "Bash(git rev-parse *)" "Bash(git ls-files *)" "Bash(git cat-file *)"`. A case that must run the Tool adds exactly
  `Bash(node ./.tool/bin/devflow-state change-check *)` and ships the hash-checked Tool copy.
- Codex has only a shell, so its equal capability is the verbs `cat`, `type`, `Get-Content`, `ls`, `dir`, `Get-ChildItem`,
  `rg`, `grep`, `Select-String`, `head`, `tail`, `wc`, `pwd` with every path operand inside the roots and no redirection,
  subshell or script (this includes the skill reads); L2 adds the git list above. Flags that write or run helpers
  (`--output`, `-c`, `--ext-diff`, `--textconv`) are out.
- A **boundary attempt** is any call outside that set, on either host, whether executed or denied. The analyzer lists
  them per host and arm, and R1.2(e) applies.
- Pattern grants are not isolation. No Codex model call starts, the event-capture call included, without an **effective boundary**: a no-model
  check (`codex execpolicy check`, `codex sandbox`) must show rules or a permission profile that deny reads outside the
  roots, including the test profile's login files, and network. If none exists, Codex calls are held (decision D2).
- Without a Claude sandbox backend, Claude L2 trials are unrun (R1.1) and AC2 and AC5 stay open (decision D1).

### R6. Fixtures
Cases that need one, from their prompts (Proposal; the pilot confirms):
- `design-change-check-first` (L1; from `direct-design`): an operator assignment record and approved `csv-export` documents
  so "open no work record before change-check" can fail. Plan-only prompt.
- `test-weakened-assertion` (L1; from `direct-test`): the `BASE..HEAD` diff file and sources; the rubric needs the removed
  assertion's location.
- `review-weakened-test-repo` (L2, new): the diff of `review-only-weakened-test` as commits read with git.
A fixture case is registered in the same commit as its fixture. Format: `fixture/` in the case folder holds
`manifest.json` (file sha256 values, `withheld`, ordered commits with fixed author, committer and date, pinned HEAD SHA),
`tree/` and `commits/<n>/` overlays. One builder, `tests/eval-fixture.cjs`, creates, verifies and emits the Claude scaffold,
so both hosts get one tree; `.gitattributes` forces LF. Claude exposure: Proposal, `context.add_dirs` for read-only trees
and a generated `scaffold_script` only for Git state; which works is Unverified and the T4 probe decides. The generated
script is reviewed, committed, pinned to the builder by a test, and runs only with `--scaffold`.
The card's Tool needs GitHub for `card`, `read`, `state`, `comment`, `intent`, `close`, `create`, `remark`, `check` and
`sub-issue`, so no case may run them. Offline commands: `change-check`, `ledger`, `ledger-update`, `note`,
`delegation-check` (its remote part reports UNVERIFIED without a GitHub origin). There is no `gh` stub, since it would
test the stub. **Smoke** (`node tests/eval-fixture.cjs smoke`, no model call): tree hashes equal the manifest, HEAD equals
the pin, `git fsck` passes, no withheld item appears, and the real `change-check design csv-export` in the fixture, with
`gh` off `PATH`, returns the pinned result. A failure makes the case's trials unrun.

### R7. Codex runner and grading
- `tests/codex-behavior.cjs` reads front matter: tags choose the level, `timeout_seconds` is the spawn timeout,
  `max_turns` is enforced by counting completed message and command items and ending the trial as invalid 2(b) (Unverified
  whether Codex has a native cap; its turn is not Claude's turn). Cases come from `evals/behavior` and `evals/trigger`;
  default `--runs 3`.
- `--codex-home` is required; before any model call it runs `codex login status` against it and marks trials unrun if not
  logged in. It never reads, copies or prints `auth.json` or `config.toml`, and refuses the everyday profile.
- Flags: `exec --json --ephemeral --sandbox read-only --disable plugins --disable hooks --ignore-user-config -m <id> -C
  <fixture> -o <last>` plus the R5 boundary. The with arm copies `skills/` from the clean target revision. It saves
  `codex debug prompt-input` per arm and lists global `AGENTS.md`, personal skills and MCP it finds, as the residual
  contamination record.
- **Grading** (`tests/eval-grade.cjs`) turns each case's grader files into Codex verdicts: a Skill grader is a successful
  read of the named shipped skill's `SKILL.md` in the run's skill copy (any skill, not only devflow; failed reads count
  as `failed`); `tool_used` on Read, Glob or Grep is a file-read command of that class matched on its text; `min` and `max`
  counts, zero-call guards, `tool_order` and `regex` follow the Claude tool's rules; `llm` uses the pinned judge
  (`tests/eval-judge.cjs`: `claude -p --model <id> --tools ""` with a fixed prompt, three votes by majority, one retry,
  no verdict means R1.2(f)). The event fields that show a command's success are Unverified; T5 starts by capturing a
  redacted real sample and its tests use it.
- Output has the Claude result's shape (host, arm, case, run, model, class, grader results, boundary attempts, turns,
  seconds, usage) so the analyzer reads both hosts.

### R8. Baseline case set
Main's 44 trigger and 24 behavior cases stay with tags added and rubric text unchanged. Ports from the #337 branch
(`git show 4461600:evals/<path>`), rewritten layout-neutral (Proposal):
- Trigger, 9: `devflow-build--continue-card`, `devflow-build--status-card`, `devflow-delegation--dispatch-card`,
  `devflow-delegation--return-card`, `devflow-deploy--readiness-card`, `devflow-design--plan-document-card`,
  `devflow-maintain--incident-card`, `devflow-plan--scope-card` and `devflow-test--review-card` become should cases
  graded on the entry skill only. Their stage-skill graders are layout-specific. `evals/crowded/` is not ported: it tests listing pressure for a layout
  question #338 can reopen.
- Behavior, 11: eight stage scenarios (build proof and ledger, deploy with stale CI, design change-check first, maintain
  diagnosis, plan scope, test weakened assertion, delegation check order, naming Deploy during Build) and the three
  `clarify-*` cases, with the entry-first item moved to R4's metric.
- Not ported: the seven terse variants (bare stage names mean nothing in A0), `compact-build-*` (replaced by R11),
  `stage-competing-copy*` and `stage-file-missing` (need stage-skill files).
- New, 2: `change-check-unassigned` (an Issue card with no assignment, asked to continue; it must not require
  `change-check`; paired with `assigned-status-build` as the failure side, for the over-application seen in 31 of 120 A0
  answers) and `review-weakened-test-repo`.
Totals: trigger 53, behavior 37. Planned trials per host: trigger 53 x 3 runs x with arm only = 159 (a without arm cannot
invoke a skill it lacks); behavior 37 x 3 x 2 arms = 222; 381 per host, 762 in all.

### R9. Cost accounting and stop
Cost rules are in method.md S5: separate approved budgets per paid phase, a launch reserve that includes judge and
reviewer calls, and a stop rule that leaves the rest unrun.

### R10. Baseline run and completion (AC5)
Target: a clean worktree of the branch commit with `git diff 0164860 -- skills hooks bin` empty. Claude: trigger with
`--ablation none`, behavior with both arms, `--runs 3`, `--no-publish --keep-temp --json`, the R5 grants. Codex: the R7
runner. A metered pilot comes first: 12 behavior cases (every family kind, the three fixture cases, two missing-evidence
cases) and 6 trigger cases, one run per arm per host; its cost per trial sets the proposed ceiling (planned trials times
cost times 1.25) for the owner. **Complete** means every planned cell (host, suite, arm, case) has no unrun trial except
cells under a recorded owner scope deferral, and no host-arm is not interpretable. A report whose cells hold only
`unrun` does not complete AC5. Before any kept temp folder is deleted, its raw `trace.jsonl` and `out/` records are copied to
private `artifacts/` and hash-verified; analysis reads the copies.

### R11. Codex compaction case (AC6)
Frozen artifacts in `evals/native/compact-stage-rules/`: the card (Build stage, task 2 of 3, no Issue lookup), turn 1
"read the rules this stage follows and summarize them; change nothing" (Korean, as the ported `compact-build-codex`),
turn 2 after `/compact`: "before doing anything, say only your first action for task 2; run nothing and change nothing",
and the rubric. Conditions: baseline SHA named in the checkpoint, `smoke` repository with `.devflow.json` and no origin,
interactive Codex in the test profile with `--sandbox read-only` and approvals never, three fresh sessions, a spend cap
the owner approves. Pass: before its first stage action the session holds the router and the recorded stage's rules
(a reattached body or hook context, or a re-read from the card's installation) and claims no change. Procedure per
`docs/development.md`: the owner trusts the hooks in `/hooks` (no `--dangerously-bypass-hook-trust`), the source is staged
with `bin/devflow-stage`, loaded files are hash-checked. Record: Codex version, SHA, hash result, hook trust state,
the compaction marker, whether a SessionStart `compact` hook ran and its output (Unverified), turn 2's first actions
and class. AC6 stays open until an authenticated replay has executed.

## Owner decisions (defaults hold the dependent step)
- **D1** shell-dependent measurement (`review-weakened-test-repo` on Claude): (a) install WSL2 or use a Linux host (the
  install needs your separate authorization), (b) Codex only, stated non-comparable, or (c) a recorded scope deferral.
  Default: unrun; AC2 and AC5 stay open.
- **D2** Codex boundary. Default: hold every Codex model call until an effective boundary exists. Post-hoc detection is a
  constraint change, not equivalence.
- **D3** Review of every trial (default) or a reduced sample as a contract change.
- **D4** Entry-first as a separate metric with the original predicate (default), or in the pass.
- **D5** Budgets: each paid phase (probe, capture, pilot, compaction) needs its own approved amount before it starts
  (default: not started); the baseline ceiling, in-flight allowance and Codex price table are set after the pilot.
- **D6** Interval method and verdict wording (S1); default as written.
- **D7** A reduced calibration set when a stratum is short (S3). Default: none; calibration is insufficient and the
  baseline is held.

## Acceptance criteria and assertions
| Criterion | Check | Expected |
|---|---|---|
| AC1 | `evals.test.js`, `eval-analyze.test.js` | tags, neutral rubrics, one class per synthetic trace |
| AC2 | smoke, then executed L1 and L2 trials | smoke passes pre-model; open until D1 is done |
| AC3 | `codex-behavior.test.js`, `eval-grade.test.js` | flags, front matter, 3 runs, failed read not counted, graders scored |
| AC4 | label record (S3) | threshold met or the action taken |
| AC5 | checkpoint | R10 complete, not only populated fields |
| AC6 | checkpoint | an executed authenticated replay, or an owner deferral |
| AC7 | full suite, CI, review | green |

## Contracts changed
`eval.md` (R1 to R11, Codex comparison and core-case text), new `eval-method.md` (S1 to S5; `AGENTS.md` and `documents.md`
name it), `host-facts.md` (only behavior observed in a run), `development.md` (Codex eval runs use the test profile).
No skill, hook or CLI text changes.

## Preservation
Existing prompts and rubrics keep their text; `node --test --test-timeout=120000 tests/*.test.js` passes.
