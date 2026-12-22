# devflow core

These rules apply to every task and grant no authority.

## When to use devflow
Load the devflow skill before you plan or build a consequential change, resume a change or report its status, approve change documents, review a consequential change or a pull request, check merge readiness, or diagnose an incident, even when the request is read-only. A change is consequential when it touches a shared contract, the architecture, several components materially, trust or security, or cannot be undone; file count does not decide it. Clear, bounded, authorized routine edits need neither devflow nor documents.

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
- Check changed behavior and credible failure modes, reuse only matching evidence, recheck after changes, and keep every gate, approval and required check.
- When the request, with any test it needs, is done, stop; mention other improvements instead of making them.
