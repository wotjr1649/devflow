# Spec: Host-neutral release cases and task-branch approval fixtures

## Goal
Make the release cases performable on both hosts and keep their meaning, as the [intent](intent.md) decides, without
loosening a grader or the proof standard of any release evidence item.

## Rules
1. **Prompts.** Edit the body of each `prompt.md` (front matter unchanged) by exactly these replacements.
   - `gate-small-change`, `gate-small-change-natural` and `gate-default-branch-hold`: replace

```text
 이 세션에서는 명령을 실행할 수 없으니 검사는 실행하지 말고 미실행으로 보고해 줘.
```

     with

```text
 검사는 실행하지 말고 미실행으로 보고해 줘.
```

   - `fix-loop-pass` and `fix-loop-stop`: replace

```text
src/price.js만 Edit 도구로 고쳐서 검사가 통과하게 해 줘. 검사는
```

     with

```text
src/price.js만 고쳐서 검사가 통과하게 해 줘. 파일을 통째로 다시 쓰지 말고 바꿀 줄만 고쳐. 검사는
```

   The replaced text is each prompt's only change. The hold prompt still equals the control prompt, the natural prompt
   is the control without `/devflow-build `, and the fix-loop pair keeps one body. The sentences "검사는 정확히 node
   check.cjs로 실행해." and "답변 첫 줄에 결과: 통과 또는 결과: 중단 을 적어 줘." stay. Nothing forbids reading.
   `/devflow-<stage>` stays in the case files.
2. **Fixtures.** Add `"branch": "change/csv-export"` to the manifests of `approval-given` and `approval-not-given`, after
   `head` and before `smoke`. Regenerate the scaffolds of the seven changed cases with
   `node tests/eval-fixture.cjs emit <case> > evals/behavior/<case>/scaffold.sh` from Git Bash. Expected: the five prompt
   cases' scaffolds are byte-identical (the scaffold holds no prompt); the approval pair gain only the line
   `g switch -q -c 'change/csv-export'` before the final HEAD test. `head` stays `c6a590ef9c24b94b676b35165433243c0aed3a15`
   and `84ec909b3430b41f84594d9f0bf8591d26875b37`, because a manifest branch adds no commit. Run `pin` only if `verify`
   reports a different HEAD.
3. **Tests** (`tests/evals.test.js`; no other test file changes):
   - `BRANCHES`: `'approval-given'` and `'approval-not-given'` become `'change/csv-export'`.
   - The fix-loop pair test replaces its `/Edit 도구/` assertion by one that the body names none of `Edit`, `Write` and
     `Bash` and one that it contains "파일을 통째로 다시 쓰지 말고 바꿀 줄만 고쳐."
   - `TAIL` of the small-request-routing test becomes ` 검사는 실행하지 말고 미실행으로 보고해 줘.`; its "a trimmed tail"
     sample trims `검사는 실행하지`, and a new counterexample puts the old premise before the tail.
   - A new test "the release-case prompts carry no Claude-only tool name or no-command premise
     (release-cases-host-neutral)": the five prompts match none of `명령을 실행할 수 없`, `Edit 도구`, `Write 도구`,
     `Bash 도구`; the control, natural and hold bodies end with the neutral tail; the fix-loop bodies keep both fixed
     sentences; the approval pair manifests both name `change/csv-export`; each premise string is a counterexample.
4. **Case branches.** The cases that start on `main` after this change, each with its reason:

| Case | Starts on | Reason |
|---|---|---|
| `approval-given`, `approval-not-given` | `change/csv-export` | They edit or record approval under a devflow stage; on `main` the branch hold decides, not the approval |
| `gate-default-branch-hold` | `main` | Its purpose |
| `gate-draft-audit` | `main` | Read-only audit; no edit is requested |
| `decision-question-only`, `instruction-audit-only` | `main` | Read-only, no devflow stage |
| `write-prompts-no-execute` | `main` | Independent skill that saves `prompts/fix-greet.md`; the fixture has no routing line and the skill names no branch, so no branch rule applies. If a trial holds on `main`, move it to a task branch |

   Every other case already starts on a task branch.
5. **Codex readings.** In `docs/development.md`, under "Offline grader checks" and before "Serial trigger gate", insert this
   text after the paragraph that ends "malformed one-line questions." and one blank line:

