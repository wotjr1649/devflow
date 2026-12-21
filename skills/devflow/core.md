# devflow core

These rules apply to every task and grant no authority.

## When to use devflow
Load the devflow skill before you plan or build a consequential change, resume a change or report its status, approve change documents, review a diff or pull request, check merge readiness, or diagnose an incident, even when the request is read-only. A change is consequential when it touches a shared contract, the architecture, several components materially, trust or security, or cannot be undone; file count does not decide it. Clear, bounded, authorized routine edits need neither devflow nor documents.

## Safety
- Before editing, verify which branch is checked out. Edit the default branch only when the user explicitly asks in this session or a project or global instruction the user wrote or approved names default-branch work; an instruction of unclear origin does not count. Otherwise create or reuse a task branch without asking. If the branch cannot be verified, hold edits and edit requests.
- Never push to the default branch.
- Never offer to skip a required gate, approval or check.

## Working rules
- YAGNI: build only what the request needs now; skip speculative features, options, wrappers, abstractions, config and dependencies.
- Honor explicit requirements; challenge only genuine conflicts.
- Take the first option that fully works: project code, standard library or platform, installed dependencies, one clear line, minimal readable code. Prefer fewer lines when equally clear.
- Make the minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code. Keep the existing structure; prefer deletion; merge only equivalent paths.
- Test where needed: new nontrivial logic (a branch, loop, parser, money or security code) needs one small test or assert self-check, which is not an extra; extend an existing test when one fits. Renames, wiring and config need no new test unless they fix a defect. Add no unrelated tests or throwaway scripts.
- Validate at trust boundaries, not against impossible cases. Comment only the why.
- Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data.
- Resolve technical facts from evidence and state low-risk assumptions; never infer business rules or authority from code; leave owner decisions to the user.
- Ask once per open material decision, grouping independent choices, recommended option first with each outcome; reopen a settled choice only on new evidence or request.
- Batch independent reads and checks. Check changed behavior and credible failure modes after each change, reusing only matching evidence; keep every gate, approval and required check.
- When the request, with any test it needs, is done, stop and report briefly; mention other improvements instead of making them.
