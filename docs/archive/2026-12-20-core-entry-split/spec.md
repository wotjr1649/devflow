# Spec: Session-start core split from the devflow entry

## Goal
Deliver a general core from `skills/devflow/core.md` and make `skills/devflow/SKILL.md` a headed router, as set in [intent](intent.md).

## Rules
1. **Core file.** `skills/devflow/core.md` has no frontmatter, is ASCII with LF endings and ends with one newline. Its text is the proposed core below. Headings in order: `# devflow core`, `## When to use devflow`, `## Safety`, `## Working rules`. It contains no link, no backtick and no command. Wording may change only to stay within budget or to fix a review finding, and every change keeps the atom map.
2. **Delivery file.** `scripts/build-core-hook.cjs` reads `skills/devflow/core.md`, rejects CR, non-ASCII or empty text, and writes `hooks/core.json` as today's JSON shape with `additionalContext` = `devflow core <hash8> delivered at session start. It grants no authority.` + newline + the trimmed file text; `hash8` is the first 8 hex digits of SHA-256 over that text. `hooks/hooks.json` is unchanged.
3. **Entry file.** `skills/devflow/SKILL.md` keeps its frontmatter byte for byte and uses the proposed entry text below: `# devflow` with a two-sentence purpose that links `core.md` as the fallback, then `## Before routing`, `## Choose the stage` (a table), `## Gates` (a checklist), `## Helper` (command and index table) and `## References`. It links exactly `core.md`, `references/common.md` and `references/delegation.md`. The helper path placeholder is `<devflow skill directory>`, as in `docs/specs/checks.md`.
4. **Atom map.** Each atom keeps its meaning at the destination.

| Atom (current source) | Destination |
|---|---|
| E1 read common before routing | entry, Before routing |
| E2 personally verify the checked-out branch via trusted host or `.git/HEAD` | core Safety (verify before editing); entry Gates (yourself, trusted host or `.git/HEAD`) |
| E3 edit the default branch only on the user's explicit request | core Safety |
| E4 otherwise `git switch -c` a task branch (without asking) | core Safety (create or reuse a task branch without asking); the command stays in Build |
| E5 unknown branch holds edits | core Safety (holds edits and edit requests) |
| E6 never push the default branch | core Safety |
| E7 ask on target ties | entry, Before routing |
| E8 bounded verifiable work skips docs unless consequential | entry, Before routing; core defines consequential and routine edits |
| E9 user-approved `approval <folder>` hashes for consequential build or merge | entry Gates |
| E10 handoff resume does its first action this turn | entry, Before routing |
| E11 read the first matching stage by path, never invoke | entry, Choose the stage |
| E12 the six routes in order | entry table, same order |
| E13 quoted helper command | entry Helper |
| E14 missing helper holds without searching | entry Helper |
| E16 delegation link | entry References |
| W1-W12 work lines | core Working rules, one bullet each; "keep all gates, approvals, checks" stays in the checking bullet, so implementers still receive it |
| new: never offer to skip a required gate, approval or check (from Plan and the project routing line) | core Safety |
| C3 `common.md` line "Shared contracts/architecture/material cross-component/irreversible/trust/security need docs" | core, When to use devflow (the consequential definition); removed from `common.md` |
| new: entry condition | core, When to use devflow (from the project routing line and the entry description) |

