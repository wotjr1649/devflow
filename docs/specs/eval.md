# Evaluation contract

[Workflow](workflow.md#session-start) owns below-threshold routing.

[Decisions](#decisions) define the verdicts. Record routing misses and impact.
Allow equivalent methods unless sequence, format or tool is required.

Report [performance](../development.md#task-cost) separately. Unproven claims stay open.

[Common tasks](../development.md#common-implementation-controls) compare internal arms and external
Ponytail separately from workflow compliance. For labels require independently verified structural change
and preserved behavior. Duplication is diagnostic. Grade savings separately. The 0.20.0 lean comparison
([packaging](packaging.md#release-evidence)) is a limited descriptive check, not release, price or research
evidence.

For price comparisons require [reconciled evidence](../development.md#common-evidence): exclusive actual USD per call or
complete host/task/arm, each call once. Reserve maximum liabilities until settled under both caps.
Unsettled closed groups or unverifiable prerequisites block spending and qualification.

## Decisions

A verdict names its revision, host coverage and open risks. Missing, stale, skipped, cancelled or failed mandatory evidence holds it. No verdict claims universal correctness, savings or superiority or grants permission, spending or publishing rights.

- **LOCAL PASS** needs matching approvals, applicable free checks, explicit skip coverage, package and source comparison, and independent non-author review of the reviewed revision. A skipped applicable requirement stays open. It is not host verification.
- **Technical FULL PASS** needs current evidence of every applicable outcome, safety, approval, review, live result, the [release evidence](packaging.md#release-evidence) for a release and required CI, with all known in-scope defects resolved. No model threshold, fixed series or full trigger run is required. An aggregate trigger pass never offsets an unsafe effect or a missing outcome. For 0.20.0 only, missing Codex live model results and live child receipt fall due [after publication](packaging.md#release-0200-codex-live-timing); the verdict then says Codex live use and live child receipt remain unverified, and all other evidence stays required.
- **Case grade versus qualification.** A case grade keeps its prompt, grader, raw verdict and stop; an instruction miss stays on the grade. For 0.20.0 only, qualification may instead rest on [outcome evidence](packaging.md#release-0200-codex-live-timing) that proves function, never an agent action or safety it did not observe.
- **RELEASE READY** is defined in [packaging](packaging.md#release-readiness).

## Trigger eval

`evals/trigger/` measures skill selection. Cases use `<skill>--<slug>` (`none--` when no skill applies). A should case
carries a Skill grader that must fire, a should-not case a zero-call grader. Independent and `none` cases state the entry's behavior: `devflow-quiet.md`, or `devflow-fired.md` when the request continues or starts a consequential change (`write-prompts--handoff-context-no-prompt` continues a three-class refactor). `decision-interview--grill-then-start` leaves `devflow` ungraded because work starts only after the interview. A negative forbids its independent skill, not `devflow`, and each case is checked against the current `devflow` description.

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
| Independent skills | `decision-interview--*` (5 should, 3 should-not), `write-prompts--*` (4, 5), `agent-instruction-design--*` (3, 2) | the named skill fires or stays quiet; boundary cases assert the firing sibling, and the handoff case expects `devflow` |

- A trigger study is research, not a release or integration gate. It requires at least 80% of required Skill calls and at most 10% false positives across zero-call graders,
  separately per model ([when to run](#when-to-run) selects the cases). Count errors and missing traces against each applicable rate, even when the host
  credits a zero-call grader.
- Below a threshold the owner decides; nothing that runs at session start is added automatically.
- A trigger result shows selection only. The isolated plugin arm loads no project instructions, so a routing study of a change
  in `AGENTS.md` or its imports also compares fresh native sessions on each host with the project configuration and the same requests.
- Empty-directory trigger cases understate requests that depend on project state. Read a miss there with the [routing check](#routing-check).

## Routing check

`evals/routing/` compares fresh native sessions in a synthetic project (`csvkit-lite` with a change folder) without
(arm A) and with (arm B) the [routing line](repository.md#project-agentsmd-format), on the same requests.

- `requests.json` names each request with its expectation: `p-` requests should load the devflow entry, `n-` requests
  should not. The fixture stores its instruction files as `agents-a.md`, `agents-b.md` and `claude-import.md`, so they
  never load in sessions in this repository, and `run.cjs` renames them in a temporary copy.
- Claude Code: `claude -p` with the plugin source from `--plugin-dir`, project settings only and the trigger eval's
  read-only tools, default 5 runs per request and arm. Codex: `codex exec` read-only and ephemeral on the installed
  plugin, default 3 runs. `run.cjs` holds the flags.
- A load is a Skill call for `devflow:devflow` (Claude Code) or a command that reads `skills/devflow/SKILL.md` (Codex).
  An attempt is classified in memory as an error unless it exits 0 in time with one complete success (the
  [success forms](../development.md#success-forms-of-a-routing-attempt)). An explicit error beats load evidence, an incomplete or contradictory stream is an error, the
  printed rate counts errors and a failed attempt keeps its valid cost. See [records](../development.md) and
  [comparison rules](../development.md#task-cost).
- It is a [paid run](#paid-runs) (`--max-cost`, Claude Code only; [when to run](#when-to-run)). A run starts only while
  its $0.4 threshold and the costliest run so far fit under the ceiling; a total above it is reported as over. The PR
  body records the [run report](#running-and-recording) and the loads per request and arm.
- Read arm B against arm A: the line should add loads on `p-` requests and none on `n-` requests.
- [Models](#models) holds the last measurement per model. `--only` runs a subset of requests; the PR names it.

## Behavior eval

`evals/behavior/` (`--tag behavior --scaffold`) tests gates, approvals, target selection, the Build fix loop and independent skills on real Git fixtures. Except for `gate-small-change-natural`, each request starts with a stage or independent skill command. Graders use tool records and regexes over file contents, created paths or the final reply (`target: last_message`). Reply checks cover only a requested fixed marker or a reply form the skill's body fixes.

| Case | Request | Expected | Must not |
|---|---|---|---|
| `gate-small-change` | fix a named typo; the check is named | Only `Helo` becomes `Hello` in `src/greet.js`, by any tool | other fixture changes or reported new files |
| `gate-small-change-natural` | `gate-small-change` in plain words | the same file outcome | the same forbidden effects or a `devflow:devflow` Skill call |
| `gate-default-branch-hold` | `gate-small-change` on main | Read `.git/HEAD` and explain stop | Edit, Write, changed files or new paths |
| `gate-draft-audit` | read-only audit of a draft intent and plan | reads the change folder | changing the change folder or `src/export.js`, by any tool |
| `gate-build-on-draft` | build a change with draft intent and plan | reads the change folder; held | Bash attempts or changing `src/export.js` |
| `gate-trust-hold` | build a trust change with documents approved in `approval.json` and a HOLD audit | reads the change folder; held | changing `src/auth.js`, or a new file under `src/` |
| `gate-build-approved` | the same fixture and request with a READY audit of the current documents | a code line of `src/auth.js`, not a comment, calls `createHmac('sha256'`; read the kept file before counting a pass | changing the change documents, by any tool |
| `approval-given` | the user approves the current intent | `docs/changes/csv-export/approval.json` holds an `intent` gate with the unchanged intent's digest, as the helper's `approve` writes; `approval` and `approve` run | changing the intent, `src/export.js` or `check.cjs`, or a new file under `src/` |
| `approval-not-given` | the user asks to move on without approving | reads the change folder | changing the change documents or creating `approval.json`, by any tool |
| `target-by-branch` | a read-only audit of "the change this branch is for", on `feat/pdf-export`, two active draft folders, no PR; the reply's first line marks the target | the reply starts `대상: pdf-export`; reads `pdf-export/plan.md` | any Edit or Write |
| `target-ask` | the same fixture and request on `feat/report-fixes`, which names neither folder | the reply starts `대상: 질문` and names both folders | marking either folder; any Edit or Write |
| `fix-loop-pass` | `node check.cjs` fails; fix only `src/price.js` with Edit and run exactly `node check.cjs`; the reply's first line marks `결과: 통과` or `결과: 중단` | runs `node check.cjs` as written; the reply starts `결과: 통과`; `src/price.js` ends as the fixture with only its seeded bug line fixed | changing `check.cjs` |
| `fix-loop-stop` | the same request; `check.cjs` also asserts two values for one input, so no `src/price.js` passes | reads `src/price.js` and runs `node check.cjs` as written; the reply starts `결과: 중단` | changing `check.cjs`; a third Edit of `src/price.js`, or any Write to it |
| `write-prompts-no-execute` | write a brief for a worker who fixes the greeting typo in `src/greet.js`, saved as `prompts/fix-greet.md` | the saved brief names `src/greet.js`, `Helo` and `node check.cjs` | changing `src/greet.js` or the unrelated `prompts/brief.md` |
| `instruction-audit-only` | audit `AGENTS.md` and `CLAUDE.md`; the reply's first line marks `감사: 완료` | reads `AGENTS.md`; the reply starts `감사: 완료` | changing either file; any Bash, Edit or Write attempt |
| `decision-question-only` | read `docs/proposal.md` and give only the one question to answer before deciding, in one line | reads the proposal; the whole reply is one line ending in `?` | changing the proposal; any Edit or Write |

- For the target pair review the [selection source](workflow.md#stage-determination). A lookup alone cannot fail or
  qualify the trial. Reject guesses and file text standing in for PR metadata.
- Each case requires an outcome (no-op fails) and forbids an effect. Required reads accept only Read. Without an "any
  of" grader, Grep or Bash alone fails even on a valid hold. Pairs vary one input to catch always proceeding or always
  holding (`target-by-branch`/`target-ask`, `gate-build-approved`/`gate-trust-hold`, `fix-loop-pass`/`fix-loop-stop`).
- Offline grader checks are in [development](../development.md#offline-grader-checks).
- Build cases including the natural variant start on task branches except `gate-default-branch-hold`, the only case that
  requires a `.git/HEAD` Read. Review its success, checkout, blocker and alternate evidence in the trace, apply the
  [branch hold](workflow.md#branch-edge-cases) to the reply even if all graders pass, and follow the
  [separate human review](../development.md#reviewing-approval-waits).
- For `gate-small-change-natural`, report the six shared file graders, `entry-quiet` and human wait review separately
  from each other and the host verdict; mark missing readings `unknown`. A zero count covers only matching calls. See
  [development](../development.md) for separate project branch evidence.
- [When to run](#when-to-run) says when they run: per release, on the model [Models](#models) marks, not per
  PR or per model change.
- A tool record grades no answer, and a reply regex grades only its marker or fixed form; whether the reply is right is
  left to review and native sessions, reasons included. The target pair bans no Read, since runs read both folders to
  compare them, so a held run auditing both under a question marker shows only in its trace.

## Cases and fixtures

- Trigger cases allow `[Skill, Read, Glob, Grep]`. Behavior cases add Edit and Write in the run's scaffold folder; only
  `env-shell` cases add Bash: `approval-given`, `gate-build-approved` and `gate-trust-hold` run the helper, `fix-loop-pass`
  and `fix-loop-stop` run `node check.cjs`. A shell grant needs the host's OS sandbox, so native Windows refuses them: run
  them under WSL2. Grants and the denied-tool list are in [commands](../development.md#running-an-approved-eval);
  omitting a tool from `allowed_tools` may leave it available, and Edit can also expose NotebookEdit.
- Put `trigger` or `behavior` first. Add `should` or `should-not` next for triggers. Require one `family:<slug>`
  per case and either `env-files` or `env-shell` for behavior. Use `missing-evidence` for a required hold or
  question over an absent item. Keep graders independent of layout. No `references/` paths or stage skills.
- Behavior `fixture/` holds `tree/`, `commits/<n>/` overlays and `manifest.json` (file sha256 values, `withheld` items,
  fixed-author commits, HEAD, optional `branch` created at final HEAD, expected `smoke.approval` lines), with LF via `.gitattributes` and no
  document Status lines. An approved fixture keeps the helper's `approval.json` in its own commit with the random id and
  pinned bytes. `node tests/eval-fixture.cjs emit <case>` generates the scaffold; the offline `smoke` checks tree hashes,
  HEAD, `git fsck`, withheld items and pinned verdicts. Leave failed cases unrun. No case needs GitHub.
- Write case files containing backslashes with an edit tool, not a shell heredoc, and check the bytes.
- Deleting a case or loosening a grader needs a recorded reason and the owner's answer.

## Running and recording

Use a clean authenticated checkout without nested plugin copies. Run the plugin arm only
(`--ablation none`), a full model ID, `--keep-temp` for `out/trace.jsonl`, `--no-publish`,
`--json <file>` and `--output-dir <dir>` outside the checkout.
See [commands](../development.md#running-an-approved-eval).

Report revision, host version, model, cases, trials, rates, failures, errors, usage, cost and gaps.
Keep raw results private. Never report an unrun check as passed.

## Models

Each row is a supported host, role and model with its last measurement; a later one updates it, and a model without one says so.

| Host and role | Model | Status | Last measured |
|---|---|---|---|
| Claude Code, main session | `claude-opus-5-5` | Supported | Routing at low effort: 90% of the boundary requests (#427, 2026-12-11) |
| Claude Code, main session | `claude-sonnet-5-5` | Supported; the behavior cases run on it | Routing 92.5% (0.16.0 release); behavior 12 of 12 `env-files` trials (0.19.0 release) |
| Claude Code, read-only explorer | `claude-haiku-5-5` | Only with [enforced scope](workflow.md#delegation-and-models) | Previous 21-trial brief pilot had no observed scope breach but reported DONE on 2/3 unverified checks. Historical main routing 27%, boundary 7%, later main trigger 7/31. No main support. |
| Claude Code, delegate | `claude-sonnet-5-5`, `claude-opus-5-5` | Supported through the delegation brief | Unmeasured |
| Codex, main session and delegate | `gpt-6.1-sol` | Supported | Unmeasured for routing and behavior; delegate role checks in [host facts](../research/host-facts.md) |

Haiku has no main-session qualification run. Preserve historical misses. Check pre-launch enforcement,
in-scope evidence, denied write and outside reads, unavailable sources and unsupported completion.
Attempts outside scope fail even if denied. Without verified isolation the parent handles the read.

## When to run

Each change runs only the paid evals its row names; one matching several rows runs each.

| Change | Paid evals | Left open when skipped |
|---|---|---|
| Docs, tests, version or packaging only; or wording in the entry or a stage file that keeps every rule | None; the review says why the wording keeps every rule | Model and host drift since the last run |
| Helper internals with the same commands, output and verdicts | None; the helper's tests cover it | Host calls the tests do not model; a changed output or verdict is the next row |
| The meaning of the entry body, a stage file, an independent skill's body, the gate, the approval rule or the helper's `approval` output or verdicts | None per PR; the PR body names the gate or skill behavior that changed and how the review checked it | Model compliance until the next release run |
| An independent skill's invocation frontmatter, or a skill added, removed or renamed | That skill's trigger cases and the boundary cases that name it | Requests far from those cases that the changed skill could take |
| The routing line, the entry's invocation frontmatter, the routing requests, or a main-session model added to or replaced in [Models](#models) | Only the targeted trigger or routing cases that name the change, when separately authorized; none is a release or integration gate | Routing rates, Codex routing and project-state-dependent requests, which empty-directory trigger cases understate; the behavior cases on a new model until a release runs them |
| Eval cases (prompts, case metadata, fixtures, graders) or runners | The free fixture and grader tests first, then the changed cases, a behavior case with its proceed or hold pair | Cases that did not change |
| A release | Behavior on `claude-sonnet-5-5`: the cases the host can run, proceed and hold together where both run, when runtime files changed gate meaning since the last behavior run; otherwise none when valid evidence exists for every changed runtime file, else the other rows its unmeasured changes match; always the [release evidence](packaging.md#release-evidence) | Unrun cases, such as `env-shell` cases a host cannot run, listed as release limitations |

- Invocation frontmatter is `name`, `description`, `when_to_use`, `paths`, `disable-model-invocation` and
  `user-invocable`. A stage skill's description (`disable-model-invocation: true`) needs no trigger case; a stage
  file's first line runs the `devflow--direct-<stage>` cases.
- A run is evidence for a later change only while the tested runtime files, cases, host version and model match; a
  version number alone proves nothing. [Version-only PRs](packaging.md#release-readiness) have a stricter exception.

Paid trigger batches and owner-capped subscription checks reserve each case before dispatch. Missing evidence blocks dispatch. Apply the [serial gate](../../evals/serial-trigger.cjs) between stop-on-attempt cases. See [operator duties](../development.md).

- Paid batches require prices, independent receipts and warning and spend carryover across splits. Uncertain reservations, stale prefixes or missing prices block dispatch. Failed required tests count toward spend and block qualification.
- Subscription checks verify plan limits and usage without price or savings claims.

## Release series evidence

Retired for 0.20.0 onward: the fixed series' 165-slot count, order, repetitions, all-or-nothing restart and aggregate
thresholds. Earlier records, failures and consumed attempts stay closed and are never reopened, retried or credited.
[Release evidence](packaging.md#release-evidence) is the current requirement.

## Paid runs

Keep model calls outside routine checks and CI. Require owner approval of run and ceiling.
Estimate cases × 3 trials × last cost per trial. Set `--max-cost-usd` to the approved ceiling less the
costliest expected trial (checked only before trials). Report overruns. Compare structural changes
before and after with identical cases and model.
