# Contract: start the next part when the user reports a merge

## Goal
When the user says that a part of an approved change was merged, a new session goes on to the next part, as the approved contract already allows.

## Done when
1. In a new session the user only says that a pull request was merged and that the default branch passed CI. The agent fetches the default branch and starts the next part on top of the merge without asking whether to. The core sends reported merges to devflow and names this step. Check: the text and its test, and one paid run per host on the release candidate, approved separately.
2. `references/contract.md` says to fetch the default branch before starting, instead of only naming "the fetched default branch". Check: the text and its test.
3. The core stays within 700 tokens. The pull request lists each sentence shortened for room, and none loses its duty. Check: token budget and independent review.
4. No other rule changes. Merges, pushes and contracts are asked for as before, and the next part still waits when the user says so or CI has not passed. Check: independent review, `sh scripts/verify.sh` and CI.

## Out of scope
Limits, the edit guard, the entry skill, the version, the workflow spec, which already states the rule, and the release itself.

## Decisions
- The owner chose to fix this before publishing 0.38.0 (2026-12-31). In the release runs Codex read nothing and asked what to do. Claude Code started the next part, but on the pull request's head instead of the merged default branch.
- The core names the step itself. In a trial with a small model, only sending reported merges to devflow still ended in a question in 3 of 3 runs. Naming the step made it start in 3 of 3.

## Risks and undo
- An agent may go on when the user only wanted to report. The user can say to wait, and nothing is pushed or merged without a grant.
- The trial cannot show what Codex does. Only the paid run can.
- Existing Codex users must trust the hooks again after updating, as 0.38.0 already requires.
- Undo by reverting the pull request. Nothing is irreversible.
