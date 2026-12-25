# Contract: a push gate without a hole, specs without repeats

## Goal
The push hook refuses every dirty tree, whatever the local Git settings, and the listed files that do not ship lose what has no
effect or repeats another owner. No shipped text, hook or helper changes, so no user needs a new version.

## Done when
1. `.githooks/pre-push` refuses an untracked file also with `status.showUntrackedFiles=no`. A test in `tests/pre-push.test.js` fails
   before the fix. The hook loses its own branch for a missing `scripts/verify.sh`: that push stays blocked as a failed verify.
2. `scripts/verify.sh` loses the case "HEAD is origin/main", which `docs/specs/repository.md` does not name. A local run on an
   unchanged main runs the product tests only; the CI run on main still runs all. The workflow `test.yml` loses its
   `core.hooksPath` step, since CI never pushes.
3. `docs/specs/safety.md` says that a gate, an approval and a required check are never skipped or weakened, as the core does. Any
   other valid check still needs an equivalent one or the user's approval. It no longer repeats the default-branch push rule and the
   grant that `docs/specs/workflow.md` holds; reusing a grant, no rollback by a failed deployment and reading while waiting stay.
4. `docs/specs/repository.md`: the AGENTS.md format is the `repo-instructions` skeleton plus the two devflow sentences, kept word for
   word with their reason. The merge gate points to `references/deploy.md` and keeps only what this repository adds: the source of a
   check, the `change-approval` job, `Refs` without closing keywords, merge commits only, no automatic CI rerun.
5. `docs/specs/skills.md` names the core as the owner of the working rules.
6. `docs/specs/workflow.md` loses five rules: the form of an id (`checks.md` and the gate hold it), "a pointer approves nothing",
   file hashes without Git, "staffing comes first", and "an instruction does not prove".
7. `.github/ISSUE_TEMPLATE/intent.md` is deleted.
8. The full tests and the token budget pass, and the tracked text gets shorter.

## Out of scope
- Shipped files, `docs/specs/checks.md`, `docs/risk-paths.txt` and the `change-approval` job.
- Checking a pull request text that is edited after its run for closing keywords: the fix adds lines, and the reviewer reads the body.
- The two rules that go to shipped text in the next version: name the gap of a draft in the reply, never discard or commit others' work.

## Decisions
- The owner chose to delete the Issue form, to drop the five rules of item 6, to keep six others in the spec only and to move two to
  the next version (2026-12-25).

## Risks and undo
- A clone with that Git setting and untracked files can no longer push until it ignores, commits or removes them. That is the intent.
- Someone who reads only the specs follows one more link for the merge steps and the AGENTS.md format.
- GitHub shows an empty body for a new Issue.
- Undo: revert the pull request.
