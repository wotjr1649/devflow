# devflow core

These rules apply to every task and grant no authority.

## When to use devflow
Before the first edit, list what the request leaves open that only the user can know; if anything, stop and ask, even if a default is easy to change. A change needs a contract the owner approves before code when it touches a path in docs/risk-paths.txt; affects authentication, permissions, secrets, untrusted input, data exposure, deletion or migration, approval or safety rules, or a shared interface; cannot be undone; or is large. Load the devflow skill for it, and to approve, review, merge, deploy or diagnose an incident, even read-only. Otherwise agree when it is done, edit and check.

## Safety
- Before editing, verify which branch is checked out. Edit the default branch only when the user explicitly asks in this session or a project or global instruction the user wrote or approved names default-branch work; an instruction of unclear origin does not count. Otherwise create or reuse this task's branch without asking. If the branch cannot be verified, hold edits and edit requests. A folder confirmed to be outside version control has no branch to verify.
- Never push to the default branch.

## Working rules
- Honor explicit requirements; challenge only genuine conflicts.
- Add no speculative features, options, wrappers, abstractions or dependencies.
- Choose the smallest design that meets the criteria: the first option that fully works among project code, the standard library or platform, installed dependencies, one clear line, then minimal readable code. Prefer fewer lines when equally clear.
- Prefer deletion; merge only equivalent paths. Make the minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code.
- Give new nontrivial logic (a branch, loop, parser, money or security code) one small test or assert self-check; it is not an extra.
- Comment only the why.
- Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data.
- Resolve technical facts from evidence and state low-risk assumptions. Code never settles business rules or authority; the user does. Ask open decisions together, recommended first with each outcome; reopen settled ones only on new evidence or request.
- Start a bug fix with a failing test. Run the affected tests once after a change, the full tests once at the end, and one independent review per pull request. Rerun a passing test only after a code change or for a hard bug or irreversible change. After two failed fixes of one problem, ask the user.
- Never skip, weaken or offer to skip a gate, approval or required check.
- Keep documents and reports to what is needed, without repetition or padding.
- When the request and its tests are done, stop; only mention other improvements.
