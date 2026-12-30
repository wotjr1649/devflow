# Contract: development stages in the session band

## Goal
People who use devflow in Claude Code see in the band which development stage their change is in and what it needs next, not its Git
state. A narrow line loses nothing.

## Done when
1. In a devflow project the band shows one stage, without counts, or none:
   - `📝 Planning`: the change needs an approval it does not have: its contract is not approved or changed after approval, or listed
     paths changed without a contract.
   - `👍 Approved`: the contract is approved and nothing outside its folder has changed yet.
   - `🔨 In progress`: work has begun, with its approval where it needs one, and not everything is pushed.
   - `🔍 In review`: every change is committed and on the branch's own remote ref. A new edit brings back `In progress`.
   - `✅ Done`: the branch was merged into the default branch, known after a fetch, and nothing changed since.
   A branch without changes or a contract, the default branch without edits, a detached HEAD and other projects show none.
   Check: tests of each stage and transition, and one pass from `Planning` to `Done` in a temporary repository with a local remote.
2. No `🚨` and nothing in place of the stage. When something must happen before the change can go on, the stage stays and names it in
   yellow, one at a time in this order: `needs branch` (edits on the default branch), `needs contract` (listed paths without one),
   `needs one contract` (several), `needs approval` (none yet, or an invalid record, though work began), `needs new approval` (changed
   after approval). Example: `📝 Planning · needs approval`. A contract still being written shows `📝 Planning` alone.
   Check: a test for each.
3. When Git or the approval helper cannot tell, the band shows `❔ Stage unknown`, never a guess. Check: a test for each cause.
4. The band shows no session ID or name, and reads and copies none. Check: tests of the line and of the calls the band makes.
5. The band does not name the project folder. In the terminal the line stays one row when it fits. Otherwise it takes two: branch and
   stage, then the figures and the model. Only a second row still too wide drops the model. Check: tests at each width.
6. `🪙` is left out while it is zero. All other figures, their colours from 70% and 85%, the reset time, `🧊`, the `band` option and the desktop
   line's other parts stay as they are. Check: the existing tests.
7. The band still writes no file, uses no network, adds nothing to the model's context and passes responses on unchanged, also when its
   own code fails. Check: tests of the calls it makes.
8. Codex, its manifest, the policies, the core, the edit guard and the merge gate keep their bytes. The band spec, both READMEs, design
   decisions and development guide match. Check: the diff, `claude plugin validate`, drawing tests and `sh scripts/verify.sh`.
9. The owner looks at the band in one terminal and one desktop session before the merge. No paid model run is made for it.

## Out of scope
A testing stage, pull request, CI, deployment and monitoring state, the session name, the text size, a Codex band, the version change,
the release and host updates.

## Decisions
- The owner wants development stages, no warnings, no file or commit counts and no CI (2026-12-31). A warning hid the stage.
- The owner took `Test` out again: Git holds no trace of it and test commands differ too much between languages to recognise.
- The owner asked for a stage after the review and for something to make up for the warnings. `Done` follows the workflow, where a contract
  is finished once it is on the default branch. The needed step beside the stage tells what the warnings told without hiding it.
- The owner chose the names after a survey of other tools (2026-12-31). `In progress`, `In review` and `Done` are GitHub's own issue
  statuses, and a merge sets `Done` there too. `Plan` and `Implement` mostly name steps to run, not a state. `Approved` keeps work that
  has not begun from reading as in progress.
- `Committed`, `Pushed` and `Merged` name Git states and `Draft` reads like a draft pull request, so all four go. Requirements and
  design share `Planning` because one contract holds both. A push stands for `In review`, as the band cannot see a pull request.
- The owner took the session ID out again after a trial (2026-12-31): copying it worked, but Claude Code addresses another session by its
  name, not its ID. Typing `@` in the prompt already completes the names of the live sessions, and `/rename` fixes one.
- The owner took the folder's name out of the terminal line too (2026-12-31).
- Technical: a merged branch is on the default branch but not on that branch's own line of commits, which tells it from a new one.
- Technical: the terminal ignores text size, so width is won by a second row. No dependency is added.

## Risks and undo
- `In review` can show before a pull request exists, also after a push midway, and says nothing of its reviews or
  checks. `Done` proves neither a passed review nor a deployment. It needs a merge commit and a fetch: a squash merge
  never shows it, a fast-forward shows none.
- The needed step informs the user only. Nothing new blocks an edit or a merge, and projects without the required merge check still
  rely on the user to see `needs contract`.
- The second row takes one line of a narrow terminal. Every user sees new names after the update, so the release notes list them.
- Undo by turning the option off, or by reverting the pull request and releasing again. Nothing is irreversible.
