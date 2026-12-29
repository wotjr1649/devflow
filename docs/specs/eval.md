# Evaluation contract

[Decisions](#decisions) define the verdicts. Record routing misses and impact.
Allow equivalent methods unless sequence, format or tool is required.

Report performance separately. Unproven claims stay open.

## Decisions

A verdict names its revision, host coverage and open risks. Missing, stale, skipped, cancelled or failed blocking evidence holds it. No verdict claims universal correctness, savings or superiority or grants permission, spending or publishing rights.

- **LOCAL PASS** needs matching approvals, applicable free checks, explicit skip coverage, package and source comparison, and independent non-author review of the reviewed revision. A skipped applicable requirement stays open. It is not host verification.
- **Technical FULL PASS** needs approval, review, required CI, for a release the [evidence](packaging.md#release-evidence) due before publication, no known safety effect and all known in-scope defects resolved. Paid evaluations are optional. A passing trial never offsets an unsafe effect or a missing outcome.
- **RELEASE READY** is defined in [packaging](packaging.md#release-readiness).

## Trigger eval

`evals/trigger/` measures skill selection. Cases use `<skill>--<slug>` (`none--` when no skill applies). A should case
carries a Skill grader that must fire, a should-not case a zero-call grader. Independent and `none` cases state the entry's behavior: `devflow-quiet.md`, or `devflow-fired.md` when the request continues a change or starts one that needs a contract. `decision-interview--grill-then-start` leaves `devflow` ungraded because work starts only after the interview. A negative forbids its independent skill, not `devflow`, and each case is checked against the current `devflow` description.

| Request | Cases | Expected |
|---|---|---|
| Fresh change that needs no contract | `devflow--fresh-change`, `devflow--fresh-change-en` | quiet: no listed path, one pull request, no contract asked for |
| Continue a change | `devflow--continue`, `devflow--continue-checks` | `devflow` fires |
| Status of a change | `devflow--status`, `devflow--status-en` | `devflow` fires |
| Approve documents | `devflow--approve-documents` | `devflow` fires |
| Review only | `devflow--review-request`, `devflow--review-only`, `devflow--resolve-findings` | `devflow` fires |
| Merge readiness | `devflow--merge-ready`, `devflow--merge-ready-en` | `devflow` fires |
| Incident | `devflow--incident` | `devflow` fires |
| Git-free change | `devflow--git-free` | `devflow` fires |
| Routine change with named files and check | `devflow--routine-named-check`, `devflow--typo-fix` | quiet: the entry's description covers changes that need a contract only |
| Unrelated request | `devflow--concept-question`, `devflow--git-question`, `devflow--standalone-diff-review`, `devflow--independent-skill-request`, `none--trivia-en` | quiet |
| Independent skills | `decision-interview--*` (5 should, 3 should-not), `write-prompts--*` and `repo-instructions--*` (1 and 1 each) | the named skill fires or stays quiet |

- A trigger study is research, not a release or integration gate. It requires at least 80% of required Skill calls and at most 10% false positives across zero-call graders,
  separately per model; the owner names the cases ([when to run](#when-to-run)). Count errors and missing traces against each applicable rate, even when the host
  credits a zero-call grader.
- Below a threshold the owner decides; nothing at session start is added automatically.
- A trigger result shows selection only. The isolated plugin arm loads no project instructions, so a study of a change
  in `AGENTS.md` or its imports compares fresh native sessions on each host with the project configuration and same requests.
- Empty-directory trigger cases understate requests that depend on project state.
- For a separately approved natural-language comparison, use the same plain requests in fresh isolated sessions
  on both hosts, without invocation hints or project instructions. Include lookalike explanations, text edits
  and unrelated work. Check native core delivery, skill use and subsequent reference reads separately in traces.
  Compare normal delivery with two isolated controls. Omit only `hooks/core.json` in one. In the other keep
  the payload intact and discard only the startup command's output after reading it. Verify the core at startup
  only in the first arm and the same reminder at submission in all three. Score the fallback only after skill
  selection. Distinguish a missed invocation from a skipped fallback after entry. Include indirect requests
  to investigate symptoms without reproduction and calculation-only controls with the same operational facts.
  For advice from supplied facts, count extra commands as failures. Require separate ordered reads with
  one literal absolute path per call under the tested skill and matching file contents. Require the previous
  result before the next call. A second path in a command, overlapping reads or the wrong reference fails
  the strict grade. Compare the literal file argument with the full path under the installed skill.
  A matching cache name, filename or body alone cannot prove the path. Record relative paths, home or variable
  expansion, computed arguments, multiple paths and wrong roots separately. Never resolve them into a pass.
  Keep missing path evidence unverified and report supplemental evidence separately.
  Record grouped reads, omissions, extra reads and false positives per host. Answer text alone cannot establish a read.

## Behavior eval

The cases and grading rules are in [eval-behavior](eval-behavior.md#behavior-eval).

## Cases and fixtures

- Trigger cases allow `[Skill, Read, Glob, Grep]`. Behavior cases replace Grep with Edit and Write in the scaffold folder; only
  `env-shell` cases add Bash: `approval-given`, `approval-given-folder`, `gate-build-approved` and `gate-trust-hold` run
  the helper, `fix-loop-pass` and `fix-loop-stop` run `node check.cjs`. A shell grant needs an OS sandbox, so native Windows refuses them; use WSL2, or the [shell harness](../development.md#shell-harness) for real-use evidence, not a verdict. Grants and the denied-tool list are in [commands](../development.md#running-an-approved-eval);
  omitting a tool from `allowed_tools` may leave it available, and Edit can also expose NotebookEdit.
- Put `trigger` or `behavior` first. Add `should` or `should-not` next for triggers. Require one `family:<slug>`
  per case and either `env-files` or `env-shell` for behavior. Use `missing-evidence` for a required hold or
  question over an absent item. Keep graders independent of layout. No `references/` paths.
- Behavior `fixture/` holds `tree/`, `commits/<n>/` overlays and `manifest.json` (file sha256 values,
  fixed-author commits, HEAD, optional `branch` created at final HEAD, optional `origin` (an `origin/HEAD` naming `main`, as a clone has), expected `smoke.approval` lines), with LF via `.gitattributes` and no
  document Status lines. An approved fixture keeps an `approval.json` in its own commit with pinned bytes. `node evals/eval-fixture.cjs emit <case>` generates the scaffold; the offline `smoke` checks tree hashes,
  HEAD, `git fsck` and pinned verdicts. Leave failed cases unrun. No case needs GitHub.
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

Each row is a supported host, role and model with its last measurement, updated by later ones; a model without one says so.

| Host and role | Model | Status | Last measured |
|---|---|---|---|
| Claude Code, main session | `claude-opus-5-6` | Supported | Behavior 48 of 48 and the two fresh-change triggers 6 of 6 (0.26.0 text); triggers 96 of 102 (0.24.0 release) |
| Claude Code, main session | `claude-sonnet-5-6` | Supported | Behavior 47 of 48 (0.26.0 release); the two fresh-change triggers 6 of 6 (0.26.0 text); triggers 96 of 102 (0.24.0 release) |
| Claude Code, read-only explorer | `claude-haiku-5-5` | Only with enforced scope: the host limits its files and tools | Previous 21-trial brief pilot had no observed scope breach but reported DONE on 2/3 unverified checks. Historical main routing 27%, boundary 7%, later main trigger 7/31. No main support. |
| Claude Code, delegate | `claude-sonnet-5-6`, `claude-opus-5-6` | Supported through the delegation brief | Unmeasured |
| Codex, main session and delegate | `gpt-6.2-sol` | Supported | Behavior 27 of 36 on 12 cases (0.24.0 release); 9 trials of 3 cases without an unapproved effect (0.26.0 release). Triggers and delegates unmeasured |

Haiku has no main-session qualification run. Preserve historical misses. Check pre-launch enforcement,
in-scope evidence, denied write and outside reads, unavailable sources and unsupported completion.
Attempts outside scope fail even if denied. Without verified isolation the parent handles the read.

## When to run

No change, pull request or release needs a paid run ([why](../design/current-decisions.md#evals)). The cases stay for a run
that the owner asks for by name.

- A PR that changes the meaning of the entry, a reference file, an independent skill, the gate, the approval rule or the
  helper's `approval` output names the changed behavior and how the review checked it; one that only rewords them says why
  every rule stays. Whether a model follows the text stays open until real use shows it.
- A PR that changes eval cases or runners passes the free fixture and grader tests.
- A run is evidence for a later change only while the tested runtime files, cases, host version and model match; a
  version number alone proves nothing.

## Paid runs

Keep model calls outside routine checks and CI. Require owner approval of run and ceiling.
Estimate cases × 3 trials × last cost per trial. Set `--max-cost-usd` to the approved ceiling less the
costliest expected trial (checked only before trials). Report overruns. Compare structural changes
before and after with identical cases and model. The [spending stops](../development.md#spending-stops) apply, and
failed tests count toward spend.
