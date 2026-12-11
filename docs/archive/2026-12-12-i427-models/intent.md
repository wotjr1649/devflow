# Intent: Name the supported models and when each is measured

Issue: #427

## Problem

`docs/specs/eval.md` names no model list. Its [When to run](../../specs/eval.md#when-to-run) table reruns evals when
"the default model" changes, but no document says which model that is, which models devflow supports, or what was
measured on each. The measurements exist but are scattered: routing rates per Claude Code model in `README.md` and #427,
one behavior run per release on `claude-sonnet-5-5`, and a first pilot of Haiku delegates following a devflow brief in
#427 (2026-12-12). The owner runs Opus as the main model, routes delegates to Haiku, Sonnet and Opus, and uses Codex for
reviews, so a reader cannot tell which of these combinations is backed by evidence.

The table also reruns the behavior cases on any default model change, a paid run whose trigger is undefined.

## Outcome

- `eval.md` holds one model table: each host, role and model with its support status and its last measurement, or
  "unmeasured".
- Adding or replacing a model in that table runs the trigger eval and the routing check on it; it does not rerun the
  behavior cases.
- The behavior cases run only on the release row, on one named model.
- `README.md` points to the table instead of restating its figures.

## Affected users and systems

Maintainers and reviewers of this repository; users choosing a main model. `docs/specs/eval.md`, `README.md`,
`docs/design/current-decisions.md`, `tests/evals.test.js`. No runtime file (entry, stage files, helper) changes, so the
gate and approval behavior do not.

## Constraints

- Every paid run still needs the owner's approval of the run and its ceiling; this change runs none.
- A model with no measurement is listed as unmeasured, never as measured.
- Public text holds no local absolute paths.

## Decisions

- Main-session models: Opus 5.5 and Sonnet 5.5 are supported; Haiku 5.5 only when the session starts with `/devflow`,
  because it picked the skill on its own for 27% of requests (owner, chat, 2026-12-12).
- Behavior cases keep running only when a release changes gate meaning, on `claude-sonnet-5-5`; Opus is not added
  because of its cost, and a model change no longer reruns them (owner, chat, 2026-12-12). Stopping behavior runs
  altogether was considered and rejected: earlier runs do not show that changed gate wording is followed.
- Delegate models are listed with their evidence only; adding delegate cases to `evals/` is left to #427's second
  criterion (owner, chat, 2026-12-12).

## Open questions

None.

## Acceptance criteria

- `eval.md` has a `## Models` section whose table lists the Claude Code main-session models `claude-opus-5-5`,
  `claude-sonnet-5-5` and `claude-haiku-5-5`, the Claude Code delegate models and the Codex model `gpt-6.1-sol`, each
  with a status and its last measurement or "unmeasured"; a test in `tests/evals.test.js` checks the section and that
  no row leaves a cell empty.
- The When to run row for routing changes names adding or replacing a model in that table and no longer reruns the
  behavior cases on a model change; the release row names `claude-sonnet-5-5` for the behavior cases, and that model's
  row says so; the same test checks both.
- `README.md`'s model note links to `docs/specs/eval.md#models` and keeps only the advice to start Haiku with
  `/devflow`; `tests/links.test.js` passes.

## Scope, exclusions, dependencies and permissions

In scope: the four files above. Out of scope: new or changed eval cases, any paid run, Codex measurements, and #427's
second criterion. No external effect beyond the PR; merging needs the owner's approval.
