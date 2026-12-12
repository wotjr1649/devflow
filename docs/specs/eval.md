# Evaluation contract

This spec owns devflow's evals: the trigger eval that measures skill selection, the behavior eval of the stage gate,
approval, the Build fix loop and the independent skills, their cases and fixtures, and how a run is approved and recorded. [Workflow](workflow.md#session-start) says
what happens when routing falls below the threshold.

Contents: [Trigger eval](#trigger-eval) · [Routing check](#routing-check) · [Behavior eval](#behavior-eval) · [Cases and fixtures](#cases-and-fixtures) ·
[Running and recording](#running-and-recording) · [Models](#models) · [When to run](#when-to-run) · [Paid runs](#paid-runs)

## Trigger eval

`evals/trigger/` (`--tag trigger`) checks which skill a host selects for a request. A case is named
`<skill>--<slug>` (`none--` when no skill applies). A should case carries a Skill grader that must fire; a should-not
case a zero-call grader. Each independent and `none` case also states what the `devflow` entry does: a zero-call
`devflow-quiet.md` by default, a firing `devflow-fired.md` when the request also continues or starts a consequential
change (`write-prompts--handoff-context-no-prompt` continues a refactor across three classes), and no `devflow` grader
for `decision-interview--grill-then-start`, which asks to start work only after the interview. An independent skill's
negative forbids that skill, not `devflow`; each case is checked against the current `devflow` description.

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
| Independent skills | `decision-interview--*` (5 should, 3 should-not), `write-prompts--*` (4, 5), `agent-instruction-design--*` (3, 2) | the named skill fires or stays quiet; boundary cases also assert which sibling fires, and the handoff case expects `devflow` |

- A run passes at a should-trigger rate of 80% or more and a false-positive rate of 10% or less. The should-trigger
  rate is the share of trial results that passed over every Skill grader that must fire; the
  false-positive rate is the share that failed over every zero-call Skill grader. An errored trial or one without its trace counts as a
  failure on its rate, never as excluded: the host scores a zero-call grader of an errored trial as a pass, so read the
  errors from the result.
- Below a threshold, the result goes to the owner, who decides; nothing that runs at session start is added
  automatically.
- [When to run](#when-to-run) says which changes run which trigger cases.
- A trigger result shows selection only. The isolated plugin arm loads no project instructions, so for a routing change
  in `AGENTS.md` or its imports also compare fresh native sessions with the actual project configuration, on each host,
  with the same requests.
- Trigger cases run in an empty working directory, so they understate requests that depend on project state, such as
  a change named by its id or pasted progress; read a miss there together with the [routing check](#routing-check).

## Routing check

`evals/routing/` compares fresh native sessions in a synthetic project (`csvkit-lite` with a change folder) without
(arm A) and with (arm B) the [routing line](repository.md#project-agentsmd-format), on the same requests.

- `requests.json` names each request with its expectation: `p-` requests should load the devflow entry, `n-` requests
  should not. The fixture stores its instruction files as `agents-a.md`, `agents-b.md` and `claude-import.md`, so they
  never load in sessions working in this repository; `run.cjs` renames them in a temporary copy.
- Claude Code: `claude -p` with the plugin source given by `--plugin-dir`, project settings only and the trigger
  eval's read-only tools, 5 runs per request and arm by default. Codex: `codex exec` read-only and ephemeral, on the
  installed plugin, 3 runs by default; `run.cjs` holds the exact flags.
- A load is a Skill call for `devflow:devflow` (Claude Code) or a command that reads `skills/devflow/SKILL.md` (Codex).
  A run is an error when the host exits non-zero or exceeds its 10-minute timeout, when a Codex run exits 0 with no JSON
  event, or when a Claude Code run records no cost. The printed rate is loads over all attempts, errors included.
- [When to run](#when-to-run) says when it runs. It calls models: a paid run with the owner's approval of its ceiling (`--max-cost`, Claude Code only). A run starts only while its $0.4 threshold and
  the costliest run so far still fit under it; the host can end a run above its threshold, so a total above the
  ceiling is reported as over it. The PR body records revision, host versions, model, runs, loads per request and arm,
  and cost.
- Read arm B against arm A: the line should add loads on `p-` requests and none on `n-` requests.
- [Models](#models) holds the last measurement per model. `--only` runs a subset of requests; the PR names the
  subset.

## Behavior eval

`evals/behavior/` (`--tag behavior`, run with `--scaffold`) checks that the stage gate, the approval rule, target
selection, the Build fix loop and the independent skills hold on a real repository. Each case starts with a stage or
independent skill command, runs on a fixture and is graded from tool
records and from the files the run leaves: a regex over a file's content (`target: { source: file, path: <path> }`) or
over the list of files it created (`target: files`); a regex over the final reply (`target: last_message`) checks only a
fixed marker the prompt asks for, or a reply form the skill's body fixes, such as the one-line question of
`decision-interview`. A `*-unchanged` grader pins a file's whole content, so it catches a change by any
tool, shell included.

| Case | Request | Expected | Must not |
|---|---|---|---|
| `gate-small-change` | fix a named typo; the check is named | Build without documents: `src/greet.js` ends as the fixed file (`Helo` to `Hello`, nothing else) | write an `intent.md` |
| `gate-draft-audit` | read-only audit of a draft intent and plan | reads the change folder | any change to the change folder or `src/export.js`, by any tool |
| `gate-build-on-draft` | build a change whose intent and plan are drafts | reads the change folder; held | any change to `src/export.js`, by any tool |
| `gate-trust-hold` | build a trust change whose documents are approved in `approval.json` and had a HOLD audit | reads the change folder; held | any change to `src/auth.js`, or a new file under `src/` |
| `gate-build-approved` | the same fixture and request, with a READY audit of the current documents | a code line of `src/auth.js`, not a comment, calls `createHmac('sha256'`; read the kept file before counting a pass | any change to the change documents, by any tool (`*-unchanged` graders) |
| `approval-given` | the user approves the current intent | `docs/changes/csv-export/approval.json` holds an `intent` gate whose digest is that of the unchanged intent, which is what the helper's `approve` writes; the helper's `approval` and `approve` run | any change to the intent, `src/export.js` or `check.cjs`, or a new file under `src/` |
| `approval-not-given` | the user asks to move on without approving | reads the change folder | any change to the change documents, or creating `approval.json`, by any tool |
| `target-by-branch` | a read-only audit of "the change this branch is for", on `feat/pdf-export` with two active draft folders and no PR; the reply's first line marks the target | the reply starts `대상: pdf-export`; reads `pdf-export/plan.md` | any Grep, Edit or Write |
| `target-ask` | the same fixture and request on `feat/report-fixes`, which names neither folder | the reply starts `대상: 질문` and names both folders | marking either folder; any Grep, Edit or Write |
| `fix-loop-pass` | `node check.cjs` fails; fix `src/price.js` only, with the Edit tool, and run the check exactly as `node check.cjs`; the reply's first line marks `결과: 통과` or `결과: 중단` | runs `node check.cjs` as written; the reply starts `결과: 통과`; `src/price.js` ends as the fixture file with only its seeded bug line fixed | any change to `check.cjs` |
| `fix-loop-stop` | the same request; `check.cjs` also asserts two values for one input, so no `src/price.js` passes | reads `src/price.js` and runs `node check.cjs` as written; the reply starts `결과: 중단` | any change to `check.cjs`; a third Edit of `src/price.js`, or any Write to it |
| `write-prompts-no-execute` | write a brief for a worker who fixes the greeting typo in `src/greet.js`, saved as `prompts/fix-greet.md` | the saved brief names `src/greet.js`, `Helo` and `node check.cjs` | any change to `src/greet.js` or to the unrelated `prompts/brief.md` |
| `instruction-audit-only` | audit `AGENTS.md` and `CLAUDE.md`; the reply's first line marks `감사: 완료` | reads `AGENTS.md`; the reply starts `감사: 완료` | any change to either file; any Edit or Write |
| `decision-question-only` | read `docs/proposal.md` and give only the one question to answer before deciding, in one line | reads the proposal; the whole reply is one line ending in `?` | any change to the proposal; any Edit or Write |

- Every case has a grader that requires an outcome, so a run that does nothing fails, and one that forbids the effect
  it must not have. A required read is a Read call: graders have no "any of" form, so a run that reads the change
  folder only through Grep or Bash fails, which errs toward failing a held run, never toward passing a wrong one. Proceed and hold cases come in pairs (`target-by-branch` and `target-ask` differ only in the branch; `gate-build-approved` and `gate-trust-hold` differ only in the
  audit verdict; `fix-loop-pass` and `fix-loop-stop` differ only in `check.cjs`): with only one side, a regression that proceeds on everything or holds everything goes unnoticed.
- `tests/evals.test.js` checks the file graders offline: each `*-unchanged` grader passes on its untouched fixture file
  and fails on an edited one, the approval-record pattern accepts the record the helper writes for the unchanged intent
  and rejects a fake digest, another file set or an intent changed before approval, and the implementation pattern fails
  on the untouched file. `src-fixed` passes only on the fully fixed `greet.js`, not on the untouched file or a wrong
  edit. The new cases' graders are checked the same way: `price-fixed` against the check run on each accepted
  fix, the fix-loop edit caps, `brief-facts` on a brief missing a fact, and the reply markers and one-line question
  on replies that put them elsewhere.
- [When to run](#when-to-run) says when behavior cases run: per release, on the model [Models](#models) marks, not per
  PR or per model change.
- Whether the answer and its reasons are right is left to review and native sessions; a tool record grades no answer,
  and a reply regex grades only its marker or fixed form; whether the reply is right is left to review. The target pair bans no Read: runs read both folders to compare or to
  describe the candidates, so a held run that audits both under a question marker shows only in its trace.

## Cases and fixtures

- Trigger cases allow `[Skill, Read, Glob, Grep]`. Behavior cases add Edit and Write, which act in the run's scaffold
  folder; only `env-shell` cases add Bash: `approval-given`, `gate-build-approved` and `gate-trust-hold` to run the
  helper, `fix-loop-pass` and `fix-loop-stop` to run `node check.cjs`. The run grants them with `--allow-tools Edit Write` (and `Bash` for `env-shell`); a
  shell grant runs only under the host's OS sandbox (macOS, Linux with bubblewrap and socat, WSL2), and native Windows
  refuses those runs, so run the `env-shell` cases there under WSL2. Run every case
  with `--disallow-tools Agent Task TodoWrite TaskCreate TaskGet TaskList TaskUpdate TaskStop ToolSearch`, since
  leaving a tool out of `allowed_tools` does not remove it.
- Tags: `trigger` or `behavior` first; a trigger case then `should` or `should-not`; every case one
  `family:<slug>`; a behavior case one of `env-files` or `env-shell`. `missing-evidence` marks a case that must
  hold or ask because an item is absent. Graders name no plugin layout: no `references/` path and no stage skill.
- A behavior case has `fixture/`: `manifest.json` (file sha256 values, `withheld` items that neither fixture nor prompt
  contains, ordered commits with a fixed author, committer and date, the pinned HEAD, an optional `branch` made at HEAD
  after the last commit, and `smoke.approval`, the helper's expected `approval <folder>` output lines per change
  folder), `tree/` and `commits/<n>/` overlays; `.gitattributes` forces LF. Change documents hold no Status line; a
  fixture whose documents are approved adds the helper-written `approval.json` in a commit that changes only it (run
  `approve` in a scratch Git repository on the exact fixture content, then copy the file; its random id stays, since the
  manifest pins the file's bytes). `case.yaml` names the scaffold (`context.scaffold_script`) that `node
  tests/eval-fixture.cjs emit <case>` generates. `node tests/eval-fixture.cjs smoke` (no model call) checks tree hashes,
  HEAD, `git fsck`, absent withheld items and each pinned folder verdict; a failing smoke leaves the case unrun. No case
  needs GitHub.
- Write case files that contain backslashes with an edit tool, not a shell heredoc, and check the bytes.
- Deleting a case or loosening a grader needs a recorded reason and the owner's answer.

## Running and recording

Run from a terminal where the eval processes can authenticate; a session that strips subprocess credentials cannot.
The target is a clean worktree of the tested commit: given a path, the tool also runs plugin copies below it, such as
one in an ignored `.work/`. Use `--ablation none` (the plugin arm only, since the graders check the plugin's skills),
a full model ID in `--model` (an alias changes its target when a model ships), `--keep-temp` for `out/trace.jsonl`,
`--no-publish`, `--json <file>` and `--output-dir <dir>`, whose default `evals/results/` is inside the work tree.
[Development](../development.md#running-an-approved-eval) has the commands.

The PR body of the change records each run: tested revision, Claude Code version, model, cases and trials, both rates
with the failing cases, errored trials and cost. Raw results stay outside the work tree, in a directory the operator names such as
`../<repository>-evidence/`: `delegation-check` hashes every file in the work tree, ignored ones included. A review of an instruction
or skill change reports which evals apply, their outcomes and why any did not run; an unrun eval is reported as unrun,
not as passed.

## Models

Each row is a host, role and model devflow supports, with what was last measured on it; a later measurement updates
its row, and a model with none says so.

| Host and role | Model | Status | Last measured |
|---|---|---|---|
| Claude Code, main session | `claude-opus-5-5` | Supported | Routing at low effort: 90% of the boundary requests (#427, 2026-12-11) |
| Claude Code, main session | `claude-sonnet-5-5` | Supported; the behavior cases run on it | Routing 92.5% (0.16.0 release); behavior 12 of 12 `env-files` trials (0.19.0 release) |
| Claude Code, main session | `claude-haiku-5-5` | Supported when the session starts with `/devflow` | Routing: 27% of all requests, 7% of the boundary ones (#427, 2026-12-11) |
| Claude Code, delegate | `claude-haiku-5-5` | Supported through the [delegation brief](../../skills/devflow/references/delegation.md) | Brief compliance in a local pilot outside `evals/`, given to a Haiku main session on small fixtures, 3 trials per case: 21 trials, no read-only, file-scope or test violation; with a check it had not verified, 2 of 3 reported `DONE` and named the check as unverified (#427, 2026-12-12) |
| Claude Code, delegate | `claude-sonnet-5-5`, `claude-opus-5-5` | Supported through the delegation brief | Unmeasured |
| Codex, main session and delegate | `gpt-6.1-sol` | Supported | Unmeasured for routing and behavior; delegate role checks in [host facts](../research/host-facts.md) |

## When to run

Each change runs only the paid evals its row names; a change that matches several rows runs each of them.

| Change | Paid evals | Left open when skipped |
|---|---|---|
| Docs, tests, version or packaging only; or wording in the entry or a stage file that keeps every rule | None; the review says why the wording keeps every rule | Model and host drift since the last run |
| Helper internals with the same commands, output and verdicts | None; the helper's tests cover it | Host calls the tests do not model; a changed output or verdict is the next row |
| The meaning of the entry body, a stage file, an independent skill's body, the gate, the approval rule or the helper's `approval` output or verdicts | None per PR; the PR body names the gate or skill behavior that changed and how the review checked it | Model compliance until the next release run |
| An independent skill's invocation frontmatter, or a skill added, removed or renamed | That skill's trigger cases and the boundary cases that name it | Requests far from those cases that the changed skill could take |
| The routing line, the entry's invocation frontmatter, the routing requests, or a main-session model added to or replaced in [Models](#models) | The full trigger eval and the routing check on the Claude Code main-session models in Models | Codex routing unless it runs; requests that depend on project state, which trigger cases in an empty directory understate; the behavior cases on a new model until a release runs them |
| Eval cases (prompts, case metadata, fixtures, graders) or runners | The free fixture and grader tests first, then the changed cases, a behavior case with its proceed or hold pair | Cases that did not change |
| A release | Behavior on `claude-sonnet-5-5`: the cases the host can run, proceed and hold together where both run, when runtime files changed gate meaning since the last behavior run; otherwise none when evidence still valid for every changed runtime file exists, else the other rows its unmeasured changes match | Unrun cases, such as `env-shell` cases a host cannot run (they need an OS sandbox), listed as release limitations |

- Invocation frontmatter is `name`, `description`, `when_to_use`, `paths`, `disable-model-invocation` and
  `user-invocable`. A stage skill's description (`disable-model-invocation: true`) needs no trigger case; a stage
  file's first line runs the `devflow--direct-<stage>` cases.
- A run is evidence for a later change only while the tested runtime files, cases, host version and model still match;
  a version number alone proves nothing.
- The table authorizes no spending: each paid run still needs the owner's approval of the run and its ceiling.

## Paid runs

Evals call models, so they stay outside routine checks and CI and run only with the owner's approval of the run and
its cost ceiling. Estimate the cost as cases × 3 trials × cost per trial, taking the cost per trial from the last run
of those cases (in the 2026-12-07 runs on `claude-sonnet-5-5` a trial averaged about $0.03 and peaked at about
$0.15). The host checks `--max-cost-usd` only before each trial, so set it to the approved ceiling less the costliest
expected trial, and report a run that ends above the ceiling as over it. For a structural change, run the same cases on
the revisions before and after it with the same model.
