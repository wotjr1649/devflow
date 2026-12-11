# Spec: Name the supported models and when each is measured

## Goal

`docs/specs/eval.md` names the supported models, their evidence and when each is measured ([intent](intent.md)).

## Rules

1. `eval.md` gets `## Models` before `## When to run`, with a contents link, holding this table. Statuses and evidence
   are taken from the records named; a later measurement updates its row.

   | Host and role | Model | Status | Last measured |
   |---|---|---|---|
   | Claude Code, main session | `claude-opus-5-5` | Supported | Routing at low effort: 90% of the boundary requests (#427, 2026-12-11) |
   | Claude Code, main session | `claude-sonnet-5-5` | Supported; the behavior cases run on it | Routing 92.5% (0.16.0 release); behavior 12 of 12 `env-files` trials (0.19.0 release) |
   | Claude Code, main session | `claude-haiku-5-5` | Supported when the session starts with `/devflow` | Routing: 27% of all requests, 7% of the boundary ones (#427, 2026-12-11) |
   | Claude Code, delegate | `claude-haiku-5-5` | Supported through the delegation brief (`skills/devflow/references/delegation.md`) | Brief compliance in a local pilot outside `evals/`: 21 trials, no read-only, file-scope or test violation; with a check it had not verified, 2 of 3 reported `DONE` and named the check as unverified (#427, 2026-12-12) |
   | Claude Code, delegate | `claude-sonnet-5-5`, `claude-opus-5-5` | Supported through the delegation brief | Unmeasured |
   | Codex, main session and delegate | `gpt-6.1-sol` | Supported | Unmeasured for routing and behavior; delegate role checks in host facts (`docs/research/host-facts.md`) |

2. The When to run row "The routing line, the entry's invocation frontmatter, the routing requests, or the default
   model" becomes "The routing line, the entry's invocation frontmatter, the routing requests, or a main-session model
   added to or replaced in `[Models](#models)`". Its paid evals become "The full trigger eval and the routing check on
   the Claude Code main-session models in Models" (the clause "on a model change, the behavior cases too" is removed).
   Its "left open" cell adds "the behavior cases on a new model until a release runs them".
3. The release row's behavior cell names the model: "Behavior on `claude-sonnet-5-5`: ...", the rest unchanged.
4. The routing check's "Last measured on Claude Code with ..." line is replaced by a link to Models; Models is the one
   place for per-model results.
5. `README.md`'s "Models:" bullet becomes: the supported models and what was measured on each are in the
   `[eval contract](docs/specs/eval.md#models)`; with Haiku as the main model, start with `/devflow`.
6. `docs/design/current-decisions.md`: "Behavior cases run per release and per default model change, not per PR
   (#444)" becomes "Behavior cases run per release, not per PR or per model change (#444, #427)"; the rest of the
   paragraph stays. The #444 test in `tests/evals.test.js` checks the new routing row and sentence instead of the old
   ones, because the owner changed that rule.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Models table | `tests/evals.test.js` "eval.md names the supported models" | `eval.md` | a `## Models` section whose table has the four columns, rows naming `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5` and `gpt-6.1-sol`, and no empty cell | a row whose status or evidence cell is empty |
| Model trigger | same test | the When to run table | the routing row names `[Models](#models)` and has no "behavior cases too"; the release row names `claude-sonnet-5-5`, whose Models row says the behavior cases run on it | the release row naming a model the table lacks |
| README pointer | same test, and `tests/links.test.js` | `README.md` | links `docs/specs/eval.md#models`; no percentage in the Models bullet | a broken anchor |

The test fails on the base `eval.md` (no Models section).

## Contracts changed

`docs/specs/eval.md`: new Models section, two When to run rows, the routing check's last-measured line.
`README.md`: the Models bullet. `docs/design/current-decisions.md`: the behavior-run sentence (rule 6).

## Preservation

No runtime file changes: `node --test --test-timeout=120000 tests/*.test.js` passes, and `node
tests/devflow-token-budget.cjs` exits 0. Every other When to run row and the paid-run approval rule stay word for word.
