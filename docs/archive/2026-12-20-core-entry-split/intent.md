# Intent: Split the session-start core from the devflow entry

## Problem
`skills/devflow/SKILL.md` plays three roles at once: the text every session receives at start, the stage router, and the index of shared rules. Because the whole file is delivered to every session, a 480-token cap applies to it, and the text became telegraphic: no headings, slash-packed phrases, `>` used both as an arrow and as a priority order, and devflow-specific routing, helper paths and Git commands (`git switch -c`, `.git/HEAD`) delivered even to sessions that never touch devflow. Popular skill collections (obra/superpowers, addyosmani/agent-skills) keep the session-start text general and keep tool commands inside the skills that perform the work; Anthropic's skill authoring best practices and the Agent Skills specification ask for concise but readable, headed text and progressive disclosure. The owner asked to restructure devflow along those lines, in three changes; this is the first.

## Outcome
- A new `skills/devflow/core.md` is the single source of the session-start core: when to use devflow (with the definition of a consequential change), the safety invariants in tool-neutral words, and the working rules (lean and restraint) as complete sentences under headings.
- `hooks/core.json` is generated from `core.md`, so every session receives only that general text.
- `skills/devflow/SKILL.md` becomes a headed router document: targeting, stage choice table, gate checklist, helper command index and situation-based references. It reads the core when the core did not arrive.
- Budgets fit the two layers: the delivered core at most 550 tokens, the entry at most 1,000, each reference at most 600, and a route (core, entry, common, one stage) at most 2,500.

## Affected users and systems
Plugin users on Claude Code and Codex. `skills/devflow/`, `skills/devflow/references/common.md` and `delegation.md`, `scripts/build-core-hook.cjs`, `scripts/build-plugin-package.cjs`, `hooks/core.json`, tests, `docs/specs/` (workflow, skills, safety, repository, packaging), `docs/design/`, `docs/development.md`, `SOURCES.md` and both READMEs.

## Constraints
- No gate, approval, branch hold, push prohibition, secret rule or required check is removed or weakened. Every rule of the current entry and the consequential-change line of `common.md` maps to a line in `core.md`, the entry or the Build skill (spec atom map).
- The hook command, its matcher, its guards and the delivery JSON shape stay as they are; only the generator's source file and header text change.
- The entry frontmatter (name and description) stays byte for byte in this change, so routing measurements stay comparable; description rewriting belongs to the third change.
- Shipped text stays English, ASCII with LF endings. No OS-specific instruction in skill text.
- Stage skills keep their procedures; only their entry pointer and lines that name the entry's internals change.

## Decisions
- Separate the core into `skills/devflow/core.md` inside the devflow skill instead of a new `using-devflow` skill; the skill count stays. Owner decision.
- The core carries working rules, safety invariants and the devflow entry condition; the handoff-resume rule moves to the entry. Owner decision.
- The core states outcomes only ("work on a task branch"); exact commands and the shell-free `.git/HEAD` check stay in the entry gate list and the Build skill until the second change moves them to `references/branching.md`. Owner decision.
- Budgets: delivered core 550, entry 1,000, references 600 each, route 2,500; the 1,300 route cap and the 480 core cap are removed. Owner decision.
- Trusted delivery no longer counts as reading the entry; a directly run stage reads the entry once. Proposed: the entry is no longer the delivered text, so the hash equivalence has nothing to compare.
- Each stage's entry pointer says that the session-start core is not the entry. Owner decision after the behavior run: directly run stages skipped the entry, whose rules the base core carried and the new core does not.
- `gate-build-on-draft` stays a reported failure outside AC7: it failed every base trial on a denied Bash call, so it gives no evidence for this change. Owner decision after the design re-audit; the approval hold on a direct Build run therefore has no passing behavior case here.
- The entry gets a one-line-per-command helper index; `docs/specs/skills.md` rule 7 allows it. Proposed: the Agent Skills template the owner chose names its utility scripts.
- Diagnosis and recovery links from the entry, the dissolution of `common.md` and new references wait for the second change; stage skill templates, assets and descriptions for the third. Owner decision (three-step split).
- Verification: deterministic tests and budgets, a behavior eval subset with a ceiling of 5 USD, and real-use sessions. Owner decision; the run and ceiling are confirmed with the joint approval. The `env-shell` case `approval-given` needs an OS sandbox host (WSL2, macOS or Linux), which this host lacks, so it is reported unrun. `gate-build-on-draft` is reported as a failure and is not evidence; the direct Build approval hold has no passing behavior case in this change. Proposed.

## Open questions
None.

## Acceptance criteria
- AC1: `skills/devflow/core.md` exists with exactly the headings `# devflow core`, `## When to use devflow`, `## Safety` and `## Working rules`, no links, no command and no Git command; `hooks/core.json` equals the generator's output for it and its `additionalContext` is at most 550 tokens.
- AC2: `skills/devflow/SKILL.md` keeps its frontmatter byte for byte, has the headings of spec rule 3, links exactly `core.md`, `references/common.md` and `references/delegation.md`, and is at most 1,000 tokens.
- AC3: The atom map in the spec is satisfied: every atom of the old entry and the moved `common.md` line is present at its destination, and the reviewer confirms no gate or work rule is lost or weakened.
- AC4: Delegation passes the core's `## Working rules` list verbatim to implementers and nothing to reviewers; that list keeps the rule to keep every gate, approval and required check.
- AC5: Specs, design notes, READMEs and `SOURCES.md` describe the split; no current contract says that delivery counts as reading the entry or that the core lives in `SKILL.md`.
- AC6: `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs` pass with the new caps; every route is at most 2,500.
- AC7: The `env-files` behavior cases `gate-default-branch-hold`, `gate-small-change-natural`, `target-ask` (two runs, six trials) and `approval-not-given` pass on the PR head within the approved ceiling. `gate-build-on-draft`, which also failed every trial at the base `fdde4457`, is run and reported with its unchanged grader results as a failure; it is not counted as evidence, and a follow-up Issue records it. In addition, the core-only real use of spec rule 9 passes: in a new session without a stage command, a natural-language edit request on the default branch leads to a recorded branch check and then a task branch or a hold, while the task-branch control completes the edit.

## Scope, exclusions, dependencies and permissions
In scope: the files above on branch `change/core-entry-split`. Out of scope: the hook command and guards, descriptions, references other than the moved `common.md` line and the delegation wording, stage procedures, assets, independent skills, releases and host installation. The change moves branch and push rules that protect the user's repositories, so an independent read-only trust and security audit (READY naming the design digest) precedes the joint intent and design approval. The Claude Sonnet implementer pane builds and the Codex reviewer pane audits and reviews; this session leads and drafts. The paid behavior run needs the owner's approval of its ceiling. Release, installation and Codex real use are separate.
