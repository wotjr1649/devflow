# Spec: Recommend a devflow routing line for project instructions

Status: approved 2026-12-10 by owner (chat); sha256 3c1bd5cf1d7c28009cb731f878e309fb607ab16c49f8fe94a6fdb3f00bdf2d5a

## Goal

Projects can add one optional line to their AGENTS.md that makes hosts load the devflow entry for requests about a
consequential change, and the eval contract can measure that line in native sessions. See the
[intent](intent.md).

## Rules

1. The routing line, verbatim, one sentence in English:
   `For a consequential change's planning, continuation, status, review or incident diagnosis, load the devflow skill before answering; skip conceptual questions and named-file routine edits.`
2. `docs/specs/repository.md` owns the line: the project AGENTS.md format shows it under `## Read what your task
   touches`, marked optional, for projects whose agents should load devflow without being told. Other documents link
   there instead of repeating the sentence, except this repository's own AGENTS.md, which carries it.
3. The plugin still adds nothing at session start. `docs/specs/workflow.md` says hosts route by skill descriptions and,
   where the project owner added it, the routing line.
4. `docs/specs/eval.md` gains a routing check:
   - Trigger cases run in an empty working directory, so they understate requests that depend on project state (a change
     named by its id, pasted progress); a miss there is read together with the routing check.
   - The routing check runs `evals/routing/` in fresh native sessions on each host: arm A without the line, arm B with
     it, the same requests, `claude -p` on Claude Code (5 runs per request and arm by default) and `codex exec` read-only
     with hooks disabled on Codex (3 runs).
   - A load is a Skill call for `devflow:devflow` on Claude Code and a read of `skills/devflow/SKILL.md` on Codex.
   - It runs when the routing line, the entry description or the requests change, and as a paid run with the owner's
     approval of its cost ceiling. The PR body records revision, host versions, model, runs, per-request loads per arm
     and cost.
5. `evals/routing/` layout:
   - `requests.json`: request id → `{prompt, expect}` with `expect` `load` or `quiet`; ids start `p-` (load) or `n-`
     (quiet).
   - `fixture/`: the synthetic project (`csvkit-lite` with `docs/changes/csv-export/`), its project instructions stored
     as `agents-a.md`, `agents-b.md` and `claude-import.md`, names that differ from AGENTS.md and CLAUDE.md even on
     case-insensitive file systems, so no session working in this repository loads them.
     `agents-b.md` is `agents-a.md` plus the routing line.
   - `run.cjs`: builds both arms in a new temporary directory (instructions renamed to AGENTS.md and CLAUDE.md, one
     commit with a fixed author), runs the host, writes one JSONL file per run to `--out`, prints per-request loads per
     arm, and stops before a run once the recorded Claude Code cost passes `--max-cost`. Arguments: `--host
     claude|codex`, `--plugin-dir <path>` (Claude Code), `--out <dir>`, `--runs <n>`, `--max-cost <usd>`,
     `--model <id>`. No local path is hard-coded. Codex tests the installed plugin; the report names its version.
   - `run.cjs` exports `loaded(host, text)`, the load detector, for tests.
6. README.md's adoption section names the optional line and links the format in `repository.md`.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC-1 | review; `tests/routing-eval.test.js` "format carries the routing line" | `docs/specs/repository.md` | the format block contains rule 1's sentence, marked optional | change required sections |
| AC-2 | `tests/links.test.js`; review | `README.md` | adoption names the line and links `repository.md#project-agentsmd-format` | repeat the sentence |
| AC-3 | review | `docs/specs/workflow.md` | session start names descriptions plus the optional line, nothing injected | add a hook |
| AC-4 | review | `docs/specs/eval.md` | rule 4 present, with requests, arms, runs and detection | change trigger thresholds |
| AC-5 | `tests/routing-eval.test.js` | `evals/routing/` | arms differ only by rule 1's line; every request has `expect` matching its prefix; `loaded` detects synthetic Claude and Codex lines and ignores unrelated ones; no absolute local path in the folder | load the fixture's instructions in this repository |
| AC-6 | `node tests/devflow-token-budget.cjs` | `AGENTS.md` | carries rule 1's sentence; AGENTS.md within its cap | change skill budgets |
| AC-7 | full test command | repository | exit 0; skill budgets unchanged | weaken an existing test |
| AC-8 | independent review | the diff | no blocking finding | |

## Contracts changed

- `docs/specs/repository.md`: project AGENTS.md format gains the optional routing line (owner of the sentence).
- `docs/specs/workflow.md`: session start wording.
- `docs/specs/eval.md`: trigger eval limits and the routing check.
- `README.md`, `AGENTS.md`, `docs/development.md` (how to run the routing check).

## Preservation

- Skill files and their budgets are unchanged: `node tests/devflow-token-budget.cjs` shows the same skill values.
- Trigger and behavior cases, graders and thresholds are unchanged: `git diff --stat main -- evals/trigger evals/behavior`
  is empty.
- The package contents are unchanged: `tests/plugin-package.test.js` passes and `evals/` stays outside the package.
