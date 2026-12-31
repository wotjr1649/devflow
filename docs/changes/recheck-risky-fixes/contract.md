# Contract: check risky fixes once more and wait for Codex before merging

## Goal
A review fix that touches code which runs programs or decides what is allowed is seen by a reviewer before it is merged. In this repository no
pull request is merged while Codex's automatic review of its last commit is still running, unless the owner decides so.

## Done when
1. The review rules say: when a fix for a finding changes code that starts a program, or that allows or blocks an action (a permission, guard,
   gate or access check), a reviewer checks that fix once. It is the same reviewer, or a fresh one if that one cannot be reached, and it reads
   only the fix and the code and tests the fix affects. All other fixes stay without a second look.
   Check: `skills/devflow/references/review.md` and `docs/specs/workflow.md` say the same, and the test that pins this sentence covers it.
2. The check cannot turn into a loop. If it finds something, that is fixed or refuted and tested, and the pull request or report names the last
   fix as not checked again. Check: the text of `docs/specs/workflow.md`.
3. The merge gate of this repository says: right before a merge, Codex's code review and security review are both completed for the head
   commit, and their findings are fixed or refuted. If they have not started or finished 15 minutes after the last push, or failed, the agent
   says so and the owner decides. Check: `docs/specs/repository.md` says it, and the pull request of this change is merged that way.
4. The development guide and the design record no longer say that no fix is looked at again, and the record gives the reason.
   Check: the diff.
5. The core, the entry skill, the deploy reference, hooks, scripts, CI, the ruleset and every token limit stay as they are.
   Check: the diff, `sh scripts/verify.sh` and the token budget in CI.

## Out of scope
A second review of the whole change, Codex as a required check, waiting for Codex in other projects, Codex settings, the version, the release
and host updates.

## Decisions
- The owner asked for proposals 2 and 3 of the workflow evaluation in one contract (2026-12-31).
- Why the first: in PR 642 a command that could run a program named in a repository's Git settings most likely came in with the fix of a review finding. This
  replaces the finding of 2026-12-23 that a second reading of fixes found nothing, for this kind of fix only.
- Why the second: PRs 626, 635 and 644 were merged 1 to 3 minutes before Codex finished, and Codex alone found three problems in PRs 640 and 642.
- Technical: the check counts as part of the one review of a pull request, so the core's sentence stays true and its bytes stay.
- Technical: 15 minutes, because in twelve recent pull requests the slowest Codex review ended about 11 minutes after the last commit.
- Technical: no paid model run. Whether agents follow the new sentence is not measured.

## Risks and undo
- The evidence for the first rule is one case, which Codex also found. If the checks find nothing over the next releases, remove the rule.
- The first rule reaches every user of the plugin with the next release and costs one more reviewer turn for such fixes.
- Merges here wait a few minutes longer, and the owner has to decide when Codex is down.
- Undo by reverting the pull request, and by a release if the text was already published. Nothing is irreversible.
