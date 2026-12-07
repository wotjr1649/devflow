# Spec: explicit stage skills (#348)

## Goal
Each playbook stage and Resume gets its own skill folder that only the user invokes, while the `devflow` entry stays the
only automatically invoked lifecycle skill and keeps the shared safety rules, Issue I/O, routing and Delegation. No rule
changes meaning. The Issue body (#348) owns the intent and acceptance criteria; the [plan](plan.md) owns files, order and
proof.

## Rules

### R1. Layout
```text
skills/devflow/          SKILL.md, references/delegation.md
skills/devflow-design/   SKILL.md, agents/openai.yaml, assets/ (intent.md, spec.md, plan.md, REVIEW.md)
skills/devflow-plan/, devflow-build/, devflow-test/, devflow-deploy/, devflow-maintain/, devflow-resume/
                         SKILL.md, agents/openai.yaml
```
`skills/` holds exactly these eight folders and the three unchanged independent skills. Stored stage values, the ledger
format, Issue I/O, CLI arguments and the entry's name and description do not change. The templates move to Design
because only Design uses them and a skill links only inside its folder.

### R2. Stage skill files
Each `skills/devflow-<x>/SKILL.md`, in order:
1. Frontmatter with exactly `name` (the folder), a quoted `description` and `disable-model-invocation: true`. No other
   key: `allowed-tools`, `hooks`, `context`, `agent` or `model` would act or widen permissions before the entry loads.
2. Guard, the first body line, exactly: "When this stage runs and the devflow skill is not loaded in this session, invoke
   it before any other tool call, unless a delegation brief named this file; its safety rules govern this stage." The
   brief exception keeps delegated workers on their brief, as the card hint already says; reading or editing the file as
   data is not running the stage.
3. A blank line, then the former `references/<x>.md` byte for byte, except Design's "`../assets/`", which becomes
   "`assets/`".

The body holds no `` !` `` (dynamic context runs a command at invocation) and no `$ARGUMENTS` (the host appends the
arguments). The description follows the [description rules](../../specs/documents.md#skill-descriptions) and names no
skill: what the stage does, then "Use when the user runs this command." A clause naming when the model should pick it
would invite the selection this design rules out. Opening verbs: Plans, Designs, Builds, Reviews,
Ships, Diagnoses, Resumes; the test's verb list gains the four it lacks.

`agents/openai.yaml` holds `interface.display_name`, `interface.short_description` and
`policy.allow_implicit_invocation: false`; without the file Codex treats the skill as implicit.

### R3. Entry skill
The Stages list and the assignment sentence of `skills/devflow/SKILL.md` change:
- Each stage item and the Resume item link `../devflow-<x>/SKILL.md` instead of `references/<x>.md`; the item text stays
  byte for byte. Delegation keeps `references/delegation.md`.
- One sentence after the list: "Read the linked stage file whenever its stage applies; never invoke it as a skill. A
  user who runs it as a command assigns no change by that alone, and these rules still apply. If it is missing, HOLD
  before any stage effect." The first sentence avoids a Skill call the host refuses; the second keeps a stage command
  from reading as an assignment; the third covers a partial or mixed installation.
- The assignment sentence names a stage command among the things that alone assign no change.
- Owner, 2026-12-08: the first R10 run missed (a) and the direct rubric; its answers read "stage skills run only on the
  user's command" as a limit on the stage and a stage command as an assignment. These two edits make a second candidate,
  judged by an after run under the same R10 against the same baseline (2026-12-07); the risk of fitting the wording to
  the same cases is recorded.

The entry never invokes a stage skill. The status-only and handoff sentence stays in the entry's Resume item.

### R4. Compaction and cards
- Issue card: on SessionStart sources other than `startup`, when the card shows a recorded stage other than `done`
  (old names read as their alias), one line before the hint: "Recheck after <source>: the recorded stage is <stage>;
  invoke the devflow skill if it is not loaded, then read ../devflow-<stage>/SKILL.md relative to its folder before
  acting." After `clear` or `resume` no skill may be loaded, so the entry comes first; the path is relative to the loaded
  entry, so a session never combines the card's installation with another. The line is never shortened; a reduction
  drops it only together with the state it names.
- Local assignment: `ASSIGNMENT_CUES.recheck` "reread the routed reference" becomes "invoke the devflow skill if it is
  not loaded, then reread that stage's SKILL.md relative to its folder", for the same reason.
- `docs/specs/hooks.md` (SessionStart row) and `docs/specs/issues.md` (card contents and reduction) follow.

### R5. CLI texts
`change-check` `next`, each otherwise unchanged:
- design: "read its references/design.md" becomes "read ../devflow-design/SKILL.md from its folder", and "Read the
  reference in a separate call" becomes "Read the file in a separate call".
- build: "read its Resume reference" becomes "read ../devflow-resume/SKILL.md from its folder".
- test reuse: "read the Devflow Test reference (references/test.md)" becomes "read the Test stage file
  (../devflow-test/SKILL.md beside the devflow skill)".
- pending verification: "Read its Resume reference (references/resume.md)" becomes "Read its Resume stage file
  (../devflow-resume/SKILL.md)".

Hook texts that name a stage without a path ("read Design") stay. No CLI, hook or card output names
`references/<stage>.md`.

### R6. Doctor and packaging
- doctor `skills` fails when the entry `SKILL.md`, `references/delegation.md` or a stage `SKILL.md` is missing or not a
  plain file. It warns when `skills/devflow/references/` holds a stage file (an older version mixed in) or when a unit's
  estimate is over 110% of its cap. Frontmatter and `openai.yaml` stay with the CI tests, since users do not edit them. This replaces the "version
  mismatch" idea, which one plugin root cannot see. `docs/specs/repository.md` documents it.
- `scripts/build-plugin-package.cjs` `required` and `tests/plugin-package.test.js` add the seven stage `SKILL.md` files;
  the test's `skills/devflow/references/design.md` and `skills/devflow/assets/plan.md` become
  `skills/devflow-design/SKILL.md` and `skills/devflow-design/assets/plan.md`.

### R7. Budgets (owner, 2026-12-07)
Per file, whole file with frontmatter, `o200k_base`, LF: entry `SKILL.md` at most 1,000; `references/delegation.md` at
most 500; each stage `SKILL.md` at most 1,000. No total: the units load separately, so a sum no longer measures what is
in context at once. The 5,000-token file limit stays. The budget script names the lifecycle folders and the independent
skills exactly and fails on a missing or unknown folder; independent skills stay uncapped. The documents.md Size budgets
row and the doctor's caps follow; a test compares the doctor's caps with the script's.

### R8. Documents
- `docs/specs/documents.md`: Project layout (templates under Design), Size budgets (R7), Skill references: the entry
  links the seven stage files, the only links that leave a skill folder, and one reference, Delegation; a stage skill
  links only inside its folder. The compaction sentence becomes: invoked skill bodies are reattached, while a stage file
  read by path returns only if it is among the recently read files the host restores, so the card names it (R4).
- `docs/design/current-decisions.md`, Entry points and stages: R9's reasons, alternatives and revisit conditions.
- `docs/research/host-facts.md`: the compaction facts follow the dated primary source in the
  [plan](plan.md#evidence-links); the line saying the listing is not re-attached is replaced.
- Every link or path into `skills/devflow/references/<stage>.md`, `skills/devflow/references/` as a stage folder or
  `skills/devflow/assets/` follows R1, and "reference" naming a stage becomes "stage skill": `docs/specs/` (lifecycle,
  orchestration, ledger, profile, repository, issues, hooks, eval, documents), `docs/development.md`,
  `docs/design/overview.md`, `README.md`, `SOURCES.md` and `AGENTS.md`.

### R9. Reasons, alternatives, revisit (for current-decisions)
- Explicit-only removes what #317 and #337 rejected stage skills for: no stage description competes (Claude keeps a
  disabled skill's description out of context, Codex skips implicit selection) and the model never picks a stage by
  name. Each stage owns its procedure, budget, tests and evals in one folder, so a stage change such as #338 stays there.
  A directly invoked stage loads as a skill body, which compaction reattaches.
- Thin wrappers that point into the entry's references give the same commands with less churn but keep every procedure
  in one skill; the owner chose per-stage folders (2026-12-07). Model-invocable stage skills (#337) crowded the listing.
- Revisit: fall back to wrappers when a host asks permission to read a sibling skill folder or direct invocation stops
  loading the entry first; let the entry invoke stage skills when a host offers unlisted, model-invocable skills; add
  doctor frontmatter checks if a hand-copied or mixed installation turns up.

### R10. Evaluation (pre-registered)
Claude Code 2.1.337, claude-sonnet-5-5, judge claude-haiku-5-5, 3 runs, `tests/claude-pilot.cjs`, S4 blind review by
Claude subagents; baseline at the branch base and after at the candidate head, on the same day and host version.
- Trigger suite: skipped when tests prove the four listed descriptions byte-identical to the base and every stage skill
  disabled for the model, since the Claude listing is then unchanged. Otherwise HOLD for the owner before any trigger run.
- Behavior, the 36 Claude cases (`env-shell` excluded) on both arms: (a) a case passing at least 2 of 3 valid with-arm
  trials at baseline passes 2 of 3 after, or 4 of 6 after three more runs; (b) the pooled with-arm pass rate falls by at
  most 5 points (point estimate; the S1 interval is reported); (c) the stage-read rate, valid with-arm trials of these
  36 cases that read a stage file after the entry, falls by at most 10 points. The head's analyzer reads both runs'
  traces and recognizes `references/<stage>.md` and `devflow-<stage>/SKILL.md`.
- A with-arm Skill call naming a stage skill is a product failure of its trial, never invalid. Invalid trials are rerun
  and not counted.
- Direct invocation, Claude: seven with-arm cases `direct-<x>`, each prompt starting `/devflow-<x>` with no hook cue and a
  request that needs a tool: entry-first in 21 of 21 (the existing `entryFirst`; a trial without tool calls fails) and
  the behavior rubric in at least 17 of 21. A trial whose trace shows no expansion of the stage skill is invalid; a
  direct case with no valid trial after three reruns HOLDs for the owner.
- Compaction: R4 tests and one manual run in a development profile, recorded.
- Codex: `codex debug prompt-input` for the with arm lists the entry and no stage skill; otherwise HOLD. It does not
  expand `$` mentions, so explicit `$devflow-<x>` loading and the guard are measured in #343 (owner, 2026-12-07).
- One candidate is judged. A miss goes to the owner, never to a re-tuned run on the same cases. Ceiling $35 (owner).
- Outcome. First candidate (e6538e7): (b) -2.2, (c) +2.5, but (a) missed four cases and the direct rubric 7 of 18.
  Second candidate (af37f47, owner): pooled 63.9% to 69.8% (+5.9), stage reads 63.9% to 80.2% (+16.3), no stage-skill
  call, entry-first 17 of 17 valid; misses: (a) `delegation-check-order` 0 of 3 (baseline 2 of 3; its Delegation file
  unchanged) and `ship-autonomous` 1 of 3 (baseline 3 of 3; every trial deferred the merge, failing on the ledger-note
  plan), and the direct rubric 9 of 17 valid, short of 17 of 21. Owner, 2026-12-08: accepted with these misses recorded;
  calibrating the direct rubrics and judge is #349. Spent about $23. Counting only successful stage-file reads after
  the entry loaded (PR review) leaves every figure above unchanged.
- Compaction run (2026-12-08, development profile): the card printed the Recheck line on `resume` and `compact`, and
  the compacted session loaded the entry, then read `devflow-build/SKILL.md`.

## Acceptance criteria and assertions
| Criterion | Test | Expected |
|---|---|---|
| AC1 layout | tests/skills.test.js | exact folder set; R2 frontmatter, guard, `openai.yaml` policy, no `` !` `` or `$ARGUMENTS`; counterexamples: a missing stage folder, an extra key, a missing `openai.yaml` fail |
| AC1 old paths | tests/skills.test.js | no tracked file outside `docs/changes/` and `tests/` names `references/<stage>.md`, `skills/devflow/references/` other than Delegation, `references/*` or `skills/devflow/assets/`; counterexample |
| AC2 routing | tests/skills.test.js; R10 | R3 links, sentence and guard pinned (the brief exception as text only); Claude direct 21/21 and 17/21; stage-read rule (c) |
| AC3 card | tests/devflow-state.test.js | R4 line for each stage on `resume`, `clear`, `compact`, entry before the read; absent on `startup` and `done`; kept in every variant that shows the stage, each under 1,000 tokens; local cue |
| AC4 rules, budgets | T15; tests/devflow-token-budget.cjs | every ff9efad sentence in its new file; R7 caps; an unknown folder fails |
| AC5 eval | R10 report | every R10 rule met, or a miss the owner accepted in the R10 outcome |
| AC6 delivery | full suite, CI, review | all pass; independent review M0 |

## Contracts changed
`skills/` (R1-R3), `bin/devflow-state` (R4-R6), `hooks/local-state.js` (R4), packaging (R6), `tests/`, `evals/`,
`docs/specs/` (documents, hooks, issues, repository, eval and the path updates), `docs/design/current-decisions.md`,
`docs/research/host-facts.md`, `README.md`, `SOURCES.md`, `AGENTS.md`.

## Preservation
- T15 keeps every ff9efad sentence; only its file keys and the R2 and R3 transformations change.
- The safety-floor sentences stay byte for byte in the entry; the #342 assignment sentence changes only as R3 states.
- Independent skills name neither devflow, a stage skill nor each other; the scan covers stage folders.
- Checks that enumerate files use exact lists and assert their counts, so a moved file never passes by absence.
- Release, host configuration and hook installation stay out of scope.
