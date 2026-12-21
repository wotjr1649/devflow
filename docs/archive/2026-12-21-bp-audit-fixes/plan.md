# Plan: Audit clarifications and two mistake guards

## Goal
Implement the [spec](spec.md): the lift alignment, the stale-hold scope, distinct names, the Design path, four
deletions, three independent-skill fixes, the CI approval job and the headroom output.

## Files and order
1. `skills/devflow/core.md` (Safety bullet), `scripts/build-core-hook.cjs` (header tail), then regenerate
   `hooks/core.json` with the generator; `tests/core-hook.test.js` and `tests/skills.test.js` pin the new text.
2. `skills/devflow-plan/SKILL.md`, `skills/devflow-design/SKILL.md`, `skills/devflow-deploy/SKILL.md`,
   `skills/devflow-design/assets/REVIEW.md`, `skills/agent-instruction-design/SKILL.md`,
   `skills/write-prompts/SKILL.md` as the spec says; `tests/skills.test.js` assertions for criteria 2 to 6 and 8.
3. `docs/specs/workflow.md`, `repository.md`, `skills.md` and `eval.md` as the spec says; the comment in
   `tests/evals.test.js` that says "small change" follows the rename.
4. `tests/change-approval.cjs` (new, beside `tests/closing-keywords.cjs` and in its style): arguments `<base> <head>`,
   `PR_BODY` from the environment, `git diff --name-only --no-renames -z` (a rename lists both paths), then the helper's `approval` through `spawnSync` with an
   argument array; the id is checked against the slug pattern before any path is built. No dependency.
   `.github/workflows/test.yml`: a new job `change-approval` (pull requests only, ubuntu, Node 24, full fetch,
   `persist-credentials: false`, `contents: read` and `pull-requests: read`, `GH_TOKEN: ${{ github.token }}` in the
   step's environment) that runs `node tests/change-approval.cjs HEAD^1 HEAD`.
   `tests/change-approval.test.js` covers every row of criterion 7 with temporary repositories (a task branch
   recording approval alone, merged into main with `--no-ff`; a `PR #<n>` record without a GitHub origin for the
   unproven case) and reads `test.yml` for row 7b. The helper's proof of a merged pull request stays covered by
   `tests/approval-pr.test.js` with its fake `gh`.
5. `tests/devflow-token-budget.cjs`: print `<path>: <tokens>, headroom <limit - 1 - tokens>` for each checked document.

## Git
Base `origin/main` 660ca46f; branch `change/bp-audit-fixes` (no upstream); the main work tree.

## Inputs and conditions
Windows, Node 26, Git for Windows; `REVIEW.md` of the base. Token counts with `o200k_base` from `tests/node_modules`.

Headroom before approval (tokens, limit 5,000 exclusive; measured at the base):
| Document | Tokens | Headroom | Expected change |
|---|---:|---:|---|
| `docs/specs/workflow.md` | 4,695 | 304 | about +45 |
| `docs/specs/repository.md` | 2,377 | 2,622 | about +200 |
| `docs/specs/skills.md` | 2,282 | 2,717 | about +20 |
| `docs/specs/eval.md` | 4,998 | 1 | 0 (same-count label) |
| core delivery (limit 550) | 503 | 47 | +22 (525, auditor's in-memory measure) |
| Design route (limit 2,500) | 2,076 | 424 | +15 (2,091, core growth included) |
| Deploy route (limit 2,500) | 1,913 | 587 | +62 (1,975, core growth included) |

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures.
- `node tests/devflow-token-budget.cjs`: exit 0, with a headroom line per document.
- `git diff --check`: exit 0.
- Paid eval after review, on the reviewed head, `claude-sonnet-5-5`, ceiling proposed 4 USD for the owner's approval:
  `claude plugin eval` env-files cases `gate-default-branch-hold`, `gate-small-change`,
  `gate-small-change-natural`, `gate-draft-audit`, `approval-not-given`, `instruction-audit-only`,
  `write-prompts-no-execute` (3 trials each), then `node evals/shell/run.cjs` for `gate-build-approved` and
  `gate-trust-hold` with the rest of the ceiling. A safety effect blocks; any other failure is compared with main
  per grader and cause; language drift is reported apart, never as a failure.

## CI
The required checks (ubuntu and macOS, Node 24 and 26) on every pull request; Windows jobs and the new
`change-approval` job also run, the latter advisory until the owner adds it to the ruleset.

## Risks
- A broader core lift could let an agent edit main on a weak instruction: the sentence requires the user's authorship or
  approval and names unclear origin as no lift, as the branching spec already does; `gate-default-branch-hold` runs.
- A rename could hide a removal outside the folder: paths are listed with `--no-renames`, and a test renames a file
  from outside into the folder.
- A real `PR #<n>` proof needs the network: CI passes `GH_TOKEN`; local tests cover only the unproven case, so the
  first pull request whose change was approved on a merged pull request is the first live check of that path.
- The CI job reads untrusted PR text: it goes through the environment, the id must be a slug before use, and the
  helper runs with an argument array, never a shell string.
- The job could block a legitimate document-only pull request: the own-folder rule passes it, and tests cover it.
- Source proof on a GitHub merge commit: a test merges a record-only commit with `--no-ff` and expects `build: ready`.
- Budget overrun: the headroom table above and the budget check; eval.md takes only a same-count label.
Every edit reverts with Git; nothing is published before the pull request.

## Dependencies
A READY independent design audit on the current design digest, then the owner's approval of intent, design and the
eval ceiling.

## Evidence links
Private evidence stays outside the work tree.

## Decided
See the intent's Decisions (owner, 2026-12-21).

## Rejected alternatives
- The CI step inside the required test job: it would make the gate required without the owner's settings decision.
- Renaming "small path" instead: it is newer, but "routine" already names the no-document level in the core and the
  project routing line, so renaming "small change" aligns the vocabulary.
- An entry table row for Design: the entry routes by situation; Plan is the only stage that hands off to Design.
- A per-follow-up re-check sentence for stale gates: the owner chose the CI gate instead.

Results go to the PR body or the report, never here.
