# Spec: Read files with the Read tool in the shell harness

## Goal
The harness guard stops allowing `cat`, so read graders and the #525 base runs judge the same behavior ([intent](intent.md)).

## Rules
1. **Guard.** `evals/shell/guard.cjs` drops `cat` from the allowed Bash forms. A segment starting with `cat` is denied with reason `command`, like any other unlisted command. `ls` keeps its options (`-l`, `-a`, `-la`, `-al`, `-R`, `-1`) and may still name paths under `.git`, since it only lists. Every other rule of rule 4 of the archived shell-harness spec stays as it is.
2. **Comments.** The guard's header comment names `docs/development.md` (Shell harness) as the current list of allowed forms, beside the archived spec, and the path-operand comment says only `ls` may name paths under `.git`.
3. **Docs.** The guard bullet of `docs/development.md` Shell harness drops "and `cat` with `-n`" and says the paths of `ls` only list, so they may lie under `.git`.
4. **Tests.** `tests/shell-harness.test.js` moves every allowed command that uses `cat` to the denied list and keeps an allowed equivalent with `ls` for each chain shape (`cd sub && ls`, `git status && ls; ls`, an `ls` under `.git`). It keeps every existing denial and, for each denial that uses `cat` to exercise another rule (`cd` placement, separators, chaining, path checks), adds the same command with `ls` in place of `cat`, so that the denial still fails for its original rule and not only for `cat`.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | guard decision table | `cat a.txt`, `cat -n a.txt`, `cat .git/HEAD`, `cd sub && cat b.txt`, `git status && ls; cat a.txt` | deny | any `cat` form allowed; an `ls` or other earlier allowed form denied |
| AC2 | review, grep | development.md, guard comments | no `cat` in the allowed list or a guard comment; header names the docs section | |
| AC1 | guard decision table | each `cat` denial of another rule rewritten with `ls` (`cd missing && ls`, `ls; cd sub && ls`, `cd sub && cd docs && ls`, `ls a.txt; rm a.txt`, `ls ../x`) | deny | the `ls` variant allowed |
| AC3 | `node --test tests/*.test.js` | head | pass | a weakened check |

## Contracts changed
`docs/development.md` (Shell harness, the guard's allowed forms).

## Preservation
All other guard forms, the runner, graders and cases. Shown by the unchanged rest of the decision table.
