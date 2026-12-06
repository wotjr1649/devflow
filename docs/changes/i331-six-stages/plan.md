# Issue #331: store the six playbook stages

Base: main at bf46797 (0.11.0 plus #323 to #326).

## Goal

Make the playbook stages the stored vocabulary of the Issue state block, the ledger and the `change-check` argument.
Old names stay readable as aliases with a warning until #333 removes them. Writes take only the new names. Specs, skill,
Issue template, evals and tests move to the new names, and the lifecycle's path, going-back and progress rules get
correct owners.

## Spec

### Vocabulary

| Stored value | Stage | Old values read as it | Steps inside the stage (reference headings stay) |
|---|---|---|---|
| `plan` | Plan | `discover`, `start` | clarify, start (Issue, scope, baseline) |
| `design` | Design | `design` | design, the plan document |
| `build` | Build | `verify` | build, per-task and final verification |
| `test` | Test | `review` | independent review |
| `deploy` | Deploy | `ship`, `cleanup` | ship, cleanup |
| `maintain` | Maintain | `learn` | learn, incident follow-up |
| `done` | (terminal) | none | none |

The old `plan` meant writing the implementation plan (Design). It is now a valid value for the Plan stage, so a record
written before this change reads as Plan. No Issue was open at base. issues.md and ledger.md say this in one sentence,
and no code handles it.

`change-check` takes `design` (was `plan`), `build` and `test` (was `review`). `plan` and `review` stay aliases.
Every JSON result names the canonical `stage`. A given alias adds `stageAlias` with the given name.
`--verification-only` goes with `test` or its alias.

### Acceptance criteria and their assertions

| # | Criterion | Test (file: name) | Input | Expected |
|---|---|---|---|---|
| 1a | `ledger-update` takes only the seven values | devflow-state.test.js: `ledger stage takes the seven playbook values and refuses old and unknown names (#331)` | `stage` each new value; `review`, `verify`, `ready`, `test-x` | New values stored. Old values refused naming the new one (`review` -> `test`). Others refused. Ledger unchanged after a refusal |
| 1b | `state` checks the 단계 row | same file: `state refuses an old or unknown 단계 value and keeps free text after the stage word (#331)` | `- 단계: build (task 2/3)`; `- 단계: review`; `- 단계: qa` | First posts. Second is refused naming `test`. Third is refused. No gh call on refusal |
| 1c | Checkpoint heads use the new names | same file: `a checkpoint head names a stored stage (#331)` | `### Checkpoint deploy — x`; `### Checkpoint ship — x` | First posts. Second is refused naming `deploy`. Reading old checkpoints is unchanged |
| 1d | The card warns on old values it reads | same file: `the card reads old stage names with a warning that names the new stage (#331)` | State `- 단계: review`; ledger `stage: ship` (written directly) | Card shows both values plus `Warning: stage review is an old name for test; rewrite it with state <n>` and the ledger equivalent (`ship` -> `deploy`) |
| 2a | change-check takes the new arguments | devflow-change-check.test.js: existing stage cases rerun with `design`, `test` | Current fixtures | Same status, holds and fields as before, with `stage` `design` or `test` |
| 2b | Aliases give the same result | same file: `plan and review are aliases of design and test until #333 (#331)` | `change-check plan <id>`, `change-check review <id> --verification-only` | Identical JSON except `stageAlias`. Unknown `qa` gives the usage error |
| 2c | The revision hook allows both forms | devflow-hook.test.js: `an assigned revision allows the stage check by its new name and its alias (#331)` | Revision of `spec`; direct, project-relative and Windows pwsh-wrapped commands with `design` and `plan` | All allowed. Other commands are still denied. The cue names `change-check design <id>` |
| 3 | No old stage names remain outside alias text | skills.test.js: `stored stage names are the playbook stages everywhere they are written (#331)` | SKILL.md, references, specs, `.github/ISSUE_TEMPLATE/intent.md`, eval prompts and graders | No `단계: <old>`, `"stage": "<old>"`, `change-check plan|review` or "stored `plan` is Design". The alias sentences in issues.md, ledger.md, assigned-changes.md and lifecycle.md are allowed |
| 3b | Paths and going back have an owner | skills.test.js: `paths and going back live in the Plan and Build references and lifecycle links them (#331)` | references/plan.md, references/build.md, lifecycle.md | Plan lists each path's stages. Build lists the returns. lifecycle.md no longer says SKILL.md holds them |
| 4 | Full suite, CI and independent review pass | CI `test` matrix; review record in the PR | | Exit 0 on every job; review names the head SHA with no open finding |

### Contracts changed

- issues.md: the state template's 단계 list, the alias rule and the old-`plan` sentence. Writes refuse old names, the
  card warns.
- ledger.md: `stage` is one of the seven values (no longer only its shape). The task-loop wording becomes steps inside
  Build. A return to Build from Test or Deploy reopens the task.
- lifecycle.md:
  - Stages: the new vocabulary.
  - Stages by path and Going back link the Plan and Build references.
  - Loops use the stage names.
  - The five progress milestones (Direction to Delivery) are removed, since the stored stage now names progress.
  - Post-ship: after the branch is deleted, cleanup and Maintain go only to the ledger.
- assigned-changes.md and change-evidence.md: `change-check design|build|test`, the `stageAlias` field and the alias
  window.
- orchestration.md: "return to plan or design" becomes "return to Design".
- documents.md: the checklist line names the steps by stage (Plan start, Design plan with five or more tasks, Deploy
  ship and cleanup).
- current-decisions.md:
  - The #317 entry: stored values are renamed by #331, with aliases until #333.
  - The recorded deviation: plan.md stays in Design, because the user approves intent, spec and plan together before
    Build. The playbook's plan mode starts Build.
- SKILL.md:
  - The stage list without the stored-value notes.
  - `design`: plan or audit; `build`: implement or report status; `test`: after implementation.
- AGENTS.md: the same three arguments.
- references/plan.md: a Paths line (spike: Plan, Build as a throwaway, report; bounded: Plan, a short Design, Build,
  Test, Deploy; architectural: all six, Maintain when there is a lesson or signal).
- references/build.md: a Going back line:
  - a self-made defect, failed check or review finding returns to Build;
  - a wrong plan with a valid design is fixed in Design;
  - a broken design assumption returns to Design, and the user decides when only they can;
  - changed intent or criteria return to Plan, and the user is asked.
- .github/ISSUE_TEMPLATE/intent.md: `- 단계: plan`.

### Preservation (must not change)

- `close` still needs exactly one `- 단계: done` line.
- The Stop hook reads no stage.
- Old checkpoints and closed Issues are not rewritten.
- change-check decisions are unchanged:
  - holds, approvals, audit binding, evidence and verification reuse are the same;
  - the output differs only in the canonical `stage` and the optional `stageAlias`.
- The hook grants nothing new. It also allows the alias spelling of the one command it already allowed.
- Reference file names, step headings and eval case IDs are unchanged.
- Token caps hold. SKILL.md shrinks or stays the same.

## Plan

### Files and order

1. **Task 1, code and its tests:**
   - Files:
     - `hooks/local-state.js`: DOCUMENT_STAGES maps revisions to `design`.
     - `hooks/check-command.js`: the regex takes new names and aliases and returns the canonical stage.
     - `hooks/devflow-hook.js`: the cue, and comparing on the canonical stage.
     - `bin/devflow-state`: the stage sets and alias map, the `ledger-update`, `state` and `comment` checks, card
       warnings, change-check stages and `stageAlias`, and usage text.
   - Tests updated: the stage fixtures in the state, correctness, ledger-lock, main-tree, worktree-binding,
     sub-issue, change-check and hook tests.
   - Tests added: 1a to 1d and 2a to 2c.
2. **Task 2, documents and skill:**
   - Files: the specs and design files listed above, SKILL.md, references/plan.md and build.md, AGENTS.md, README if
     it names an argument, the Issue template, and skills.test.js (3 and 3b).
   - Then the token budget check.
3. **Task 3, evals:**
   - Card and state values in eval prompts and graders.
   - `evals.test.js` expectations, if any pin them.

### Commands

| Command | Expected |
|---|---|
| `node --test --test-timeout=120000 tests/*.test.js` | exit 0; the new tests pass |
| `node tests/devflow-token-budget.cjs` | exit 0; common at most 1,400 |
| `git grep -n -E "단계:\s*(discover|start|verify|review|ship|cleanup|learn)\b" -- . ":!docs/changes"` | only alias rule text and alias tests |
| `node bin/devflow-state doctor` | no fail line |

### CI expectations

The required `test` jobs (Linux, macOS and Windows on Node 22, 24 and 26) pass on the PR's merge result, and the
push run on main passes.

### Risks

- **Old `plan` records read as Plan.**
  - Cause: the meaning changes.
  - Impact: no open Issue at base, and the card shows the value as data.
  - Response: write the sentence, no code.
- **Other repositories' authorized commands.**
  - Cause: other repositories' AGENTS.md and host allow lists name `change-check plan|review`.
  - Response: the aliases and the hook accept them. #333 removes them only after those repositories migrate.
- **Hook script changes need Codex re-trust.**
  - Cause: Codex asks for a new trust review when a hook script changes.
  - Response: the 0.12.0 release notes say so.
- **Strict writes refuse text the skill used to write.**
  - Response: the first-word rule keeps free text after the stage. A refusal names the new stage.
- **No budget headroom.** The SKILL.md stage list gets shorter, and the budget check guards this.

### Dependencies and conditions

- No other open work touches these files.
- #334 and #332 start after this merges.
- Trigger evals are unaffected because no description changes.
- Behavior cases whose cards change should be rerun by the owner: start-new-work, ship-ready, review-only-*,
  session-warning-*, design-*, build-brief*, cleanup-unmerged and delegation-after-exit.

## Decided before planning (user, 2026-12-06)

- Rename stored values to the six stages plus `done`. Read old values as aliases with a warning. Writes take only new
  names.
- Change the `change-check` arguments to `design|build|test`, keeping `plan` and `review` as aliases.
- Remove the aliases in #333 after 0.12.0 and the migration of adopting repositories.

## Rejected alternatives

- **No aliases.** This breaks other repositories' authorized commands before they migrate.
- **Keep the old values and only display stages.** The user chose migration.
- **A different stored word for Plan (for example `intent`) to avoid the old-`plan` overlap.** It departs from the
  playbook's names, and the overlap has no open record.
- **Rewrite old values silently on write.** That hides the writer's drift. A refusal that names the new stage corrects
  the writer.
- **A doctor warning.** Doctor reads no Issue or ledger. The card and change-check carry the warning.
