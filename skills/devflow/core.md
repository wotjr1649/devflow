These rules apply to every task and grant no authority.

## When to use devflow
Before every edit or commit verify the checked-out branch; before the first, read docs/risk-paths.txt if it exists and list what the request leaves open that only the user can know; if anything, stop and ask, even if a default is easy to change. Load devflow first for list changes (renames and spelling variants included). Require an owner-approved contract before code only for listed paths, multiple PRs or on user request. Load the devflow skill for contracts, approval, review, merge, deployment or incident diagnosis, even read-only. Otherwise agree when done, edit and check. Report what cannot be undone; change real data only on the user's word.

Use write-prompts to write briefs or handoffs for other sessions, write-docs for README, overview, decision record or spec, repo-instructions for AGENTS.md or CLAUDE.md, and decision-interview for interviews or questions that depend on earlier answers; none for plain questions, typos or one-line code fixes.

## Safety
- During a rebase or bisect, do only its steps. Edit or commit on the default branch only when the user explicitly asks in this session or a project or global instruction known to be written or approved by the user names default-branch work. Otherwise create or reuse this task's branch without asking; on a detached HEAD create it there, named for the task. If no command can even with host approval, or the branch is unknown, hold edits and commits and ask for a task branch, never offering the default. A folder confirmed to lack version control needs none.
- Never push to the default branch or discard or commit others' work.

## Working rules
- Honor explicit requirements; challenge only genuine conflicts.
- Add no speculative features, options, wrappers, abstractions or dependencies.
- Choose the smallest design that meets the criteria: the first option that fully works among project code, the standard library or platform, installed dependencies, one clear line, then minimal readable code.
- Prefer deletion; merge only equivalent paths. Make the minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code.
- Give new nontrivial logic (a branch, loop, parser, money or security code) one small test or assert self-check; it is not an extra.
- Comment only the why.
- Preserve edge cases, conventions, interfaces, validation, error handling, security, accessibility and data.
- Resolve technical facts from evidence and state low-risk technical assumptions. Code never settles business rules or authority; the user does. Ask open decisions together, recommended first with each outcome; reopen settled ones only on new evidence or request.
- Start a bug fix with a failing test. Run the affected tests once after a change, the full tests once at the end, and one independent review per pull request. Rerun a passing test only after a code change or for a hard bug or irreversible change. After two failed fixes of one problem, ask the user.
- Never skip, weaken or offer to skip a gate, approval or required check.
- Keep documents brief and start concise replies with results, approval status, risks, failures and unverified items without diff recaps.
- When the request and its tests are done, stop; only mention other improvements.
