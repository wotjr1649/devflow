# Plan: Lean v7b working rules in the core within its cap

## Goal
Ship the [intent](intent.md).

## Files and order
The lead edits directly: `skills/devflow/core.md`, then `node scripts/build-core-hook.cjs`, then
`docs/specs/workflow.md` and `tests/skills.test.js`.

## Git
Base `origin/main` 5e549580; branch `change/lean-v7b-core` in the main checkout.

## Contract changes
- Core opening line: "These rules apply to every task and grant no authority."
- Core `## When to use devflow`, first sentence: "Load the devflow skill for the requests its description lists, even when
  read-only." The two sentences after it are unchanged.
- Core `## Working rules`, replaced whole by these bullets in order (each `>` line is one `- ` bullet):
  > YAGNI: build only what the request needs now; skip speculative features, options, wrappers, abstractions, config and dependencies.
  > Honor explicit requirements; challenge only genuine conflicts.
  > Take the first option that fully works: project code, standard library or platform, installed dependencies, one clear line, minimal readable code. Prefer fewer lines when equally clear.
  > Make the minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code. Keep the existing structure; prefer deletion; merge only equivalent paths.
  > Test where needed: new nontrivial logic (a branch, loop, parser, money or security code) needs one small test or assert self-check, which is not an extra; extend an existing test when one fits. Renames, wiring and config need none. Add no other tests or throwaway scripts.
  > Validate at trust boundaries, not against impossible cases. Comment only the why.
  > Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data.
  > Resolve technical facts from evidence and state low-risk assumptions; never infer business rules or authority from code; leave owner decisions to the user.
  > Ask once per open material decision, grouping independent choices, recommended option first with each outcome; reopen a settled choice only on new evidence or request.
  > Batch independent reads and checks. Check changed behavior and credible failure modes after each change, reusing only matching evidence; keep every gate, approval and required check.
  > When the request, with any test it needs, is done, stop and report briefly; mention other improvements instead of making them.
- `docs/specs/workflow.md` Session start: "The delivered core directs loading devflow for its listed requests." becomes
  "The delivered core directs loading devflow for the requests the entry description lists."
- `tests/skills.test.js`: `WORKING_RULES` becomes the lines above; the survivors and kept phrases that the new wording
  rephrases follow it ("never infer business rules or authority from code; leave owner decisions to the user",
  "Take the first option that fully works: project code, standard library or platform, installed dependencies,",
  "one clear line, minimal readable code. Prefer fewer lines when equally clear.", "which is not an extra.",
  "When the request, with any test it needs, is done, stop"). No other assertion changes.

## Inputs and conditions
Windows, Node 26. Measured: core 523 tokens, delivery 536/550 (now 512 and 525).

## Commands and expected assertions
- `tether --timeout 900 -- node --test tests/*.test.js`: 0 failures; `node tests/devflow-token-budget.cjs` and
  `git diff --check`: exit 0.
- `node scripts/build-core-hook.cjs` then `git status --short hooks`: only `hooks/core.json` changes, once.

## CI
Required checks on the pull request; `change-approval` checks this folder.

## Risks
See the intent. A host that omits skill descriptions would lose the trigger list; both supported hosts preload them.

## Dependencies
Owner approval after the Codex adversarial review.

## Evidence links
Issue #557 lists the sources.

## Decided
See the intent.

## Rejected alternatives
Raising the cap to 600: no evidence that it is needed, and it lets repetition stay. Dropping v7b rules before
measurement: changes what risk32v6 tests.

Results go to the PR body or the report, never here.
