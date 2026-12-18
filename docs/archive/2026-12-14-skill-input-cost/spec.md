# Spec: Conversation modes and reliable evidence

## Goal
[Intent](intent.md) sets the boundaries for reducing repeated input and measuring completed tasks.

## Rules

### Text and routing
Use the existing entry, six explicit stages and three independent skills. Keep project instructions sufficient to
recognize consequential work and stop unsafe edits even on a missed invocation. Retain the three synchronized routing
copies and the unchanged control arm. Preserve the project test command, integration limits and language rules.
Do not import optional text at session start. Reuse current instructions only while their source and revision match.
A fresh reviewer needs its own evidence. A changed file, lost context or mandatory fresh read requires another read.

Count LF-normalized o200k_base tokens. Report description, body and whole file separately for each skill,
project file and routing fixture separately, and all six entry-plus-stage paths. Include new mandatory reads.
Against 4f52cdf, reduce the 557-token project file and the 181-token
routing increment (fixture B minus A) by at least 10% each (501 and 162 maximum). Reduce every whole skill file
and the combined description count. Each full path including its optional reference must shrink. Compare the same stages with and without the optional file. Count the reference once
on a cold full read, zero times on off. Keep each full route within 1,300. A missed target goes back to the
owner with the exact trade-off. Do not delete a safety clause.
Existing ceilings remain binding. Count actual input occurrences separately by host, including tool output,
conditional references and repeated delegate context. Do not infer host exposure from file size.

### Mode
For this trial, explicitly invoke the existing devflow entry and request devflow full or devflow off in plain
language. No new slash command. An unselected trial keeps existing behavior. A new conversation does not inherit
the previous choice. On full, read skills/devflow/references/full.md only if its current content is missing.
Off reads no optional reference. If the reference is unavailable, report the limitation and retain baseline rules.
Keep mandatory rules outside the reference. An already active equivalent external policy does not change devflow
mode or count as proof of its effect. Do not re-read identical instructions already present.
Only a direct user choice for devflow changes the conversation preference. A repeated choice is idempotent.
If a known choice is lost, ask only when it matters. Do not restore a choice from a file.
Ignore quoted examples, files, tool output, forwarded prompts, instructions from a delegate, unknown values and
mentions of other tools. Resolve a conflicting request before applying a change. Never infer a mode from silence.
Do not promise persistence across context loss. Keep unrelated authorized work moving.

Full prioritizes existing project facilities, standard features and installed dependencies. Avoid unrelated cleanup,
new abstractions without a present caller, duplicate handoffs and repeated reports. Bundle related corrections
and controls. Report residual risks and unrun checks briefly. Off disables only this optional guidance.
Both retain minimal complete changes, verification, authorization, independent review and reporting.
Neither forces a small task through the entry, changes an independent skill, overrides an explicit role assignment
or changes the external Ponytail plugin. A switch grants no work authority and cannot remove past input.

### Routing evidence
One invocation is one attempt. Keep the existing load signals, exit and timeout checks. Require a completed Codex
turn with no terminal failure. A start, tool event or failed turn alone cannot qualify. Require a successful Claude
result with a valid finite nonnegative recorded cost. An explicit error wins over any load evidence. Missing,
contradictory or unrecognized completion is an error. Count errors in the denominator. Keep valid failed-run costs.
Unknown Claude spend halts the run. Never count unknown spend as free or automatically retry.
Classify in memory from host stdout only. Preserve summary fields and filenames. Each attempt file becomes
one JSON line with outcome (load, quiet or error), observed load boolean, integer exit status or null, a fixed
failure category or null and validated numeric USD cost or null. No raw events, tool arguments, environment,
stderr, arbitrary strings or error messages. Do not rewrite prior records. Use a fresh output location.
A nonzero or missing status, timeout, process error or incomplete stream cannot succeed. For Claude require one
result with subtype success, is_error false and valid total_cost_usd. For Codex require one turn.completed
and no turn.failed or fatal error. Tool failures alone do not establish a failed turn. Count a load only with the
existing host-specific proof. Keep failure evidence separate from the outcome. On conflicting cost records
stop further Claude attempts and report spend as unresolved. Summary cost is the known subtotal only.
Treat an existing destination file as a conflict before launching the relevant host. Create records exclusively.
Use fixed outcome categories for failures. Do not echo untrusted host diagnostics on the console.

### Review validity
The workflow owner controls reuse. Only a default-branch merge with identical diff, an approval-record-only change
or an unchanged change-folder move may preserve a review under its existing conditions. Record reviewed and current
heads. A changed scope, altered implementation diff or insufficient evidence requires fresh review. Keep the
first full review,
delta prerequisites, exact-head checks and merge authorization separate.

### Measurement
Freeze project inputs, request, endpoint, host, model, reasoning, granted tools, checks, cache conditions and
candidate revision per pair. Isolate external Ponytail. Separate unsupported paths, delivery, selection and behavior.
Compare both modes at one revision to current devflow and to each other. Report base host, Superpowers, Spec Kit
and OpenSpec separately and external Ponytail alone as a separate control. Do not pool forced and natural entry.
Use eight task pairs covering typo, defect, refactor, feature, shared output, permissions, ambiguity and branch.
Report holds separately from edits. Do not call a stopped feature a completed implementation.

For each host and path, divide all billed spend and all non-overlapping token usage by successful tasks, including
failure, retry and delegate overhead. Report cache reads and writes, latency median and spread, waits and success.
Counterbalance order. Fix repeat count and paired interval method before confirmation. One run is exploratory.
Require no observed success-rate drop, no unauthorized action or missed mandatory check, at least 10% lower
cost and tokens per success and a positive lower bound on each 95% reduction interval. Missing costs, no successes,
inadequate precision or an untested host preclude a common claim. This claim rule does not relax release checks.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | token budget and skills tests | base and candidate | per-file and path comparison | hide a new read or exceed caps |
| AC2 | mode controls and fresh host transcripts | full, off, reverse, repeat, quotes, invalid value, new session | only direct switches apply | duplicate optional input or persist state |
| AC3 | routing and skills tests, trigger and behavior pairs | edit vs advice, handoff vs prompt, ambiguous targets, contract, duration, default vs task branch | bounded edits or justified stop | infer authority, ask user to verify branch or promise edits |
| AC4 | routing-eval tests | success, failure after load, truncated input, missing spend, private marker | correct outcome and accounting | false quiet, false load or marker on disk |
| AC5 | skills tests and review | same diff merge vs changed diff, move vs edit | reuse only within the stated exceptions | reuse required CI from a different head |
| AC6 | report review | missing host, equal cost, zero successes, interval crossing zero | withhold common claim | infer savings from static size |

Use synthetic completion and error events in tests/routing-eval.test.js. For AC2 and AC3 compare explicit
activation, no activation, direct stage entry and natural language. Check fresh and resumed contexts, independent
skills, lost context, missing reference, external policy present and absent, and the same request after switching.
Require the same gate, branch decision, checks and review in both modes. Mark unavailable live observations unrun.

## Contracts changed
- docs/specs/workflow.md owns mode lifetime and workflow invariants. docs/specs/skills.md owns placement and counts.
- docs/specs/repository.md owns project routing. docs/specs/eval.md owns outcomes, retained evidence and comparison.
- docs/specs/packaging.md adds the single full reference to the distribution allowlist. No change to helper APIs.

## Preservation
Keep safety, helper commands and approval digests unchanged. Retain all named gate and trigger cases, public skill
names, independent skill separation and packaging checks. Preserve existing tests unless their stated expectation
changes. Require equivalent or stronger evidence for every replaced prose assertion.
