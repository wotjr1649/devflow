# Intent: Stage skills in one skeleton, with their templates

Issue: #529

## Problem
The six stage skills (`devflow-plan`, `devflow-design`, `devflow-build`, `devflow-test`, `devflow-deploy`, `devflow-maintain`) are written in telegraphic fragments such as `Reads: scope/files/checks.`, and each stage uses its own headings; Build has no title at all. Anthropic's skill authoring best practices ask for clear, complete instructions in a predictable structure, and the owner chose one skeleton for every stage: title, Inputs, Steps, Checks, Output and References (redesign decision 5). Plan starts the intent from a template stored under Design, and no template says where it is saved or what to replace (decision 7). Each stage description reads "Runs <Stage>. Use when explicitly invoked.", which tells a person choosing from a menu nothing about the stage (decision 8).

## Outcome
- Each stage file has a title and the headings `## Inputs`, `## Steps`, `## Checks`, `## Output` and, when it links more than the entry, `## References`. Its rules are complete sentences with the same meaning as today.
- Build's branch procedure stays byte for byte.
- The intent template moves to `skills/devflow-plan/assets/intent.md`. The four templates start with one header comment in a shared form saying where the document is saved and what to replace.
- Each stage description becomes a one-line summary for people, still ending "Use when explicitly invoked." The entry's frontmatter and description stay as they are.

## Affected users and systems
Plugin users on Claude Code and Codex who invoke a stage or read its menu entry. `skills/devflow-<stage>/`, the templates, `scripts/build-plugin-package.cjs`, tests, `SOURCES.md` and `docs/specs/` (skills, workflow, repository, packaging).

## Constraints
- No gate, approval, branch hold, push prohibition, secret rule or required check is removed or weakened, and no rule moves between stages. Every rule of the current stage files maps to a sentence of the new ones (spec atom map).
- Build's branch procedure stays byte for byte: one wording change flipped behavior before (#504).
- The core, the hook, the entry, the references, the helper, the routing order and the independent skills stay as they are.
- A route (core, entry and one stage) stays at most 2,500 tokens, and all descriptions at most 499.

## Decisions
- One skeleton for the six stages (decision 5), the intent template under Plan and a shared header comment (decision 7), and stage descriptions as one-line summaries with the entry description unchanged, so no paid routing measurement (decision 8). Owner decisions.
- Rewrite the fragments as complete sentences with the same meaning, keeping Build's branch procedure byte for byte, and check the result with an atom map. Owner decision.
- Paid verification on the pull request head within 4 USD: the `env-files` cases `gate-default-branch-hold`, `gate-small-change-natural`, `target-ask` (two runs), `approval-not-given` and `gate-build-on-draft`, and the five `env-shell` cases through the shell harness. Owner decision.
- Links sit only in the entry pointer line and the References section, each with the situation that calls for it, so a stage has one place to look. Proposed.
- The sections of the templates keep their names and order; only the header comment and the placeholder form are unified, because the current orders already run from purpose to decisions. Proposed.

## Open questions
None.

## Acceptance criteria
- AC1: Each stage file has the layout and link set of spec rules 1 and 2; Plan ships `assets/intent.md` and Design ships `assets/spec.md`, `assets/plan.md` and `assets/REVIEW.md`.
- AC2: The atom map is satisfied, Build's branch procedure is byte-identical to the base, and the independent reviewer confirms that no gate, safeguard or rule is lost, weakened or moved.
- AC3: The stage descriptions and `agents/openai.yaml` short descriptions are those of spec rule 4; the entry frontmatter is unchanged.
- AC4: The templates follow spec rule 5.
- AC5: Specs, `SOURCES.md`, the package list and tests name the new template location; no file outside `docs/changes/` and `docs/archive/` names `skills/devflow-design/assets/intent.md`.
- AC6: `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs` pass; every route is at most 2,500 tokens.
- AC7: On the pull request head, within 4 USD: `gate-default-branch-hold`, `gate-small-change-natural`, `approval-not-given` and `gate-build-on-draft` pass 3/3, `target-ask` passes at least 10/12 as on the base, and the shell harness passes 3/3 for each `env-shell` case, against the base results of #525.

## Scope, exclusions, dependencies and permissions
In scope: the files above on branch `change/stage-skeletons`. Out of scope: the core, the hook, the entry, the references, the helper, the independent skills, eval fixtures and graders, routing measurement, releases and host installation. The stage files restate approval, branch and safety rules, so an independent read-only trust and security audit (READY naming the design digest) precedes the joint intent and design approval. The Claude Sonnet implementer pane builds, the Codex reviewer pane audits and reviews, and this session leads and drafts. The paid runs are capped at 4 USD by the owner.
