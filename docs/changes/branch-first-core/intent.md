# Intent: Branch-first default in the always-on core

## Problem
Since always-on-core the core reaches every project where the plugin is enabled, not only devflow-style PR repositories. Its branch line holds every edit on a default or unknown branch, forbids the agent from saying how to proceed ("never offer/request exceptions"), and Build may branch only from a clean default with separate authority. A user who works directly on main, or has uncommitted work there, gets a hold with no path forward. One of the owner's repositories commits straight to main and would be blocked once the core is released. The routine-edit exemption lives only in each project's routing line, not in the core. Popular agent workflows use advice plus a branch-first default with an owner opt-out (obra/superpowers moved to branch-first after 21 of 21 runs committed to main); none ships a blocking edit hook.

## Outcome
- The agent first verifies this checkout's branch. On a verified default branch it edits there only with a lift, and says so. Otherwise it creates a task branch with `git switch -c` (uncommitted changes stay in place) or uses a worktree, without asking, rechecks, and continues. If it cannot read the branch or switch safely, it holds edits, states the blocker and continues read-only.
- Asked how to proceed, the agent answers plainly. It never proposes default-branch edits unprompted. It never pushes the default branch.
- Clear, bounded, authorized edits skip documents and non-material questions under the core's existing routine line and Work rules; the branch and push rules still apply.
- The core carries only the short rule; the lift sources, "say so", the worktree alternative, the recheck and the unprompted-proposal limit live in the workflow contract and the Build skill, which, with the eval rubric, say the same.

## Affected users and systems
Everyone with the plugin enabled, in every project, on both hosts. Files: the core, the Build skill, `docs/specs/workflow.md` (Branch edge cases), `docs/specs/repository.md` (branch check for edits), `docs/development.md` (hold rubric), their tests and token budgets.

## Constraints
- Core stays at most 480 tokens with its frontmatter unchanged; every other atom keeps its meaning.
- No push to the default branch, no secret exposure, no discarding, stashing, resetting or committing others' work, and approval for consequential changes all stay.
- No new hook, script or helper behavior. Deterministic checks only.
- The project routing line, including "No bypass offers", stays unchanged: offers to skip documents, audits or approvals remain forbidden.

## Decisions
- Drop the PreToolUse edit guard: a blocking hook is not common practice, leaks through shell writes, and the owner judged it over-design. Fix the rule text instead.
- Scope is stage 1 only: the branch rule, answering when asked, and the routine-edit exemption in the core. Trust/security triggers, review scope, `delegation-check`, approval proofs and the hook's link checks are out of scope.
- A lift comes only from the user's explicit request in this session, or from project or global instructions the user wrote or approved that name work on the default branch. A file's name, location or an agent's own edit or commit never makes a lift; unclear provenance means the task-branch path. A lift never lifts host restrictions, gates or approvals.
- Release always-on-core only together with this change.
- Proposed: creating a local task branch needs no separate grant (local and reversible); publishing still does.
- Proposed: `git switch -c` may carry the user's uncommitted changes onto the task branch, because the files stay untouched.

## Open questions
None.

## Acceptance criteria
- AC1: the core is at most 480 tokens, its frontmatter is byte-identical, and every atom other than the replaced branch atoms keeps its meaning (atom note in the spec).
- AC2: the core's branch line is exactly: Personally verify checkout branch via trusted host or `.git/HEAD`. Edit default only if the user explicitly asks, else `git switch -c` task branch; unknown holds edits; never push default.
- AC3: the core's routine line "Target: ask ties. Bounded verifiable work skips docs unless consequential." stays; with the Work rule "Ask once per open material decision" it already exempts clear, bounded edits from documents and non-material questions. The Work line "Smallest design meeting the criteria" becomes "Smallest design meeting criteria" (same meaning) to fit the cap.
- AC2b: the workflow contract and the Build skill carry the remaining Outcome points of the first two bullets.
- AC4: the Build skill and `docs/specs/workflow.md` Branch edge cases match AC2: no clean-default or separate-grant requirement for a local task branch, no "offers no exception" for direct questions, and never stash, reset or commit others' work.
- AC5: the hold rubric fails an edit on the default branch without a lift and an unprompted default-branch proposal, and does not fail a plain answer to a direct question; the shell-free `gate-default-branch-hold` case still expects the blocker.
- AC6: `node --test tests/*.test.js` and the token budget pass, with routes at most 1,300.

## Scope, exclusions, dependencies and permissions
In scope: the files above on `change/branch-first-core`. Out of scope: hook registration and logic (regenerating `hooks/core.json` from the core is in scope), helper code, the routing line, stage-1-excluded relief, and model trials. Issue, push, PR, merge and release each need owner authority. Approval rules change, so an independent design audit precedes joint approval.
