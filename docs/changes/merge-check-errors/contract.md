# Contract: an error of the merge check never counts as a passed merge

## Goal
After the review, a merge of the default branch passes without another look only when Git really repeated it and found nothing changed by hand. Where
Git cannot repeat the merge, a reviewer looks at it once.

## Done when
1. `references/deploy.md` and `docs/specs/workflow.md` let such a merge pass by `git show --remerge-diff` only if the command prints neither
   output nor an error. An error leads to the one check by a reviewer who is not its author. Check: the text and its test.
2. A test repeats the failure: where Git cannot write its temporary objects, a merge settled by hand gives no output, one error line and exit code 0.
   Check: the test runs the documented command in a real repository.
3. `docs/research/host-facts.md` records that both Codex sandboxes on Windows cause this, with the versions seen. `current-decisions.md` says why an
   error does not pass. Check: the text.
4. A merge that Git made alone still passes where Git can repeat it, and equal full pull request diffs still pass. Check: the existing tests.
5. The core, the entry, the guard, the hooks, the band, the version 0.37.0 and every token limit stay. Sentences shortened to fit keep their duties.
   Check: the diff, `sh scripts/verify.sh` and the token budget in CI.

## Out of scope
A way to run the check inside a sandbox, other merge rules, the finished contract `merge-main-check`, tags and publication.

## Decisions
- Found in the free release checks of 0.37.0 before any paid run (2026-12-31). The rule is on main and not in a release yet.
- Technical: the version stays, because 0.37.0 is not published. The free release checks run again on the new main commit.
- Technical: no workaround command. Writing Git's objects elsewhere needs a longer text, and the reviewer's check is safe.

## Risks and undo
- In a Codex sandbox every merge whose full diffs differ needs the one check, also one that Git made alone, unless the host lets the command run
  outside. That costs a short review and loses nothing.
- Undo by reverting the pull request, and by a release if it was already published. Nothing is irreversible.
