# Contract: say what Codex does with changed hooks, and let the band protect the same branches as the guard

## Goal
After an update a Codex user knows to trust the hooks again and why patches may be blocked. In a devflow project the session band asks for a task
branch once something is edited on a branch the edit guard protects, as long as the remote holds a branch of that name and the repository is not a
reftable one, whose state the band never knows.

## Done when
1. Both READMEs say, where they describe an update: when Codex asks at its start, review and trust the hooks. After `Continue without trusting (hooks won't
   run)`, or closing that question, Codex may block every patch until they are trusted, with a message that names neither devflow nor a branch.
   Check: the text.
2. The edit guard section of `docs/specs/workflow.md` no longer says that untrusted hooks simply do not run. It tells hooks never trusted, which do
   not run, from hooks trusted before the plugin's files changed, which in Codex may block every patch. Check: the text agrees with the host facts.
3. In a repository whose `origin/HEAD` names `develop`, the band on `main` shows `needs branch` once something is edited, as on `develop`.
   `main`, `master` and the branch `origin/HEAD` names count, compared without case like the guard. Check: tests that fail first.
4. On such a `main` without edits the band shows no stage, also when it holds commits that `develop` lacks: a protected branch is compared with
   the remote branch of exactly its own name. Check: a test with real repositories.
5. Task branches, and the branch `origin/HEAD` names, show what they show today; so does `main` without `origin/HEAD`. `docs/specs/band.md` names the
   protected branches and the case in Risks. Check: the existing band tests, unchanged, and a test of that case.
6. The guard, `hooks.json`, the core, the skills and every token limit stay. Check: the diff, `sh scripts/verify.sh` and the token budget in CI.

## Out of scope
What Codex does with changed hooks, the guard's messages, a rule against weakening tests, the version, the release and host updates.

## Decisions
- The owner chose these two of the remaining findings and a release right after them (2026-12-31).
- Technical: "may block" stays, because the behavior was read in the Codex source at `rust-v0.180.0` and not reproduced.
- Technical: `master` without `origin/HEAD` was compared with `origin/main`: unknown where the remote has none, otherwise measured against the
  wrong branch, so that `needs branch` could show without edits. It is now compared with `origin/master`.
- Technical: no paid model run. The release's real-use session shows the band and the blocked edit together.

## Risks and undo
- A protected branch without a remote branch of its name shows `Stage unknown`, edited or not. For some, such as an old local `master` after a rename,
  that replaces another stage or need.
- A wrong comparison could show `needs branch` on a clean branch or hide it. The band only informs: no gate or block depends on it.
- Undo by reverting the pull request, and by a release if it was already published. Nothing is irreversible.
