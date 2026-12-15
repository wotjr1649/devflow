# Plan: Add document stage evidence to the existing helper

## Goal
Deliver the [spec](spec.md) without changing approval consumers or turning a status request into work.

## Files and order
1. AC1 and AC2. Extend `tests/folder-approval.test.js` with draft and transition cases using the existing
   support functions. Pair the CLI streams and exits with exact gate lines. Exercise legacy file mode in
   `tests/devflow-check.test.js`. Include an absent file, deletion after approval, a corrupt record,
   a path with spaces and `..` after a link. In `tests/devflow-paths.test.js` assert refusal before
   access for raw network spellings including double forward slashes and for drive-relative inputs
   on Windows. Confirm the supplied working directory. Check that neither query mutates project
   files, Git metadata or approvals.
2. AC2 and AC3. In `tests/approval-history.test.js` and `tests/approval-pr.test.js` use the existing
   history fixtures and simulated runners. Check the source calls, including Git failure, Git-free
   proof, a verified merged PR and unavailable evidence. Assert zero `gh` calls during status even
   if a record or origin changes. Do not chain a second query. Preserve legacy approval proof.
   In `tests/process-stdio.test.js` simulate Windows pre-launch EPERM with TEMP inside a Git-free
   project and a matching record, and in a Git checkout. Require no temporary capture or retry for
   status, no claimed proof on failure, and unchanged controls for other commands. Test failure
   on a later Git read too. Run the new checks before implementation.
3. AC1–AC3. In `skills/devflow/scripts/devflow-check.cjs` validate the original stage input first. Reuse
   strict path checks and the folder verdicts. Defer PR proof before lookup. Disable temporary
   capture for this query's Git reads only. Render the stage from typed evidence. Keep the
   writer, digest, legacy argument handling, retries and approval proof intact. Repeat the checks.
4. AC3 and AC4. Test the entry routing and first-match order in `tests/skills.test.js` before replacing
   the ambiguous instruction in `skills/devflow/SKILL.md`. Preserve the other routes, unavailable-tool
   boundary, helper path and approval requirements. Keep later decisions with the session. Check the
   affected table, recovery guidance, direct stage invocations and negative routing examples.
   Include the verified open PR after an exact archive move, stale review without a PR, confirmed
   and unconfirmed Git-free copies, a failed criterion versus no check, and unknown PR state.
5. AC1–AC4. Align `docs/specs/checks.md`, `docs/specs/workflow.md` and `docs/development.md`.
   Replace duplication within existing caps. Check the README, design notes, package, fixtures, graders
   and calling scripts for contradictory guidance. Keep the command distinction in the smoke checklist
   and the original approval check on the same fixture. Run the full free checks and independent review.

## Git
Base `87ba496b64fbbd05e4416b7bf5be54c3c64715d0`, separate worktree on
`change/approval-stage-evidence`. Preserve the tested source and earlier approval records.
Commit this folder's approval record alone after explicit approval.

## Inputs and conditions
Use Node 22 or later, Git 2.45 or later and the existing tokenizer. Use disposable folders and mock PR
responses for automated checks. Compare like-for-like inputs. No live service is needed for the new tests.
Review cases in both directions, including missing evidence. No base REVIEW.md.

## Commands and expected assertions
- `node --test tests/folder-approval.test.js tests/devflow-check.test.js tests/approval-history.test.js tests/approval-pr.test.js tests/devflow-paths.test.js tests/process-stdio.test.js tests/skills.test.js`.
  Reproduce the absent command and missing routing rule first. Then require the specified output, exits,
  unchanged old behavior and no unexpected tool or file effects. Check stdout and stderr separately.
  Fixture smoke alone combines and trims them.
- `node tests/eval-fixture.cjs smoke`, `node tests/devflow-token-budget.cjs`, `node --test tests/*.test.js`
  and `git diff --check`. Require exact fixture lines, all caps, no failures, cancellations or whitespace
  errors. Identify skipped coverage. Inspect the packaged helper and entry from
  `node scripts/build-plugin-package.cjs <reviewed-sha>`.
- Verify AC3 with the workflow table against the scenario inputs in the spec. For AC4 contrast a supported
  current stage with a future or negated one, and complete tool evidence with partial or mismatched evidence.
  A static check cannot establish actual model behavior. Require a fresh authorized smoke in both hosts
  before release. Retain unsuccessful earlier attempts and stop on uncertain evidence.

## CI
If authorized later, use the current test workflow and required checks for the reviewed SHA,
including independent review and fresh protection and integration checks. No automatic retry.

## Risks
A caller could confuse successful status with permission. Keep authorization on the existing gate and
test a successful status with Build held. Never use stale or untrusted evidence after a source or
revision change. Revert the helper, entry, contract and test updates together if necessary.
No external effects are part of local implementation. Any later model usage is irreversible.

## Dependencies
Independent design audit of the exact digest and user approval precede implementation. Fresh trial
scope, quota, trusted installation, evidence capture and publication authority are separate.

## Evidence links
Use the named tests and a sanitized owner report. Keep private trial evidence outside the repository.

## Decided
The owner requested direct stage evidence, compatibility and a Sol audit. Live trials are paused.

## Rejected alternatives
An extra line in ordinary approval breaks exact consumers. An option can collide with legacy file names.
A phrase alone cannot establish the current gate. Discovering live work in the helper duplicates target
selection and adds dependencies to a document read. Automatic PR proof could perform an
unauthorized remote read. Storing the result makes it stale.

Results go to the PR body or the report, never here.
