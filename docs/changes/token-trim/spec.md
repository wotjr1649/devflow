# Spec: Trim duplicated devflow skill text

## Goal
Shorter core, entry and stages with every gate, route and safety rule kept ([intent](intent.md)).

## Rules
1. **Core.** Replace `## Working rules` of `skills/devflow/core.md` with exactly:

```text
## Working rules
- Add no speculative features, options, wrappers, abstractions or dependencies.
- Choose the smallest design that meets the criteria: the first option that fully works among project code, the standard library or platform, installed dependencies, then minimal readable code.
- Prefer deletion; merge only equivalent paths.
- Make the minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code.
- Give new nontrivial logic (a branch, loop, parser, money or security code) one small test or assert self-check.
- Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data.
- Never infer business rules or authority from code; leave owner decisions to the user.
- Ask once per open material decision, with the recommended option first, and reopen a settled choice only on new evidence or the user's request.
- Check changed behavior and credible failure modes, and keep every gate, approval and required check.
- Stop when the request and its tests are done; mention other improvements instead of making them.
```

   The rest of the core is unchanged. Regenerate `hooks/core.json` with the project's generator. Removed or merged lines and where each survives:

| Removed or changed | Survives as |
|---|---|
| Honor explicit requirements; challenge only genuine conflicts. | Dropped: host default behavior; the user instructions and Plan Clarify (resolve competing targets, ask once) cover conflicts. |
| Choose the smallest design that meets the criteria, and reuse what fits. | Merged into the new "smallest design" line; reuse is its first rung (project code). |
| Take the first option that fully works, in this order: ... one clear line, minimal readable code. Prefer fewer lines when equally clear. | Merged into the same line; "one clear line" and "fewer lines" fold into "minimal readable code". |
| Give new nontrivial logic ... self-check; it is not an extra. | Kept without "it is not an extra". |
| Comment only the why. | Dropped: a common global instruction and the host default; no gate depends on it. |
| Resolve technical facts from evidence. ... State low-risk assumptions and leave owner decisions to the user. | Kept as "Never infer business rules or authority from code; leave owner decisions to the user." Plan Clarify keeps "State your assumptions; never guess a decision." |
| Ask once per open material decision: group independent choices, put the recommended option first and explain each outcome. Reopen ... | Kept short in one line; Plan Clarify keeps grouping, sequencing and consequences. |
| Check changed behavior and credible failure modes. Reuse matching evidence, recheck after changes and when required, and keep every gate, approval and required check. | Kept without the evidence-reuse clause, which Build Edit holds in full ("Reuse a matching failure ... Keep evidence per criterion and per HEAD"). |

2. **Entry Helper.** Replace the body of `## Helper` in `skills/devflow/SKILL.md` with exactly:

```text
Run `node "<devflow skill directory>/scripts/devflow-check.cjs" <command>` with the path quoted, using the commands that the stages and references name. If the script is missing, hold that step without searching for it.
```

   Commands stay named where used: `stage` in Choose the stage, `approval` in Gates and stages, `approve` in Design, `delegation-check` in the delegation reference, `merge-impact` in Deploy. `docs/specs/skills.md` says the entry names the helper path and the stages and references name its commands.
3. **Stage references.** Delete `## References` from Build, Test and Maintain. Their steps already name each reference in words (Build Inputs and Edit and Fix loop: approval, delegation, diagnosis; Test Independent review and Findings: delegation, diagnosis; Maintain Diagnose: diagnosis). Plan and Design keep their template References. `docs/specs/skills.md` Links and references says: stages link only their templates; a step that needs a reference names it in words; the entry, read first on every route, links the core and all four references.
4. **Stage sentences.** Remove exactly these sentences; the core keeps each rule:

| Stage | Removed sentence | Core survivor |
|---|---|---|
| Build Edit | "Make minimal, complete edits." | "Make the minimal complete diff ..." |
| Build Edit | "Protect validation, error handling, security, accessibility and data." | "Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data." |
| Plan Clarify | "Business rules come from the user or approved documents, never from code." | "Never infer business rules or authority from code; leave owner decisions to the user." |
| Plan Clarify | "Never offer to skip a required document, audit or approval." | Safety: "Never offer to skip a required gate, approval or check." |
| Design Write the spec and plan | "Check what the project and its dependencies already provide before coding." | "Choose the smallest design ...: the first option that fully works among project code, the standard library or platform, installed dependencies, ..." |
| Deploy Merge | "Never push to the default branch." | Safety: "Never push to the default branch." |

   Nothing else in the stages changes; Build `### Branch` stays byte for byte.
5. **Tests.** Update only pinned expectations: the helper-command assertion checks that each command is named in the entry, a stage or a reference; the stage References assertions follow rule 3; Build's approval-link assertion becomes a check that Build Inputs name the approval reference; core-text assertions follow rule 1. Add an assertion that each removed stage sentence's core survivor is present.

## Targets (o200k_base, whole files)
| Unit | Before | Target |
|---|---|---|
| core | 491 | 417 or less |
| entry | 861 | 756 or less |
| route plan / design / build / test / deploy / maintain | 1,943 / 2,040 / 2,231 / 1,914 / 1,995 / 1,702 | 1,738 / 1,849 / 1,962 / 1,691 / 1,809 / 1,501 or less |

## Acceptance criteria and assertions
| Criterion | Test | Expected | Must not |
|---|---|---|---|
| AC1 | skills and core-hook tests | Working rules equal rule 1; hook regenerated | other core text changed; "keep every gate, approval and required check" lost |
| AC2 | skills test | run line; each command named in a skill file | a command named nowhere |
| AC3 | skills test, link checks | Build/Test/Maintain without References; references named in words; entry links all four | a stage link outside the pointer and References |
| AC4 | skills test | sentences gone, survivors present | a survivor missing |
| AC5 | token budget | targets met | a raised limit |
| AC6 | `node --test tests/*.test.js` | pass | a weakened check |
| AC7 | paid evals | as in intent AC7 | |

## Contracts changed
`docs/specs/skills.md` (layout of the entry Helper, Links and references). `docs/specs/workflow.md` only if it restates the removed text.

## Preservation
Routes, gates, the branch procedure, descriptions, references, templates, helper behavior.
