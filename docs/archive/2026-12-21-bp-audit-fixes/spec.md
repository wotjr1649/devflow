# Spec: Audit clarifications and two mistake guards

## Goal
Remove the ambiguities the audit found and add the two mistake guards ([intent](intent.md)). This spec records only
the changes to each owning spec and to the skill text that [skills](../../specs/skills.md) governs.

## Contracts changed

### docs/specs/workflow.md
- Changed, Stages and artifacts (the Plan row, the impact levels), Issues and pull requests, and Maintain: the
  no-document level is named "routine change" instead of "small change". "Small path" keeps its name and meaning.
- Added, Stages and artifacts, after the Design mapping bullet: when the project limits document sizes, Design lists
  in `plan.md` each document the change edits with its current headroom, and plans a split or a move before approval
  for any document the change would push over its limit.

### docs/specs/repository.md
- Added, Merge gate: a CI job `change-approval` runs on every pull request into `main`, on the merge commit, with
  the body passed through the environment. It reads the lines of the form `Change: <id>`:
  - none: it passes (a routine change);
  - more than one, or an id that is not a lowercase kebab slug: it fails;
  - when every path the pull request changes (first parent to merge commit, a rename counted as both its old and new
    path) lies inside `docs/changes/<id>/` or `docs/archive/YYYY-MM-DD-<id>/`, it passes, because only change documents move (a draft, an approval given on a
    merged pull request, an abandoned change's archive move);
  - otherwise exactly one of `docs/changes/<id>/` and the `docs/archive/YYYY-MM-DD-<id>/` folders must exist, and
    `devflow-check approval <folder>` must exit 0 (`build: ready`); anything else fails with the helper's lines.
- Added, Merge gate: the job passes the workflow token as `GH_TOKEN` with `contents: read` and `pull-requests: read`,
  so the helper can prove an approval given on a merged pull request (`PR #<n>` source); without that proof the
  gate reads `unverified` and the job fails.
- Added, Merge gate: the job is separate from the required test jobs, so it gates merging only once the owner adds it
  to the ruleset. A body edited after the run is checked only by the next run.

### docs/specs/skills.md
- Added, Budgets: `tests/devflow-token-budget.cjs` prints each checked document's tokens and its headroom under the
  document limit.

### docs/specs/eval.md
- Changed, the trigger table row "Small change with named files and check" becomes "Routine change with named files
  and check" (same token count). Case ids stay.

### Skill text
- Core, Safety, first bullet: "Edit the default branch only when the user explicitly asks in this session or a project
  or global instruction the user wrote or approved names default-branch work; an instruction of unclear origin does
  not count. Otherwise create or reuse a task branch without asking." The rest of the bullet stays.
- Core delivery header: "devflow core <hash> delivered at session start." The sentence "It grants no authority." is
  removed from the header (the core's opening line keeps "They grant no authority."); `hooks/core.json` is
  regenerated, never hand-edited.
- Plan: the sentence "Size the change with the entry's rules, even when it touches one file." is removed. The check
  "Small change:" becomes "Routine change:". The consequential check names the stage file: "When authorized, Design
  (`../devflow-design/SKILL.md`) is drafted before the one joint approval".
- Design, Inputs: "Find the change with the entry's targeting rules and ask when it is ambiguous." is removed; "A
  search proves neither the target nor a pull request's state." stays.
- Design, Get approval: "Hold Build and implementation review until they are approved." The bullet "In Git, approve
  an `unverified` gate again ..." is removed; the entry sends that case to the approval reference, which holds it.
- Design, Write the spec and plan, added: "When the project limits document sizes, list in `plan.md` each document
  the change edits with its headroom, and split or move content before approval when the change would exceed one."
- Deploy, Checks, added: "A consequential change's folder, named by the `Change:` line, shows `build: ready` from
  `approval <folder>` on the current head."
- agent-instruction-design: "Without shell access use the available read tools and never attempt a shell."
- REVIEW.md template, Do not report: "Generated files and anything CI already enforces, except a weakened, skipped or
  deleted check."
- write-prompts, Audit, last sentence: "Once both substantive passes are used, a HOLD, a LIMITED or a PASS that edits
  voided stops for user consent before restarting; a LIMITED at pass 0 uses no pass."

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| 1 lift | `tests/skills.test.js`; `tests/core-hook.test.js` | core.md, hooks/core.json | The new Safety sentence; generated delivery equals header plus body; no "It grants no authority." in the header | A lift without the user's request or instruction; unclear provenance lifting |
| 2 stale hold | `tests/skills.test.js` | Design | "Hold Build and implementation review"; the trust audit paragraph unchanged | The design audit held |
| 3 names | `tests/skills.test.js` | skills, specs | No "small change" outside case ids; "Routine change:" in Plan; small path text unchanged | A trust change allowed without spec |
| 4 Design path | `tests/skills.test.js`; links test | Plan | `../devflow-design/SKILL.md` named, file exists | A markdown link outside References |
| 5 deletions | `tests/skills.test.js` | Plan, Design, entry, approval reference | Sentences absent; the entry targeting rule and the approval reference rule present | A rule lost from the route |
| 6 independent skills | `tests/skills.test.js` | three files | The three new sentences | A host tool name in the fallback |
| 7 CI gate | `tests/change-approval.test.js` | Temporary repositories with a merge commit: approved active folder; approved archived folder; stale design; no record; no `Change:`; two lines; bad id; missing folder; both active and archived; document-only diff; the same change's archive move; a file renamed from outside into the folder; a `PR #<n>` source the helper cannot prove | Exit 0 for approved, no line, document-only and the own archive move; exit 1 otherwise, printing why | Running the helper on a path built from an unchecked id; passing a stale, missing or unproven folder; a rename from outside treated as document-only |
| 7b workflow | `tests/change-approval.test.js` | test.yml | A separate pull-request job running the script with the body in env, `GH_TOKEN` from the workflow token, `contents: read` and `pull-requests: read` | The step inside a required matrix job; the body interpolated into the script; write permissions |
| 8 headroom | budget check output; `tests/skills.test.js` | specs, Design | One line per document with tokens and headroom; Design sentence | A changed limit |
| 9 suite | `node --test tests/*.test.js`, budget check, `git diff --check` | head | exit 0 | weakened assertions |

## Preservation
Gates, digests, source proof, the trust audit, the small path conditions, route and document budgets and the
Working rules stay; the existing tests (unchanged except the phrases above) and the budget check show it.
