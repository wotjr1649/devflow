# Contract: the check of a merge stays with that merge, and no submodule hides in it

## Goal
Who asks for a merge learns that a reviewer checks only the later merge or risky fix once, not the whole pull request again. A submodule pointer changed
by hand is seen even where the repository tells Git to ignore that submodule.

## Done when
1. `references/deploy.md` tells the agent to ask only for that check, not for a full review. Check: the text and its test.
2. Both ways a merge passes without a reviewer count submodules: the comparison of the full diffs and `git show --remerge-diff`. `deploy.md` and
   `docs/specs/workflow.md` each name `--ignore-submodules=none` for both ways, as required and not as an example. Check: a test of both texts, and
   one in a real repository with `ignore = all`, where main moved the pointer and the merge changed it by hand: both ways show it. It fails
   before the change.
3. `references/contract.md` says again to add the empty file `open` for several pull requests. Check: the text.
4. Text cut to fit loses no duty: an agent still meets it in the core, the entry or the same reference, or it only allowed something. A cut from the
   spec keeps its duty in the spec. The pull request lists each cut with its keeper. Check: the list against the diff, by the independent reviewer.
5. A merge Git made alone still passes. The core, the entry, the hooks, the band, the version 0.37.0 and every token limit stay.
   Check: the existing tests, the diff, `sh scripts/verify.sh` and the token budget in CI.

## Out of scope
`diff.relative` when the command runs in a subfolder, other merge rules, the words "when possible" for reproducing an incident (no room, and the
spec keeps them), the band, tags and publication.

## Decisions
- The owner chose to fix these before the release, after an independent review held it (2026-12-31).
- The first real-use run of 0.37.0 failed its criterion on the scope of the check, on both hosts. The release notes keep that result.
- Technical: the version stays, because 0.37.0 is not published. The free release checks run again. New paid runs, one per host, need a new approval.

## Risks and undo
- A model may still ask for more review than needed. Only the new real-use runs can show it, and one run per host proves no habit.
- A repository that ignores a submodule on purpose now needs the reviewer's check when a merge changes its pointer by hand.
- Undo by reverting the pull request, and by a release if it was already published. Nothing is irreversible.
