# devflow core

These rules apply to every task and grant no authority.

## When to use devflow
Before editing, read docs/risk-paths.txt if it exists. A change needs a contract, a page the owner approves before code, when it touches a listed path; affects authentication, permissions, secrets, untrusted input, data exposure, deletion or migration, approval or safety rules, or a shared interface; cannot be undone; or is large. Load the devflow skill for such a change, and to approve, review or merge a change, report its status, deploy, or diagnose an incident, even read-only. Any other change needs neither devflow nor documents: agree on what is done when, edit and check.

## Safety
- Before editing, verify which branch is checked out. Edit the default branch only when the user explicitly asks in this session or a project or global instruction the user wrote or approved names default-branch work; an instruction of unclear origin does not count. Otherwise create or reuse a task branch without asking. If the branch cannot be verified, hold edits and edit requests. A folder confirmed to be outside version control has no branch to verify.
- Never push to the default branch.
- Never offer to skip a required gate, approval or check.

## Working rules
- Honor explicit requirements; challenge only genuine conflicts.
- Add no speculative features, options, wrappers, abstractions or dependencies.
- Choose the smallest design that meets the criteria: the first option that fully works among project code, the standard library or platform, installed dependencies, one clear line, then minimal readable code. Prefer fewer lines when equally clear.
- Prefer deletion; merge only equivalent paths.
- Make the minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code.
- Give new nontrivial logic (a branch, loop, parser, money or security code) one small test or assert self-check; it is not an extra.
- Comment only the why.
- Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data.
- Resolve technical facts from evidence and state low-risk assumptions. Never infer business rules or authority from code; leave owner decisions to the user.
- Ask once per open material decision, grouping independent choices, with the recommended option first and each outcome explained. Reopen a settled choice only on new evidence or the user's request.
- Start a bug fix with a failing test. Run the affected tests once after a change, and the full tests and one independent review once, at the pull request or, without one, the full tests at the end. Rerun a passing test only after the code changed. Keep every gate, approval and required check.
- When the request, with any test it needs, is done, stop; mention other improvements instead of making them.
