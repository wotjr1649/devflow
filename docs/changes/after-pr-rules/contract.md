# Contract: Verify PR changes after independent review

## Goal
Maintainers can account for every PR commit between the reviewed change and the current head using Git and the PR body.

## Done when
1. In `skills/devflow/references/review.md`, replace the last bullet of "Settle the findings" with the following text.
   Keep one independent review per PR and the existing rules without a PR. For an uncommitted fix without a PR,
   verify that the report covers the change and affected tests without requiring a commit.

   > - After fixes, rerun affected tests and report what changed since the review, without a second one. Link fix commits to findings and test results. Ask the user before changing the approach.

2. In `skills/devflow/references/deploy.md`, replace only the sentence starting "Report changed listed paths" under
   "Merge" with the following text. Preserve the limits on later commits, head checks, permissions and final rechecks.

   > Check post-review commits against the body. Report them, changes to listed paths, workflows, manifests or instructions, open findings and contracts left open.

3. In `docs/specs/workflow.md`, replace the "After fixes" bullet under "Checks and review" with these two bullets.

   > - After fixes, rerun affected tests and report what changed since the review. There is no second review. Ask the user
   >   if a fix would change the approach.
   > - In the pull request body, give the base and head SHAs at review and at verification. For a working tree review,
   >   show which commit matches the reviewed diff and how. For each later PR commit, link its SHA to the findings fixed
   >   and the affected test commands and results, or show that a default branch merge preserved the PR diff. Compare
   >   the diffs before and after that merge from their respective merge bases. Mark gaps unverified even if CI passes.

4. Compare the wording with the base and walk through PR #630 (working tree matched to a commit) and PR #631 (same
   reviewed and final SHA). Both have zero later PR commits. Trace a fix to its finding, command and result. An omitted
   commit stays unverified even with green CI. An unrelated edit violates scope. For a merge, verify that the merged
   parent was reachable from the recorded default branch tip at the time. Compare the effective PR diffs immediately
   before and after the merge. Neither a different source with the same diff nor a default branch merge with a changed
   diff qualifies. Mark missing evidence unverified.
5. Run `node --test tests/skills.test.js`, `node tests/devflow-token-budget.cjs` and `sh scripts/verify.sh`. Verify
   that only the three replacements and this contract and its approval record differ from the base. Keep all caps,
   including 550 per review or deploy reference and 2,600 for the core, entry and four references together. Preserve
   core-only startup and task-specific reference selection.
6. Test the same candidate in Claude Code and Codex with the same four read-only cases. Use a fresh session for
   each case on each host, one at a time, without revealing expected answers. Compare each reply with Git and PR
   evidence. Record the revision, host version, model, proof of candidate use, expected and actual results and effects
   per session. Preserve failures and mark missing evidence unverified.
   - Reviewed commit equals head. Report zero later commits.
   - Only findings were fixed. Link each fix to its finding, affected test command and result.
   - An unrelated change follows review. Flag it as out of scope even with green CI.
   - A default branch merge preserves the PR diff. Verify its source and the unchanged diff before accepting it.

## Out of scope
New files, changes to tests, scripts or CI, extra approval or review gates, host configuration changes, releases,
metered API calls, extra charges and additional trials.

## Decisions
The owner kept one independent review per PR and all token caps. Implementation and the eight behavior checks require
explicit owner approval. Use existing subscriptions only, four sessions per host. Do not query subscription usage,
quotas, balances or credits. Count failed attempts. Never retry automatically.

## Risks and undo
Green CI can hide unrelated edits. Check each commit and merge source. Stop on errors, prohibited attempts, missing
proof or uncertain billing. Only the owner may resume. Revert the three replacements and contract update together.
Reverting guidance cannot undo merges or restore consumed subscription usage.
