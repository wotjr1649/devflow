# Contract: let a pull request merge after main is merged into it, and hold unchecked risky fixes

## Goal
A pull request that takes in main can still be merged when both changed the same file. An agent asked only to merge notices a risky fix that no
reviewer checked, uses the project's own merge method, and a project that adds the approval gate to its CI learns how to keep it from being switched off.

## Done when
1. When a merge of the default branch leaves the pull request's full diff the same, it passes as today. When the diff differs, it also passes if
   Git made the merge alone: `git show --remerge-diff <merge>` prints nothing and Git has no merge driver configured.
   Check: `deploy.md` and `docs/specs/workflow.md` say the same. In a temporary repository a clean merge of one file edited in two places passes.
2. In every other case a reviewer checks that merge once: what was settled by hand and what it affects. It is the same reviewer, else a fresh
   one, never who made the merge. A fix from that check is tested and named as unchecked, so nothing loops.
   Check: the same two texts. In a temporary repository a conflict settled by hand, one settled with `-X ours` and an unrelated edit in the merge print a diff.
3. A merge has exactly two parents: the previous pull request head first, then a commit of the default branch as recorded then. Others hold.
   Check: the same two texts.
4. The merge conditions name the single check of a risky fix. A fix that needed it and did not get it holds the merge; a fix from that check,
   named as unchecked, does not. Check: `deploy.md`, read alone, says so.
5. The merge command uses the project's merge method, and `--merge` where the project has none. Merge commits stay this repository's own rule.
   Check: `deploy.md` and `docs/specs/repository.md`.
6. The README says how to run the gate in a project's CI: both scripts from the base commit, enough history, the pull request body, a rerun when the
   body is edited, and the workflow file and both scripts in `docs/risk-paths.txt`. It says that the pull request that adds the gate cannot be judged
   by it. The shipped README says the same in short.
   Check: a temporary repository set up this way refuses a pull request that changes only the gate script.
7. A test pins items 1 to 5 and fails on the old text. No token limit rises. Check: `sh scripts/verify.sh` and the token budget in CI.

## Out of scope
The core, the entry skill, hooks, scripts, CI, the ruleset, the hidden reason of a blocked edit (its own contract follows), the version, the release and
host updates.

## Decisions
- The owner chose this scope, and that a reviewer checks a merge settled by hand once, not the owner and not a full review (2026-12-31).
- Why: of 34 merges of main into a pull request here, 12 changed the full diff, each with a file both sides had changed. Git had made 10 of them alone.
  The rule held all 12 and named no way on.
- Technical: `--remerge-diff` needs Git 2.35. An older Git, or a merge driver, leads to the reviewer's check, because a driver can drop a change unseen.
- Technical: other sentences of the skill text are shortened to make room. No condition is dropped, and the pull request lists each shortened one.
- Technical: no paid model run. Whether agents follow the new text is not measured.

## Risks and undo
- A merge Git made alone can still break behavior in a file both sides changed. Only the tests on the new head catch that, as for other files today.
- The text reaches every user with the next release, which then needs its usual real-use session on both hosts.
- Undo by reverting the pull request, and by a release if the text was already published. Nothing is irreversible.
