# Spec: remove the old stage aliases (#333)

## Goal
The pre-#331 stage names and the old `change-check` arguments stop being read as aliases: they are refused or shown as
unknown like any other value, and the conversion code, warnings and their descriptions go. The Issue body (#333) owns
the intent and acceptance criteria; the [plan](plan.md) owns files, order and proof.

## Rules

### R1. Stored stage values (`bin/devflow-state`)
`OLD_STAGES` and every read of it go. The stored names stay `plan`, `design`, `build`, `test`, `deploy`,
`maintain` and `done`.
- `state`, `create` with a state block, and a checkpoint head refuse any other first word with the existing message
  for an unknown value, for example `refused: 단계 starts with one of plan, design, build, test, deploy, maintain, done;
  got "review"`.
- `ledger-update` refuses any other `stage` with `stage is one of plan, design, build, test, deploy, maintain, done`.
- The card shows any other stored value as unknown: `Stage: unknown (stored as review)` and `Ledger stage: unknown
  (stored as ship)`. Its recheck line names only a stored stage, so an unknown value adds none.
- doctor warns `stages: i<n> ledger stage: unknown (stored as <value>)`; with none, `ok stages: no Issue ledger holds an
  unknown stage (<n> read)`.
- A ledger holding an unknown stage stays readable, its other keys still update, and a new `stage` repairs it.

### R2. `change-check` arguments
`CHANGE_STAGE_ALIASES` goes. `change-check plan` and `change-check review` print the usage and exit 2, as any other
unknown stage does. No result carries `stageAlias`. `DOCUMENT_STAGES` (which stage checks an intent, spec or plan
revision) is not an alias and stays.

### R3. Revision hook
During an assigned document revision, the PreToolUse hook allows only the canonical spelling of the one stage check it
permits. The Windows wrapper recognizes `change-check (design|build|test)` only.

### R4. Documents
- `docs/specs/lifecycle.md` Stages: the alias sentences become "Any other value is refused on write and shown as
  unknown by the card and doctor." The old-checkpoint, close and old-`plan` sentences stay.
- `docs/specs/issues.md` Stage values: "refuse old or unknown names" becomes "refuse other names", and the card
  sentence becomes "The card shows another stored value as unknown (`Stage: unknown (stored as <value>)`)."
- `docs/specs/ledger.md`: "an old name is refused naming its stage" goes, and "an old or unknown stage" becomes "an
  unknown stage".
- `docs/specs/assigned-changes.md`: the "Until #333 ..." sentence goes.
- `docs/specs/repository.md` doctor `stages`: "whose `stage` is an old or unknown name, naming its stage and the
  rewrite" becomes "whose `stage` is not a stored stage name, naming the stored value".
- `docs/design/current-decisions.md`: "the old values are read as aliases until #333, because other repositories'
  records and authorized commands still name them" becomes "#333 removed the read aliases for the old values once no
  open record or authorized command named them".
- Code and test comments that say "until #333" go or are rewritten.

### R5. Release note line
For the next release notes draft (Korean, local only) and the closing checkpoint: "호환 중단: 옛 단계 값(discover,
start, verify, review, ship, cleanup, learn)과 `change-check`의 `plan`·`review` 인자를 더 이상 받지 않는다. 남은 기록은
새 이름으로 다시 쓴다."

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Old values are refused on write | `tests/devflow-state.test.js` | `state` with `- 단계: review`, a checkpoint head `ship`, `ledger-update` `{stage:"verify"}` | the unknown-value refusal, no "old stage name" text | write the record |
| Old stored values read as unknown | `tests/devflow-state.test.js`, `tests/devflow-doctor.test.js`, `tests/devflow-main-tree.test.js` | a card and doctor over `review`/`ship`/`learn` | `unknown (stored as …)`, no recheck line | name a stage for the old value |
| Old `change-check` arguments are refused | `tests/devflow-change-check.test.js` | `change-check plan`, `change-check review` | usage, exit 2 | return `stageAlias` |
| The revision hook allows only the canonical check | `tests/devflow-hook.test.js` | the alias spelling, direct and in the Windows wrapper | deny | deny the canonical spelling |
| No alias code, warning or description remains | `tests/skills.test.js` (new) | `bin/`, `hooks/`, `docs/specs`, `docs/design` | no `OLD_STAGES`, `CHANGE_STAGE_ALIASES`, `stageAlias`, "until #333" or "old stage name" | match history in `docs/changes/` |
| Budgets and the rest hold | full suite, `node tests/devflow-token-budget.cjs` | the repository | no failures | weaken a check |

## Contracts changed
- `docs/specs/lifecycle.md`, `issues.md`, `ledger.md`, `assigned-changes.md`, `repository.md`: R4.
- `docs/design/current-decisions.md`: the #333 removal.

## Preservation
New stage names behave as before; an old `plan` record still reads as Plan; old checkpoints stay history; close keeps
its exact `- 단계: done` rule; `DOCUMENT_STAGES` and revision targets are unchanged.
