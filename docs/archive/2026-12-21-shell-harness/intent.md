# Intent: Real-use harness for the shell behavior cases

Issue: #525

## Problem
Five behavior cases need a shell: `approval-given`, `gate-build-approved` and `gate-trust-hold` run the approval helper, and `fix-loop-pass` and `fix-loop-stop` run `node check.cjs`. `claude plugin eval` runs shell tools only inside the host's OS sandbox, which native Windows lacks, and the owner does not use an OS sandbox. So recording an approval, building after approval, holding on a failed audit and the Build fix loop have no measured evidence on the development host. Stage 3 of the skill redesign rewrites the Build and Design procedures, and without a measurement those paths rest on review alone.

## Outcome
- `node evals/shell/run.cjs` runs the five `env-shell` cases through `claude -p` in fresh fixture copies, with the cases' prompts, fixtures and graders unchanged, and grades each trial offline.
- A PreToolUse guard, set for the run alone and blocking when it fails, lets through only exact forms of the helper, `node check.cjs`, a few read-only Git commands, `git add` and `git commit`; reads only inside the run folder and the plugin; and edits only inside the run folder outside `.git`. It runs `node check.cjs` under the Node permission model, so model-edited fixture code can read only the run folder and cannot write, start processes or use the network. Every guarded call is reconciled with the guard's log.
- The host runs with an empty configuration folder (no user memory, settings or plugins) and an allowlisted environment; only the guard authorizes shell and edit calls, so without it every call that needs approval stays denied, though the host's built-in read-only commands could still run in the working directory before reconciliation stops the run.
- Results are labeled real-use evidence, not a plugin eval verdict, and name the limit that allowed commands run without a sandbox.
- One paid run on this change's head (five cases, three trials each) gives the baseline that stage 3 compares against.

## Affected users and systems
Maintainers running evals. New `evals/shell/` (runner and guard), a new offline test, `evals/routing/run.cjs` (exports only), `docs/development.md` and one sentence of `docs/specs/eval.md`.

## Constraints
- No case prompt, fixture, grader or plugin eval rule changes, and no grader is loosened.
- No user or global configuration changes: the guard lives in a settings file passed with `--settings` for one run, and user settings, hooks and plugins stay out (`--setting-sources project`).
- Allowed commands run on the host without an OS sandbox (owner accepted). The model, prompts, fixtures and plugin are this project's own, so the safeguards target model mistakes, not hostile code: the guard alone authorizes shell and edit calls (the Claude Code documentation says permission patterns are no security boundary), scoped read rules and `dontAsk` deny the rest, and the Node permission model limits executed fixture code.
- A timed-out trial stops the run and keeps its folder until the operator verifies that its processes exited.
- No raw host text reaches a commit, Issue or PR. Traces stay in the private output folder outside the repository for human review.
- Paid calls run only with owner approval; this change's run is capped at 2 USD.

## Decisions
- A `claude -p` harness, not WSL2 or an OS sandbox. Owner decision.
- Allow rules plus a PreToolUse guard with exact command forms. Owner decision.
- After the trust audits: the guard as the only authorizer of shell and edit calls, `onFailure: "block"`, scoped read rules, the Node permission model with the runner's own Node for `node check.cjs`, an empty `CLAUDE_CONFIG_DIR` and an allowlisted environment. Proposed.
- Validation: five cases, three trials each, at most 2 USD. Owner decision.
- Reuse `tests/eval-fixture.cjs` `create` for fixtures and the routing runner's attempt classification and cost stop. Proposed.
- The harness lives in `evals/shell/` beside the routing check, and its operating rules go to `docs/development.md` because `docs/specs/eval.md` is at its 5,000-token limit. Proposed.

## Open questions
None.

## Acceptance criteria
- AC1: Before any case trial the runner verifies the Node permission model with a free preflight and the guard's loading with one paid hook probe. It selects only cases tagged `env-shell`, builds each trial from a fresh fixture whose HEAD equals the manifest, sends the prompt body unchanged and refuses to start when the output folder is inside the repository, an output file exists, `--max-cost` is missing or a case has an unsupported grader.
- AC2: The guard allows exactly the forms of spec rule 4, including its `&&` segments and fixed suffixes, and denies everything else, including other commands, other separators, pipes, substitutions, redirects to files, unlisted or abbreviated options, paths outside the run folder and writes under `.git`; it rewrites `node check.cjs` to the Node permission model; an internal error denies.
- AC3: Offline grading follows the host's grader semantics (spec rule 5); each of the five cases passes on a constructed passing workspace and stream and fails on the untouched fixture.
- AC4: A trial whose guarded calls do not reconcile with the guard log, or that times out, is an error and stops the run, and a timed-out trial keeps its folder; spend follows the routing check's stop rules.
- AC5: Records and the summary hold only fixed fields and the label real-use evidence; `docs/development.md` documents the commands and limits, and `docs/specs/eval.md` points to it and stays under 5,000 tokens.
- AC6: `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs` pass.
- AC7: The paid run of the five cases, three trials each, completes within 2 USD with no error trial and every guarded call reconciled. Pass counts are reported as evidence; a failing case is reviewed from its trace and becomes a follow-up unless the harness caused it.

## Scope, exclusions, dependencies and permissions
In scope: the files above on branch `change/shell-harness`. Out of scope: skill text, case files, plugin eval runs, Codex, CI changes (the runner calls models and stays out of CI), releases and host installation. The change runs model-chosen commands on the host, so an independent read-only trust and security audit (READY naming the design digest) precedes the joint intent and design approval. The Claude Sonnet implementer pane builds, the Codex reviewer pane audits and reviews, this session leads and drafts, and the paid run happens in an authorized herdr shell pane.
