# Intent: Find a change's folder and evidence after its documents merge, without Git, and across PRs

Issue: #421

## Problem

Stage determination works from the documents, Git and the PR, but three cases in
[workflow](../../specs/workflow.md#stage-determination) are not settled by its rules:

- When a change's documents merge first (approved by merging that PR), the implementing branch's diff no longer
  touches the change folder. Target selection then falls to "the only active folder" or a question, and with several
  active folders the agent may pick or ask about the wrong one.
- PR text only carries `Refs #<n>`, and an Issue is optional. Nothing links a PR to its change id, so "merged, but
  are all criteria met?" cannot find every PR of the change.
- Git-free, the evidence record is the report to the user. A new session cannot read that report, so it cannot tell
  which criteria were met.

No behavior case measures target selection: every existing case names its change folder or has only one.

## Outcome

- Target selection finds the change from the branch even after its documents merged: from the `Change: <id>` line
  of the branch's open PR and a branch name that ends in `/<id>`, before falling back to the only active folder or a
  question.
- Every PR of a consequential change names it with a `Change: <id>` line in its body, so a change's PRs can be found
  after merge and after archiving.
- Git-free, a new session stores and reads no evidence file: it reruns each criterion's named check to decide whether
  the criterion is met, and reports reviews it cannot redo as open.
- A proceed and hold pair of behavior cases, runnable on native Windows, measures target selection by branch name.

## Affected users and systems

Agents and users running devflow on consequential changes, in Git and Git-free projects. Contracts:
`docs/specs/workflow.md` (target selection, PR text, evidence), `docs/specs/repository.md` (this repository's PR
body), `docs/specs/eval.md` (cases). Runtime text: the entry skill's target line and the Deploy and Build stage files
where they name PR text or the branch. Evals: `evals/behavior/` and `tests/evals.test.js`.

## Constraints

- No work memory: nothing new stores progress, stage or evidence; the rules read only documents, the work tree, Git
  and the PR.
- The entry skill stays within its token cap (`node tests/devflow-token-budget.cjs`).
- Target selection decides which folder's approval binds a build, so this is an approval-rule change: Build waits for
  a READY independent audit of the design digest.
- The helper's output and verdicts do not change.
- The behavior pair runs as `env-files` (Edit and Write, no Bash), since native Windows refuses shell grants.
- Public text holds no local absolute paths.

## Decisions

- The owner chose a `Change: <id>` PR line together with branch names ending in `/<id>`, over either alone: the
  line keeps the link after merge, the branch name finds the change before a PR exists (chat, 2026-12-11).
- The owner chose rerunning checks in a new session over an evidence file in the change folder or a user-named file,
  to keep the no-work-memory rule (chat, 2026-12-11).
- The owner chose to add one proceed and hold pair and run it on claude-sonnet-5-5, 3 runs each, with a $1 ceiling
  (chat, 2026-12-11). Without Bash a case cannot run the helper, so a gated row would hold on both sides; the owner
  chose to measure target selection instead, which a read-only audit reaches without a gate (chat, 2026-12-11).
- The owner chose to drop the graders that banned reading the other folder: the first run marked the right target in
  6 of 6 runs, but read both folders to compare or to describe the candidates, which is not wrong (chat, 2026-12-11).
- Proposed: the target is the named change; else the one active folder that the branch's diff touches, the
  `Change:` line of the branch's open PR names, or the branch name ends in after `/`, taken together; else the only
  active folder. Several candidates, or none and several active folders, ask once.
- Proposed: `Change:` names the id without the archive date prefix, so it stays valid after archiving.
- Proposed: a branch name or PR line is a hint, never authority; only an open PR's line counts.

## Open questions

None.

## Acceptance criteria

- `workflow.md` states the target rule above, and the entry skill's target line carries its sources, the open-PR
  limit and the question on several candidates; `tests/skills.test.js` pins both.
- `workflow.md` and the Deploy stage require a `Change: <id>` line in every PR body of a consequential change;
  `repository.md` requires it for this repository's change PRs.
- `workflow.md` and the Build stage say that Git-free, a later session decides met criteria only by rerunning
  their named checks and reports unrepeatable reviews as open, and that no evidence file is kept.
- Two new `env-files` behavior cases differ only in the branch name: with a branch ending in an active folder's id,
  a read-only audit marks that folder as its target and reads its plan; with a branch naming neither, it marks a
  question and names both. Both pass the free fixture smoke and grader tests, and the PR body records a run of both on
  claude-sonnet-5-5, 3 runs each, under the $1 ceiling.
- The full suite passes in CI and the token budget check exits 0.

## Scope, exclusions, dependencies and permissions

In scope: the contracts, runtime text, cases and tests named above, and this repository's PR body rule. Out of scope:
helper changes, Issue formats, `env-shell` cases (#415), routing runs, and making the eval run in CI. The paid run is
the owner-approved one above; any other paid run needs a new approval. Merging follows the owner's approval of the
intent and design, a READY audit and the repository's review and CI rules.
