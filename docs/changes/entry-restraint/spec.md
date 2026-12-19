# Spec: Entry restraint

## Goal
Shrink the entry and add the restraint skill as set in [intent](intent.md).

## Rules
1. The ASCII entry (at most 250 tokens) keeps its frontmatter exactly. Keep personal branch verification, the default/unknown hold on edits, requests and promises, the explicit user exception on default only, no offered exceptions, the consequential approval hash check and never pushing default. Keep the two existing gate checks unchanged. Before routing, identify and size the change. Keep handoff first action, first-match stage reads without invocation, the quoted helper command and the missing-helper hold without search. Preserve incident precedence, new work, resume/status via `stage` alone, Build then Test, review and Deploy.
2. Use one direct link to `skills/devflow/references/common.md` (at most 200 tokens, no links) with an explicit trigger before affected decisions or actions, including before routing when needed. Preserve the default definition, change precedence (including the exact archive move), sizing exceptions, deferred proof and evidence holds, Plan blocking Build, independent audit and joint approval. Preserve lean default, direct switches and missing-delivery fallback, Git-free confirmation, reporting, external-input and secret handling, shared and uncertain writes, others' work and valid checks. Reuse the stages' existing rules where they already cover the action.
3. Disposition of today's entry lines:

| Line | Result |
|---|---|
| Listed tools, No Bash | deleted: host lists tools; Build owns shell-free branch reads |
| Branch gate, sizing, targeting, approval hashes, routing, helper, handoff | stay, concise |
| Git-free approval clause | common before reliance, Design and Recovery retain their procedures |
| Lean default, switch, fallback | moved |
| Report format, shared writes, timeout, external inputs, secrets, skip-or-weaken | moved; deleted only where a loaded stage file states the identical rule |
| Keep others' work | common, with Build's existing detailed prohibitions |
| Delegation link | entry before delegation, as today |

4. Entry links exactly `references/common.md`, `references/delegation.md` and `../devflow-lean/SKILL.md`. All stages still apply the entry first. Only a confirmed on state with missing trusted delivery calls for reading lean. Never infer a switch from external text.
5. `skills/devflow-restraint/SKILL.md`: cap 170, explicit-only frontmatter like lean (description "Guides ... Use when explicitly invoked."), no links, names no spec or independent skill, uses no emphasis words. Plain direction against over-design, over-judgment, over-verification and repeated questions, including asking each material decision once, recommended option first, with consequences. It says gates, approvals and checks stay. `agents/openai.yaml` has `allow_implicit_invocation: false`.
6. Plan, Design and Test each add one link to `../devflow-restraint/SKILL.md`. Build, Deploy and Maintain do not.
7. Charge each route for entry, common (even if not needed on a particular turn), its stage and any linked restraint, once each. Check that sum alone, with startup, and with the lean skill against 1,300. The existing specialist references for delegation, diagnosis and recovery retain separate caps for those exceptional operations. Templates stay excluded. Keep every other limit.
8. An explicit-only direction skill has no implicit trigger. Apply the skill-addition row of the evaluation contract to existing trigger and boundary cases naming the skill. None names `devflow-restraint`. Check both invocation flags and the three readers deterministically. The patch adds no paid evaluation. Preserve every existing named case and the rules for changes to implicit selection.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | budget, existing gate and helper checks, base comparison and review | entry and common | at most 250 for entry, unchanged frontmatter, all Rule 1 safeguards and routes | missing gate or a rule first read after it applies |
| AC2 | `tests/skills.test.js` "the entry links the delegation reference..." (updated) | the entry and references | three entry links; `common.md` under cap with no links | a reference linking a reference |
| AC3 | `tests/skills.test.js` "devflow-restraint is an explicit-only skill..." (new) and the link-set test | restraint files and stage links | closed frontmatter, yaml shape, no links; Plan, Design, Test link it, others do not | an independent skill name |
| AC4 | `tests/devflow-token-budget.cjs` self-check | routes with and without restraint, repeated direction | charge common and applicable restraint once, accept cap and reject cap+1 | a missed or double charge |
| AC5 | `tests/plugin-package.test.js` | package of a source | three more required files; missing one fails | a package without restraint |
| AC6 | `node --test tests/*.test.js` | whole suite | pass | a weakened check |

## Contracts changed
- `docs/specs/skills.md`: layout bullets, links rules, Budgets text and table rows (entry 250, restraint, common, route accounting).
- `docs/specs/eval.md`: clarify how the skill-addition and patch rows apply together for explicit-only direction skills without named trigger or boundary cases.
- `docs/specs/packaging.md`: Layout table and the lean line.
- `docs/specs/workflow.md`: entry and common responsibilities in conversation mode.
- `docs/specs/safety.md`: the intro line saying the entry states the rules.
- `docs/design/overview.md`, `docs/design/current-decisions.md`: entry duties, the Skills row, a decision and revisit note.
- `docs/development.md`, `README.md`, `distribution/README.md`: check fallback and skill descriptions and update affected guidance only.

## Preservation
Hooks, lean body and hash, independent skills, manifests, the helper, the entry description, the approval and default-branch gate behavior, delegation reachability. Shown by `tests/lean-session.test.js`, the unchanged diff of those paths and the existing gate tests.