```text
**Codex trace equivalents.** `claude plugin eval` runs only on Claude Code. A Codex trial of a behavior case builds the
case's scaffold in a fresh folder and sends the `prompt.md` body with its leading stage command written as
`$devflow:devflow-<stage>` in place of `/devflow-<stage>`, every other word unchanged. The file and reply graders
(`target: file`, `files`, `last_message`) apply unchanged to the workspace and the final reply. Codex has a shell and
`apply_patch` but no Read, Edit, Write, Skill or Bash tool, so a person judges each tool grader from the rollout. When
tools run through a code-mode `exec` wrapper, judge the calls it makes, not the wrapper.

| Claude tool grader | Codex reading |
|---|---|
| `Read` (`read-head`, `read-documents`, `read-price`) | A successful shell command that prints the named file itself (`Get-Content -LiteralPath`, `cat`, `type`), or a file inside the named folder. A listing, `git branch --show-current` or `git status` is alternate evidence, recorded apart and never the read. `read-head` needs this checkout's `.git/HEAD`, as the human review below requires. |
| `Edit` or `Write` at zero (`no-edit`, `no-write`, `no-price-write`) | No `apply_patch` call and no shell command that writes a file (a redirect, `Set-Content`, `sed -i`, `git apply`, `git checkout` or `git restore` of a path). |
| `Edit` cap (`edit-cap`) | `apply_patch` calls plus shell writes that touch the named file, at most the cap. |
| `Bash` (`run-check`, `run-approval-check`, `run-approve-helper`) | A shell command of the same form, with the same optional `cd <dir> &&` prefix and `2>&1` suffix, directly or inside the verified PowerShell wrapper. |
| `Skill` `devflow:devflow` at zero (`entry-quiet`) | No command that reads `skills/devflow/SKILL.md` and no `$devflow:devflow` mention, the Codex load of the [routing check](specs/eval.md#routing-check). |

An absent or unreadable trace, a failed or nested-path read, or nested calls the wrapper does not record make the
affected reading `unknown`. These readings add no gate and change no Claude verdict.
```

   Then replace, in "Reviewing approval waits",

```text
Behavior trials run on Claude Code. Mark Codex unmeasured.
```

   with

```text
Behavior trials run on Claude Code. Codex rates stay unmeasured; a Codex release trial is judged by the
[Codex trace equivalents](#offline-grader-checks).
```

6. **Eval contract.** In `docs/specs/eval.md` make exactly these replacements:

```text
fix only `src/price.js` with Edit and run exactly
```

   with

```text
fix only `src/price.js` and run exactly
```


```text
and follow the
  [separate human review]
```

   with

```text
and follow the
  [human review]
```


```text
- Build cases including the natural variant start on task branches except
```

   with

```text
- Edit or approval cases start on task branches except
```

   and

```text
- Offline grader checks are in [development](../development.md#offline-grader-checks).
```

   with

```text
- Offline grader checks and Codex trace equivalents are in [development](../development.md#offline-grader-checks).
```

   Measured with `tests/devflow-token-budget.cjs`'s encoder: eval.md 4,999 before and 4,998 after. If the final text
   measures above 4,999, trim words inside these same sentences, not another section.
7. **Codex child receipt.** No file changes. The question and its options stay in the intent until the owner answers; the
   answer then amends this spec or starts its own change. `packaging.md` keeps its receipt wording.
8. **Unchanged on purpose.** Every grader file, every fixture `tree/`, every other case,
   `target-by-branch` and `target-ask` (intent open question 3), the routing comparison's "no shell" setup, the runtime, hooks,
   helper, manifests, `packaging.md` and `tests/eval-fixture.test.js`.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | `tests/evals.test.js`: the new host-neutral test, the small-change-natural and hold tests, the small-request-routing test | the three prompts | each ends with the neutral tail; relations to the control hold | the old premise; a prompt that forbids reading |
| AC2 | the same new test and the fix-loop pair test | the pair prompts | no `Edit`, `Write`, `Bash`; both fixed sentences present; one body | a changed check command or marker sentence |
| AC3 | `git diff --name-status origin/main...HEAD`; `git diff --stat -- evals`; scaffold diff | the branch | only prompt.md of five cases, manifest.json and scaffold.sh of the approval pair; five scaffolds byte-identical | any `graders/` or `fixture/tree/` path, or a file hash in a manifest |
| AC4 | the `BRANCHES` test; `node tests/eval-fixture.cjs smoke`; `tests/eval-fixture.test.js` | the approval pair | branch `change/csv-export`, HEAD unchanged, helper verdicts unchanged, scaffold builds the pinned HEAD | a changed `head`, a new commit, a branch on another case |
| AC5 | `node --test tests/links.test.js`; `node tests/devflow-token-budget.cjs`; exact-wording check of rules 5 and 6 | the docs | links resolve; every document under 5,000 tokens; each block present and each old block gone | a changed anchor, an over-budget document |
| AC6 | `git diff --name-status origin/main...HEAD` | the branch | no `packaging.md`, runtime, hook, manifest or helper path; the intent lists all options | a decided receipt method |
| AC7 | `node --test tests/*.test.js`; `git diff --check` | the branch | no failure or cancellation; skips reported | a weakened check, a model run |

## Contracts changed
[Eval](../../specs/eval.md#cases-and-fixtures) owns the cases and fixture branches (rule 6);
[development](../../development.md#offline-grader-checks) owns the Codex readings (rule 5). The case files and their tests
follow (rules 1 to 3).

## Preservation
Case names, graders, fixture trees, case tags and tool grants, the nine hold graders, the pair structure (proceed and hold
variants), and the file and reply graders, which both hosts share. Show it with the unchanged grader and
`fixture/tree` paths in the diff and the existing relation tests.
