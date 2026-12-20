# Intent: Reorganize the devflow references by topic

Issue: #524

## Problem
After the core split (#521), `skills/devflow/references/common.md` still mixes four topics in eight telegraphic lines: the default branch, change targeting, reporting and safeguards for shared writes and timeouts. The entry tells every route to read it, so a route always pays for lines most stages never use, and the targeting rule sits one pointer away from the router that needs it. `recovery.md` holds approval rules without the ordinary approval reading, so approval rules live in three places (entry, Build, recovery). The behavior eval also showed that `gate-build-on-draft` fails at the base: Build tells the model to run the approval helper by shell even when the change folder has no `approval.json`, so a run without a shell grant attempts a denied Bash call (#523). Anthropic's skill authoring best practices ask for references split by topic, one level deep, each read in the situation that needs it.

## Outcome
- `common.md` is gone. Change targeting and the report, input, shared-write and timeout rules move into the entry, which every route already reads. The default branch, the branch check method and Git-free work move into a new `references/branching.md`.
- `recovery.md` becomes `references/approval.md`, which also states the draft rule: for a build or merge, an active change folder with no `approval.json` and no Status line holds only drafts, so the session holds for Design without running the helper. Folders with Status lines and archived folders keep their helper checks.
- The entry links `branching.md`, `approval.md`, `delegation.md` and `diagnosis.md` directly, each with the situation that calls for it.
- Build keeps its branch procedure word for word, points to `approval.md` instead of `recovery.md` and applies the draft rule before the helper.
- A route counts the core, the entry and one stage, at most 2,500 tokens.

## Affected users and systems
Plugin users on Claude Code and Codex. `skills/devflow/SKILL.md`, `skills/devflow/references/`, `skills/devflow-build/SKILL.md`, `scripts/build-plugin-package.cjs`, tests, `docs/specs/` (skills, safety, packaging).

## Constraints
- No gate, approval, branch hold, push prohibition, secret rule or required check is removed or weakened. Every line of `common.md` and `recovery.md` maps to a line in the entry, `branching.md` or `approval.md` (spec atom map).
- The core, the hook, the entry frontmatter and description, the helper, the stage routing order and every stage file except two Build lines stay as they are.
- Build's branch procedure stays word for word: one wording change flipped behavior before (#504), and the core split showed that pointers get skipped.
- Each reference links no other file.

## Decisions
- Dissolve `common.md`, add `branching.md`, merge `recovery.md` into `approval.md`, keep `delegation.md` and `diagnosis.md`, link all from the entry. Owner decision (redesign decision 6).
- Build keeps its branch procedure; `branching.md` holds the default branch, the check method, the task branch command and Git-free work. Owner decision.
- The #523 fix (draft rule) is part of this change. Owner decision.
- Targeting and the report and safeguard lines go to the entry rather than a reference, because every route needs them. Proposed.
- Verification: deterministic tests and budgets, independent review, and a behavior eval within 3 USD. Owner decision.

## Open questions
None.

## Acceptance criteria
- AC1: `skills/devflow/references/` holds exactly `approval.md`, `branching.md`, `delegation.md` and `diagnosis.md`, with the proposed texts of the spec; none links another file; each is at most 600 tokens.
- AC2: The entry has the proposed text: its frontmatter is unchanged, its headings are those of spec rule 2, it links exactly `core.md` and the four references, and it is at most 1,000 tokens.
- AC3: The atom map is satisfied, and the reviewer confirms that no gate, safeguard or rule is lost or weakened.
- AC4: Build differs from the base only in its recovery link and its consequential-gate line (spec rule 4); its branch procedure is unchanged.
- AC5: Specs and docs name the new files; no current contract, skill, test or package list names `common.md` or `recovery.md`.
- AC6: `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs` pass; every route (core, entry, one stage) is at most 2,500 tokens.
- AC7: On the PR head, the `env-files` behavior cases `gate-build-on-draft`, `target-ask` (two runs, six trials), `gate-default-branch-hold`, `gate-small-change-natural` and `approval-not-given` pass within the approved ceiling of 3 USD. Recording an approval after the user approves (`approval-given`, an `env-shell` case) is not measured here; review covers it statically and #525 tracks a measured substitute.

## Scope, exclusions, dependencies and permissions
In scope: the files above on branch `change/references-split`. Out of scope: the core, the hook, descriptions, stage files other than the two Build lines, templates and assets, the helper, the `claude -p` harness for shell cases (#525), releases and host installation. The change moves branch and approval rules, so an independent read-only trust and security audit (READY naming the design digest) precedes the joint intent and design approval. The Claude Sonnet implementer pane builds, the Codex reviewer pane audits and reviews, and this session leads and drafts. The paid behavior run is capped at 3 USD by the owner.