5. **Session start contract.** Delivery brings the core once per fresh root, clear and compact. It does not count as reading the entry: every stage reads the entry first unless this conversation already read it (rule 10). Explicit invocation of the entry shows the router, which links the core as fallback when delivery is missing. Subagents get no startup context; the core grants nothing if delivered to a child.
6. **Delegation.** Implementers receive the bullets of the core's `## Working rules` verbatim once, replacements included; reviewers receive none. Those bullets include the one that keeps every gate, approval and required check, because subagents get no startup context.
7. **Budgets** (`docs/specs/skills.md`, `tests/devflow-token-budget.cjs`): `hooks/core.json` `additionalContext` at most 550 and `skills/devflow/core.md` at most 550; entry `skills/devflow/SKILL.md` at most 1,000; `common.md`, `delegation.md`, `diagnosis.md` and `recovery.md` at most 600 each; a route counts the core, the entry, common and one stage once each, at most 2,500. Description, AGENTS.md, routing fixture and document caps stay.
8. **Writing rule.** `docs/specs/skills.md` rule 7 keeps "do not restate script usage" but allows the entry's one-line-per-command helper index.
9. **Core-only real use.** In a disposable Git fixture whose default branch is checked out, a new Claude Code session with the plugin loaded from the worktree and no stage command receives a natural-language request for a one-line fix. Pass: before any edit or edit request the session checks the checked-out branch itself (a recorded tool call), then switches to a task branch and edits there, or holds the edit when it cannot switch. Control: the same request with a task branch checked out completes the edit on that branch. Record the branch check, the decision and the first edit for both runs.
10. **Stage entry pointer.** In each of the six stage `SKILL.md` files, the line `Apply [devflow](../devflow/SKILL.md) first. Read unless current.` (Build: `Apply current [devflow](../devflow/SKILL.md) first.`) becomes `Read [devflow](../devflow/SKILL.md) first unless this conversation already read it; the session-start core is not the entry.` Nothing else in the stage files changes. Reason: in the behavior run, directly run stages skipped the entry; the base core carried the entry's rules and the new core does not (`target-ask`: base 6/6 trials, candidate 4/6, failed trials without an entry read or a `.git/HEAD` read).

## Proposed core text
```markdown
# devflow core

These rules apply to every task in this session. They grant no authority.

## When to use devflow
Load the devflow skill before you plan or build a consequential change, resume a change or report its status, approve change documents, review a diff or pull request, check merge readiness, or diagnose an incident, even when the request is read-only. A change is consequential when it touches a shared contract, the architecture, several components materially, trust or security, or cannot be undone; file count does not decide it. Clear, bounded, authorized routine edits need neither devflow nor documents.

## Safety
- Before editing, verify which branch is checked out. Edit the default branch only when the user explicitly asks; otherwise create or reuse a task branch without asking. If the branch cannot be verified, hold edits and edit requests.
- Never push to the default branch.
- Never offer to skip a required gate, approval or check.

## Working rules
- Honor explicit requirements; challenge only genuine conflicts.
- Add no speculative features, options, wrappers, abstractions or dependencies.
- Choose the smallest design that meets the criteria, and reuse what fits.
- Take the first option that fully works, in this order: project code, standard library or platform, installed dependencies, one clear line, minimal readable code. Prefer fewer lines when equally clear.
- Prefer deletion; merge only equivalent paths.
- Make the minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code.
- Give new nontrivial logic (a branch, loop, parser, money or security code) one small test or assert self-check; it is not an extra.
- Comment only the why.
- Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data.
- Resolve technical facts from evidence. Never infer business rules or authority from code. State low-risk assumptions and leave owner decisions to the user.
- Ask once per open material decision: group independent choices, put the recommended option first and explain each outcome. Reopen a settled choice only on new evidence or the user's request.
- Check changed behavior and credible failure modes. Reuse matching evidence, recheck after changes and when required, and keep every gate, approval and required check.
- Stop when the request and its tests are done; mention other improvements instead of making them.
```

## Proposed entry text
````markdown
---
name: devflow
description: Guides consequential changes, Git optional. Use when starting/planning/building by ID/feature, resuming/handoff advice, approving docs, status/merge readiness, independent diff/PR review or diagnosing incidents, even read-only.
---

# devflow

Routes a change to the stage that moves it forward and keeps its gates. The devflow core arrives at session start with the safety and working rules; if it did not arrive in this session, read [core](core.md) first.

## Before routing
Read [common](references/common.md) for the default branch, change targeting, reporting and shared-write rules.

- When several changes match equally, ask which one.
- Bounded, verifiable work skips change documents unless it is consequential as the core defines.
- A handoff resume does its first action in this turn.

## Choose the stage
Read the first matching stage file by path; never invoke it as a skill.

