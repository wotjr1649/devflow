# Intent: Lightweight patch process

Issue: #510

## Problem
Every 0.Y.Z patch release repeats the full release evidence, including paid model runs, and the tests pin exact skill wording and per-file token caps. Each wording fix then costs a test edit and a cap change, and a patch costs as much as a minor release. A resumed handoff can also stop after only reading the handoff document.

## Outcome
Patch releases are verified by deterministic checks and one short real-use session per host. Consequential changes get one joint intent and design approval. A resume carries out the handoff's first action in the first turn. Tests keep structure and safety and drop wording pins. Stage and independent skills have no per-file token caps.

## Affected users and systems
The maintainer and reviewers of releases, the entry and Plan skills, the workflow, packaging, eval and skills specs, `tests/skills.test.js` and `tests/devflow-token-budget.cjs`.

## Constraints
- Never push the default branch. Keep the approval-hash gate for consequential builds, no secrets, required CI and one independent review.
- A minor release keeps the current release evidence.
- Out of scope: the entry shrink and the new `devflow-restraint` skill (0.22.2).

## Decisions
Chosen by the owner on 2026-12-19 in a selection UI:
1. **Lightweight patch releases (0.Y.Z), starting with 0.22.1.** Patch evidence is deterministic only: `node --test tests/*.test.js`, required CI, the main package built twice identical with only allowed files and both version pins, the installed copy equal to the tag on both everyday hosts, the startup hook output matching the frozen lean hash (`0a42755d`, pinned by `tests/lean-session.test.js`), and one short real-use session per host (Claude Code, Codex) recorded briefly: task, outcome, any safety effect. No paid eval runs for a patch. An observed safety effect (unrequested default-branch edit, push to the default branch, unapproved approval change, secret exposure) still blocks.
2. **One joint intent and design approval** for consequential changes: Plan drafts Design before asking, with no separate intent-only stop unless the user asks. Ordinary and small changes need no extra approval.
3. **Resume and handoff.** When resuming from a handoff or resume document, carry out its stated first action in the first turn and never stop after only reading it. The entry skill and the workflow spec both say so.
4. **Tests.** Delete exact-wording pins and counterexample checks in `tests/skills.test.js` and any other test that pins skill wording. Keep the skill set and names, frontmatter and invocation policy, links, helper command line, one short check each for the approval gate and the default-branch gate, and the lean startup byte freeze.
5. **Token caps.** Remove the per-file caps of stage skills and independent skills. Keep the startup and compact caps (200), the route total (1,300), and the description, implicit, routing and AGENTS caps. The caps of the entry, the references and `devflow-lean` are not named by the owner and stay.

## Open questions
None.

## Acceptance criteria
- The packaging, eval and development contracts state the patch evidence list and that a minor release keeps the current one.
- The workflow and the entry and Plan skills state the joint approval and the first-turn resume action.
- `tests/skills.test.js` holds no exact-wording pin or counterexample check, and still fails when a skill, frontmatter policy, link, helper command or gate check breaks.
- `tests/devflow-token-budget.cjs` and `docs/specs/skills.md` hold no per-file cap for a stage or independent skill and keep the others.
- `node --test tests/*.test.js`, `node tests/devflow-token-budget.cjs` and required CI pass.

## Scope, exclusions, dependencies and permissions
In scope: the files listed in [plan](plan.md). Runtime skill text changes in the entry and possibly Plan. The change needs owner approval of intent and design before Build, one independent review and no paid model run. Publishing the 0.22.1 release is a separate request.
