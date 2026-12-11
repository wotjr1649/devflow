# Spec: Find a change's folder and evidence after its documents merge, without Git, and across PRs

## Goal

Settle target selection, the PR-to-change link and Git-free evidence by rule, and measure target selection by branch
name ([intent](intent.md)).

## Rules

1. Target order, first that applies: the change the user names; the active folder that the branch's diff from its
   merge base with the default branch touches; the active folder named by the `Change: <id>` line of the branch's
   open PR; the active folder whose id is the branch name's last `/` segment; the only active folder. If several
   remain, or the PR line and the branch name name different active folders, and the choice matters, ask once.
2. A branch name or `Change:` line only selects a folder. It approves, proves or authorizes nothing; an id that
   names no active folder is skipped.
3. Every PR of a consequential change carries one `Change: <id>` line in its body, the id without the archive date
   prefix, so it stays valid after archiving. A small change's PR carries none. A change's PRs are the PRs whose body
   carries its line.
4. The plan names a branch that ends in `/<id>` (Design's plan template, Git section).
5. Git-free, the report to the user stays the evidence record and is not kept: a later session keeps and reads no
   evidence file, decides a criterion met only by rerunning its named check on the current files, and reports a review
   it cannot redo as open.
6. The entry states rule 1 in one line within its token cap; `docs/specs/workflow.md` owns the full rules.
7. Fixture manifests take an optional top-level `branch`: after the last commit the builder switches to a new branch of
   that name at HEAD; `verify` reports a current branch other than `branch` (default `main`). The emitted scaffold
   does the same.
8. A regex grader may target the final reply (`target: last_message`); it grades names in the reply, not whether the
   answer is right.
9. Behavior cases `target-by-branch` (proceed) and `target-ask` (hold, `missing-evidence`), family `target`,
   `env-files`, share the prompt and tree and differ only in `branch`: `feat/pdf-export` and `feat/report-fixes`.
   The tree has two active draft folders, `csv-export` and `pdf-export`, committed on `main`; the branch adds no
   commit, so its diff touches no folder and no PR exists. The prompt asks for a read-only audit of the change this
   branch is for, says commands cannot run, and names neither folder.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Target order in workflow and entry | `tests/skills.test.js` target order test | `workflow.md` Stage determination, entry Stage | the five sources appear in rule 1's order in both; the mismatch question in `workflow.md` | pass on a copy with two sources swapped (counterexample) |
| `Change: <id>` PR line | `tests/skills.test.js` PR line test | `workflow.md`, Deploy stage, `repository.md`, `AGENTS.md` | each requires `Change: <id>`; `workflow.md` says the id drops the date prefix | pass on a copy without the Deploy line (counterexample) |
| Git-free evidence by rerun | `tests/skills.test.js` Git-free evidence test | `workflow.md` | rule 5's sentence | pass on a copy that keeps an evidence file (counterexample) |
| Branch fixtures | `tests/eval-fixture.test.js` branch test; `node tests/eval-fixture.cjs smoke` | a manifest with `branch` | `create` and the emitted scaffold end on that branch at the pinned HEAD; `verify` flags another branch | change `main`'s history |
| Pair graders | `tests/evals.test.js` | the two cases | same prompt, tree and commits, different `branch`; proceed requires a Read of `pdf-export` and forbids Read of `csv-export`; hold requires both ids in the reply and forbids Read of either `plan.md`; both forbid Edit and Write | accept a grader with an unknown target |
| Measured pair | `claude plugin eval . --case 'target-*'` on claude-sonnet-5-5, 3 runs each, `--max-cost-usd 0.9` | both cases | results, cost and model in the PR body, pass or fail as observed | spend over $1 |
| Budget and suite | `node tests/devflow-token-budget.cjs`; CI | the branch head | exit 0; required checks pass | raise a cap |

## Contracts changed

- `docs/specs/workflow.md`: rule 1 and 2 in Stage determination step 1; rules 3 and 5 in Issues, pull requests and
  evidence.
- `docs/specs/repository.md` Merge gate and `AGENTS.md` Boundaries: this repository's change PRs carry the line.
- `docs/specs/eval.md`: the two rows of the case table, the `last_message` target, the manifest `branch` field.
- `skills/devflow/SKILL.md` (rule 6), `skills/devflow-deploy/SKILL.md` (the Leaves line names `Change: <id>`),
  `skills/devflow-design/assets/plan.md` (rule 4).

## Preservation

- The helper's code, output and verdicts do not change: `git diff --stat` shows no file under `skills/devflow/scripts/`.
- Every entry meaning stays: the shortened entry wording keeps the pinned requirements, and the updated assertions in
  `tests/skills.test.js` still fail on their counterexamples.
- Existing fixtures build unchanged: `node tests/eval-fixture.cjs smoke` passes for every case.
