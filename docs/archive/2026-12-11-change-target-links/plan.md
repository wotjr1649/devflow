# Plan: Find a change's folder and evidence after its documents merge, without Git, and across PRs

## Goal

Implement [the spec](spec.md).

## Files and order

1. Tests first, failing on main: `tests/skills.test.js` (target rule, PR line, Git-free evidence; the pinned entry
   sentences updated to the new wording), `tests/eval-fixture.test.js` (branch), `tests/evals.test.js` (the
   `last_message` target and the pair).
2. `tests/eval-fixture.cjs`: the optional `branch` in `create`, `verify` and `emitScaffold`.
3. `evals/behavior/target-by-branch/` and `evals/behavior/target-ask/`: prompt, graders, `fixture/`, generated
   `case.yaml` and `scaffold.sh`; `pin` then `emit`.
4. `docs/specs/workflow.md`, `docs/specs/repository.md`, `docs/specs/eval.md`, `AGENTS.md`.
5. `skills/devflow/SKILL.md`: the measured wording below, 700/700 tokens; `skills/devflow-build/SKILL.md` (rule 5,
   one bullet); `skills/devflow-deploy/SKILL.md`; `skills/devflow-design/assets/plan.md`. Entry wording (each a
   replacement):
   - Stage: `Target, per request: the named change, else the active folder the branch's diff, open PR's \`Change:\`
     line or name after \`/\` names, else the only one; several: ask.`
   - Evidence: `Store no progress, stage or handoff;` and `reuse only while all match`.
   - Gate scope: `small changes, drafts and read-only work proceed.`
   - Artifacts: `\`spec.md\` if contracts change`; Helper: `if unknown, hold the check; never search for it.`;
     Safety: `retry from old input` and `Keep secrets and private data from model-visible output`.
6. `docs/design/current-decisions.md` or `README.md` only where they restate target selection or PR body fields.
7. Archive this folder in the last PR.

## Git

Base `main`; branch `docs/change-target-links` in a separate worktree; one PR whose body carries
`Change: change-target-links` and `Refs #421`.

## Inputs and conditions

Node 22 or later; `tests/node_modules` for the token budget; Claude Code 2.1.345 or later for the eval run, from a
terminal where eval processes can authenticate.

## Commands and expected assertions

- Each new test fails on main and passes after the change, unchanged.
- `node --test --test-timeout=120000 tests/*.test.js`: exit 0.
- `node tests/devflow-token-budget.cjs`: exit 0.
- `node tests/eval-fixture.cjs smoke`: every case ok.
- `claude plugin eval . --tag zz-no-such-tag --no-publish --trust-plugin --json <out>`: no case load error, so the
  `last_message` target loads.
- The paid run of the spec's measured-pair row, results kept outside the work tree.

## CI

The required checks on the PR head; the advisory jobs recorded.

## Risks

- The model may not learn the branch name without Bash: Claude Code's session context names the current branch, and
  `.git/HEAD` is readable. A failing proceed run is reported as measured, not hidden or retried into a pass.
- Without a Read ban, a held run that audits both folders under a question marker passes; the trace review of each run
  covers it.
- A reply marker tests the prompt's format as well as target selection: both cases ask for it identically, so a run
  that ignores it fails on both sides and shows up as a format failure, not a target result.
- A shorter entry could drop a meaning: each changed sentence keeps its pinned requirement, and an independent review
  compares old and new.
- Undo: revert the merge commit.

## Dependencies

A READY audit of the design digest before Build; the owner's approval of the intent and design.

## Evidence links

None.

## Decided

See the intent's Decisions. The pair measures target selection, the owner's choice once gated rows proved
unmeasurable without Bash.

## Rejected alternatives

- An LLM-judged grader for the reply: its format is undocumented for this host, and a regex over a fixed marker is free.
- Ordered sources with a mismatch question: a candidate set says the same in fewer entry tokens and also asks when the
  diff and the branch name disagree.
- Measuring the Deploy row under `env-shell`: it cannot run on Windows (#415).
- A per-commit `branch` field: no case needs a commit on the branch.

Results go to the PR body or the report, never here.
