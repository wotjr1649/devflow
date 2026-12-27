# Contract: Ask once for related routine work

## Goal
Let users authorize a complete, bounded development task without repeated prompts for steps they already allowed.
Keep user decisions, contract approval and permission to act distinct.

## Done when
1. With settled criteria and valid permission, continue without reconfirmation. Walk through a failing reproduction,
   fix, format, local build and affected retest within the grant. Expect zero additional permission requests.
2. For a test-only task, report the result and stop. For a requested fix with only the initial test authorized,
   propose the missing edits and checks together where allowed. Ask once for the routine work still needed within
   the same goal, scope and limits on effects. A proposal, silence or partial grant never authorizes the rest.
3. Check that a one-run grant cannot cover a retry, a new target outside the grant or an exhausted limit.
   Keep separately required permissions for live host or native runs, spending, real data and publishing intact.
   Verify process exit and partial effects after a timeout before retrying. Never retry a model automatically.
4. Compare a settled ordinary task with an unresolved owner decision, a permission request and a contract edit.
   Ask open owner decisions before editing. Keep permissions and approvals out of decision interviews. Require fresh
   approval of the exact digest for every contract edit. In-scope code edits alone do not invalidate that approval.
   Neither approval nor `build: ready` supplies missing execution rights.
5. Trace the same failure through the main agent and an implementer. Exclude reproduction and diagnosis from the
   failed fix count. After two failed fixes of one problem, stop and ask the user. Delegates return questions to their caller.
   Preserve affected and full test timing, passing-test rerun limits, required checks and independent review.
6. Record expected actions and stops for these cases in the existing review report against the final wording.
   Check unchanged safety and branch rules, generated core and test assertions. Report document and script size changes.
   Run `node tests/devflow-token-budget.cjs` and `sh scripts/verify.sh`. Report token counts before and after under all
   existing caps. Mark actual prompt frequency and model behavior unverified without separate evidence.

## Out of scope
Default-branch guard changes, token splitting, new guides, scripts, hooks, dependencies, permission storage, host
configuration, live trials, paid runs, publishing and release work.

## Decisions
- The owner chose all related routine development steps so a single request can cover a normal fix cycle, builds and formatting.
  Existing restrictions on scope, reuse and separate approvals still apply.
- Keep one independent change. Adjust only `skills/devflow/core.md`, its generated `hooks/core.json`,
  `skills/devflow/references/contract.md`, `skills/write-prompts/assets/implement-brief.md`, `docs/specs/workflow.md`
  and `tests/skills.test.js` beyond this contract and its approval record. Reuse the existing checks and token limits.

## Risks and undo
Overbroad grouping could hide a required stop. Ambiguous wording could still cause redundant prompts. Check both
outcomes in the cases above. Revert the scoped text, generated output and assertions together. Reverting cannot
recover spent funds or undo external effects.
