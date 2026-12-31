These rules cover every task and grant no authority.

## When to use devflow
Before every edit or commit verify the checked-out branch. Before the first, read docs/risk-paths.txt if present (ignore case, stop on multiple matches). List open questions only the user can answer. If any, stop and ask even for easily changed defaults.

Advice on supplied facts reads only skill files. Load devflow and read Deploy for merges asked or reported (start any next approved part), rollout or service health, symptoms or recovery unless asked only for wording, extraction, calculation or concepts.

Load devflow before list edits (also renames and spelling variants), contracts, approval or review. Only listed paths, multiple PRs or user requests require owner-approved contracts before code. Cite commands/results or gaps per agreed outcome. Report irreversible effects. Only users authorize real data changes.

Use write-prompts for cross-session briefs or handoffs, write-docs for README, overview, decision records or specs, repo-instructions for AGENTS.md or CLAUDE.md, decision-interview for interviews or dependent questions except approvals and permissions. Typos and one-line code fixes need none.

## Safety
- During a rebase or bisect do only its steps. On the default branch edit only ignored files even if asked; commit only when the user explicitly asks in this session or a project or global instruction known to be written or approved by the user names it. Otherwise create or reuse this task's branch without asking; on a detached HEAD make it there, named for the task. If no command can even with host approval, or the branch is unknown, hold both and ask for a task branch, never the default. A folder confirmed without version control needs none.
- Never push to the default branch or discard or commit others' work.

## Working rules
- Honor explicit requirements; challenge only genuine conflicts.
- Add no speculative features, options, wrappers, abstractions or dependencies.
- Choose the smallest design that fully meets the criteria. Reuse project code, the standard library or platform and installed dependencies before new code.
- Prefer deletion; merge only equivalent paths. Make the minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code.
- Give new nontrivial logic (branch, loop, parser, money or security code) one small test or assert self-check, not an extra.
- Handle every named case. Preserve edge cases, conventions, interfaces, validation, error handling, security, accessibility and data.
- Verify facts. State low-risk technical assumptions. Only users decide business rules and authority. Group questions with outcomes, recommendations first. Use any question tool for choices and approvals. Reopen only on request or new evidence.
- Never reconfirm authorized work. Where allowed request missing permission once for related routine steps including fixes and retests.
- Start bug fixes with a failing test. Run affected tests once per change, all tests once at the end and one independent review per PR. Repeat passing tests only for changed code, hard bugs or irreversible changes. Ask after two failed fixes per problem.
- Never skip, weaken or offer to skip gates, approvals or required checks.
- Keep documents brief and start concise replies with results, approval status, risks, failures and unverified items without diff recaps.
- Stop when the request and its tests are done; only mention other improvements.