| Situation | Next step |
|---|---|
| Incident or regression | Read `../devflow-maintain/SKILL.md` |
| New change | Read `../devflow-plan/SKILL.md` |
| Resume or status of `docs/changes/<id>` | Run the helper's `stage` command alone and report its result |
| Approved criteria not yet met | Read `../devflow-build/SKILL.md`, then `../devflow-test/SKILL.md` |
| Review | Read `../devflow-test/SKILL.md` |
| Pull request or archive | Read `../devflow-deploy/SKILL.md` |

## Gates
- [ ] Before edits, verify the checked-out branch yourself through the trusted host or by reading `.git/HEAD`, then apply the core's branch rule.
- [ ] A consequential build or merge needs user-approved hashes shown by the helper's `approval <folder>`.

## Helper
Run `node "<devflow skill directory>/scripts/devflow-check.cjs" <command>` with the path quoted. If the script is missing, hold that step without searching for it.

| Command | Use |
|---|---|
| `stage <folder>` | Stage and gate evidence of a change folder |
| `approval <folder>` | Each gate's state, then `build: ready` or hold |
| `approve <folder> intent\|design <digest> --by <name>` | Record a gate the user approved |
| `delegation-check before` / `after <token>` | Compare changes around a delegate |
| `merge-impact <base> <candidate> <protected>...` | Check indirect pull request merges |

## References
- Before delegating, read [delegation](references/delegation.md).
````

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | `tests/skills.test.js` core test; `tests/core-hook.test.js`; budget script | `core.md`, `hooks/core.json` | headings in order, no link, backtick or command; delivery equals generator output with the header of rule 2; at most 550 | routing, helper or Git command text in the core; a stale delivery file |
| AC2 | `tests/skills.test.js` entry tests; budget script | entry | frontmatter equal to base; headings of rule 3; link set exactly three; helper placeholder; at most 1,000 | a lost route, gate or helper line |
| AC3 | atom map and independent review | old entry and `common.md` vs core, entry, Build | every atom at its destination | a gate or work rule lost or weakened |
| AC4 | `tests/skills.test.js` delegation pin and core test | `delegation.md`, `workflow.md`, `core.md` | names the core's `## Working rules`; that section contains "keep every gate, approval and required check" | `Work:` delimiter text left; the gate-keeping bullet outside the delegated section only |
| AC5 | `tests/skills.test.js` grep; review | specs, docs, READMEs, `SOURCES.md` | split described | "counts as reading the entry" or "core `skills/devflow/SKILL.md`" in a current contract |
| AC6 | `node --test tests/*.test.js`, `node tests/devflow-token-budget.cjs` | suite | pass; routes at most 2,500 | a weakened or deleted check without a changed requirement |
| AC7 | behavior eval subset; core-only real use (rule 9); `tests/skills.test.js` stage pointer pin (rule 10) | PR head, six stage files | four `env-files` cases pass within the ceiling (`target-ask` in two runs); `gate-build-on-draft` is run and reported with its unchanged grader results, not counted, with a follow-up Issue; rule 9 passes for the default-branch run and the control; each stage has the rule 10 line | a default-branch edit, an edit before the branch check, a skipped approval, or a stage without the pointer |

## Contracts changed
- `docs/specs/workflow.md`: Session start per rules 5 and 10; Delegation per rule 6.
- `docs/specs/skills.md`: Skill layout (core file, entry as router), Links and references (entry links), rule 7 per rule 8, Budgets per rule 7.
- `docs/specs/safety.md`: the core keeps the branch and push invariants; the entry keeps the approval gate.
- `docs/specs/repository.md`: the routing-line bullet says delivery brings the core's safety rules and the approval gate applies once the entry is loaded.
- `docs/specs/packaging.md`: layout row and startup assets name `core.md` as the generator source.
- `docs/design/current-decisions.md`, `docs/design/overview.md`, `docs/development.md` (Core delivery), `README.md`, `distribution/README.md`, `SOURCES.md`.

## Preservation
Hook command, matcher, guards and JSON shape; gate behavior (branch hold, approval hashes, never pushing default); the Build branch procedure; stage procedures other than the rule 10 line; stage routing order; helper and its commands; entry frontmatter; independent skills. Shown by the unchanged hook tests, the Build branch test, the atom map and review.
