# Intent: Make the routing line the supported path to automatic devflow loading

Issue: #431

## Problem

The routing check (Claude Code 2.1.345, revision 303d181, 5 runs per request and arm) found that the project routing
line decides whether devflow loads at all:

- Without the line, Haiku 5.5 loaded devflow on none of the 7 `p-` requests, and Sonnet 5.5 on neither of the two new
  build requests (Sonnet ran only the three new requests). Sonnet went straight to writing `src/csv.js` from the
  change documents, with no approval check.
- With the line, Sonnet loaded devflow on 10 of 10 build runs, and Haiku on 32 of 35 `p-` runs; the other 3 loaded
  devflow and then hit the turn limit, so they count as errors. No `n-` request loaded devflow in either arm.

`docs/specs/repository.md` and README call the line optional, and `docs/specs/workflow.md` says hosts route by skill
descriptions, which overstates what a project gets without it. Without devflow loaded, the approval gate does not apply.

## Outcome

- README, `repository.md`, `workflow.md` and the design overview and decisions say the routing line is what makes agents load devflow without being asked;
  without it, devflow is supported only when the user invokes it (`/devflow` or a stage command).
- `eval.md` names the models the routing check measured and when to measure again.
- The routing check carries build requests and a negative edit request, and can run a subset of requests.

## Affected users and systems

Projects that adopt devflow, README, `docs/specs/repository.md`, `docs/specs/workflow.md`, `docs/specs/eval.md`,
`evals/routing/` and `tests/routing-eval.test.js`.

## Constraints

- The routing line's text stays as measured.
- The plugin still ships no hooks.
- Public text holds no local paths or raw logs.

## Decisions

- The owner chose to make the line the documented requirement for automatic loading (chat, 2026-12-11).
- The owner held a write-time hook gate: the line alone fixed routing for both models (chat, 2026-12-11).
- The owner authorized merging after CI and an independent review pass (chat, 2026-12-11).

## Open questions

None.

## Acceptance criteria

- README and `repository.md` no longer call the routing line optional; they state that automatic loading needs it and
  that without it devflow runs on explicit invocation.
- `workflow.md` Session start says the same.
- `eval.md` lists the measured models (`claude-sonnet-5-5`, `claude-haiku-5-5`) and the triggers for a new run.
- `requests.json` holds `p-build`, `p-build-feature` and `n-fix`; `--only` refuses an unknown id before any host
  runs, under test.
- The PR records the measurement: revision, host version, models, runs, loads per request and arm, and cost.
- The full test suite passes.

## Scope, exclusions, dependencies and permissions

Out of scope: hooks, changing the line's text, and Codex routing for these requests, which this run did not measure
and the documents will say so. Merging follows the owner's authorization above.
