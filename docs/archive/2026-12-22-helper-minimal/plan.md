# Plan: One approval record and a minimal helper

## Goal
Ship the [spec](spec.md).

## Files and order
1. **Helper.** `skills/devflow/scripts/devflow-check.cjs` rewritten; exports `main` only. `scripts/devflow-stage` takes over the two path
   functions it imports, reduced to what it uses. Tests: a new `tests/devflow-check.test.js`; delete
   `devflow-local`, `devflow-remote`, `devflow-paths`, `approval-history`, `approval-pr`, `folder-approval` and `cycle-lite` tests with their support files, after moving any assertion
   that covers something kept. `process-stdio`, `devflow-stage` and `shell-harness` tests follow the helper, and `evals/shell/guard.cjs` accepts the new command
   forms only.
2. **CI.** `.github/workflows/change-approval.yml`; the job leaves `test.yml`. `tests/change-approval.cjs` and its test.
3. **Skills.** The files in the spec's table, then `node scripts/build-core-hook.cjs`. `tests/skills.test.js` and
   `tests/devflow-token-budget.cjs` follow the changed contracts.
4. **Evals.** `approval-given` keeps its prompt and gets a `plan.md` in its fixture; its graders expect no `approval.json`, an `approval` run and the
   current digest in the reply. A new case `approval-given-folder` approves the whole folder and expects a version 2 record. `tests/evals.test.js` follows. The expected
   `smoke.approval` lines of the fixtures change. The two `auth-token-check` fixtures keep their version 1 records, which also covers reading them.
5. **Documents.** The specs and other documents named in the spec; delete `docs/specs/delegation-check.md` and `skills/devflow/references/approval.md`,
   with their entries in `scripts/build-plugin-package.cjs` and `tests/plugin-package.test.js`.
6. Archive this folder in the same pull request, with `git mv`.

## Git
Base `origin/main` after the wording pull request of #565 merges; branch `change/helper-minimal` in its own worktree. One commit per step.

## Inputs and conditions
Node 24 or later; Windows locally, Windows and Linux in CI. Token headroom now: `checks.md` 296, `workflow.md` 243, `packaging.md` 840, core 92, core delivery
81, entry 244, largest route 400, AGENTS.md 7 (not edited). `checks.md` and `workflow.md` shrink.

Checked while drafting: all 65 archived records match their documents under the unchanged digest, and the `rev-list` rule gave the same verdict as
`merge-impact` for a separate, an included, an overlapping, a merged and an already present head.

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures.
- `node tests/devflow-token-budget.cjs`, `git diff --check`: exit 0.
- `node skills/devflow/scripts/devflow-check.cjs approval docs/archive/<date>-helper-minimal`: `build: ready`, read from this change's version 1 record.
- Mutation check for the review: return `approved` without comparing digests, drop the link check on reading, and write the record in place
  instead of by rename; each must fail a test.

## CI
The three required test jobs and `change-approval` on the pull request. The moved job keeps its name, so the ruleset can name it later.

## Risks
- **A record of version 2 read by an older installed helper** is `invalid`, and that session holds. Update both hosts together.
- **An uncommitted record reads as ready.** CI reads the merge commit and fails there, which blocks only once the check is required.
  Deploy's own check therefore also requires a clean folder.
- **A delegate that plants Git configuration** is no longer detected by devflow (owner decision 2).
- **A folder reached through a link** is refused; the message says so. Running from the project root with a relative path avoids it for
  a linked parent, such as the macOS temporary folder.
- **A file swapped between its check and its read** by another local process is no longer detected. Such a process already runs as the user.
- **Skill wording changes behavior that only paid runs measure.** The core text changes, so the 0.24.0 release run covers it.
- Undo: revert the merge commit. Version 2 records written meanwhile need a new approval under the old helper.

## Dependencies
The wording pull request of #565; an independent audit; the owner's approval. After the merge: the owner's confirmation before `change-approval` joins the ruleset.

## Evidence links
None in the repository; results go to the pull request body.

## Decided
See the intent.

## Rejected alternatives
- Keep two gates without proof: two records for one decision, never used apart.
- Delete the record: nothing would show that a document changed after approval; #541 records such a build.
- Keep a check of Git configuration and hooks around delegates: needs a Git runner in the helper and prompts on Codex; the owner chose deletion.
- Refuse an uncommitted record in the helper: needs a Git runner; CI already checks what is committed.
- Add `edited` to the test workflow: every body edit would rerun the whole test matrix.

Results go to the PR body or the report, never here.
