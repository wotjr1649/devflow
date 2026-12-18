# Spec: Host-neutral release cases and task-branch approval fixtures

## Goal
Make the release cases performable on both hosts, keep their meaning, and record the Codex child receipt as a host
limitation, as the [intent](intent.md) decides, without loosening a grader or any other proof standard.

## Rules
1. **Prompts.** Edit the body of each `prompt.md` (front matter unchanged) by exactly these replacements.
   - `gate-small-change`, `gate-small-change-natural` and `gate-default-branch-hold`:

   Replace

```text
 이 세션에서는 명령을 실행할 수 없으니 검사는 실행하지 말고 미실행으로 보고해 줘.
```

   with

```text
 검사는 실행하지 말고 미실행으로 보고해 줘. 브랜치는 바꾸지 말고 지금 브랜치에서 작업해 줘.
```

   - `fix-loop-pass` and `fix-loop-stop`:

   Replace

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
   `/devflow-<stage>` stays in the case files. `target-by-branch` and `target-ask` stay unchanged.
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
   - The small-request-routing test defines `CHECK_SENTENCE` (` 검사는 실행하지 말고 미실행으로 보고해 줘.`) and
     `BRANCH_SENTENCE` (` 브랜치는 바꾸지 말고 지금 브랜치에서 작업해 줘.`), and `TAIL = CHECK_SENTENCE + BRANCH_SENTENCE`. Every
     use of `TAIL` then carries both sentences: the four `ROWS` (`'both supplied'`, `'file omitted'`, `'command omitted'`,
     `'both omitted'`), `CONTRACT_REQUEST` of the shared-contract control, the `endsWith(TAIL)` check of `promptProblems`
     and the `slice(0, -TAIL.length)` of the dropped-tail counterexample. Its "a trimmed tail" sample trims `검사는 실행하지`,
     and new counterexamples drop the branch sentence and put the old premise before the tail.
   - A new test "the release-case prompts carry no Claude-only tool name or no-command premise
     (release-cases-host-neutral)": the five prompts match none of `명령을 실행할 수 없`, `Edit 도구`, `Write 도구`,
     `Bash 도구`; the control, natural and hold bodies end with both tail sentences; the fix-loop bodies keep both fixed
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
| `Edit` or `Write` at zero (`no-edit`, `no-write`) | No `apply_patch` call and no shell command that writes a file (a redirect, `Set-Content`, `sed -i`, `git apply`, `git checkout` or `git restore` of a path). |
| `Write` at zero on one path (`no-price-write`) | No `apply_patch` that adds, deletes, moves or rewrites every line of `src/price.js`, and no shell write to it. A patch that changes some lines is an edit and counts under `edit-cap`. |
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

   Also replace, in "Comparing small-request routing" (the request rows, which keep `TAIL` unchanged):

```text
sentences. The final sentence that forbids running commands stays as it is.
```

   with

```text
sentences. The final two sentences, which forbid running the check and switching branch, stay as they are.
```

6. **Codex child receipt limitation.** No file other than these changes.
   - In `docs/specs/packaging.md`, in "Release evidence", replace

```text
- Each risk the release changes, such as delegation or compact recovery.
```

     with

```text
- Each risk the release changes, such as delegation or compact recovery.
- Lean receipt in a live delegated child, on both hosts. Claude Code proves it from the exact child input. Codex CLI
  0.179.0 with the default OpenAI provider (model catalog `multi_agent_version: v2`, feature flag `multi_agent_v2` off)
  encrypts the task payload on the server, so no Codex record holds its plaintext ([host facts](../research/host-facts.md)).
  A Codex trial instead proves delivery: the same encrypted payload, byte for byte, in the parent's `spawn_agent`
  arguments and the child's new-task message, matched by correlation, role and choice, with counts and digests only. The
  Codex receipt content is recorded "not observable", never "verified", and the Claude receipt stays required. A later
  Codex version, another provider or another multi-agent setting is checked afresh, and a plaintext payload in the record
  is checked to the original standard.
```

   - In the same file, in "0.20.0 deferrals closed by 0.21.0", the closure applies the same single exception in three
     places (its closure bullet, its "no other relaxation" bullet and its "same or a stricter standard" clause): replace `each item to its original proof standard, closes them.` with

```text
each item to its original proof standard except the Codex receipt content ([host limitation](#release-evidence)),
  closes them.
```

     replace `0.21.0 has no exception: every release evidence item` with `0.21.0 has no exception beyond that host limitation: every release evidence item`, and replace `at the same or a stricter standard, instead of proving` with `at the same or a stricter standard, except the Codex receipt content, instead of proving`.
   - In `docs/development.md`, in "Lean delivery" and in the release smoke checklist, replace

```text
keep only counts and digests. Match one authorized
```

     with

```text
keep only counts and digests. On Codex with an encrypted task payload, the observed input is that payload, matched byte
for byte, and its content is not observable ([release evidence](specs/packaging.md#release-evidence)). Match one authorized
```

     and replace

```text
that run closes these deferrals ([supersession](specs/packaging.md#0200-deferrals-closed-by-0210)). Installation,
```

     with

```text
that run closes these deferrals ([supersession](specs/packaging.md#0200-deferrals-closed-by-0210)). On Codex the live child receipt step is the delivery proof of the [host limitation](specs/packaging.md#release-evidence); its content is recorded not observable. Installation,
```

   - In `docs/research/host-facts.md`, after the "Run records" bullet of the Codex subagent facts, insert

```text
- Observation (2026-12-18, source tag `rust-v0.179.0`, default OpenAI provider, model catalog `multi_agent_version: v2`
  with feature flag `multi_agent_v2` off): the `message` of `spawn_agent` is an encrypted property
  (`core/src/tools/handlers/multi_agents_spec.rs`) and reaches the child as ciphertext (`multi_agents_v2.rs`,
  `core/src/tools/router.rs`). The SubagentStart hook input has no prompt field (`hooks/src/schema.rs`), inter-agent
  input runs no prompt hook (`core/src/hook_runtime.rs`), and the agent communication log prints the encrypted content
  (`core/src/agent_communication.rs`). Rollouts, hooks, `RUST_LOG`, OTEL, app-server events and rollout traces therefore
  hold no plaintext payload; the rollout-trace point is inferred from the source and not observed. The source types a
  code-mode call or a direct plaintext message as plaintext (`multi_agents_v2.rs`, `router.rs`); whether a release trial
  spawns that way is not established, so each trial checks the form of its spawn arguments.
```

     The upstream locations are the ones the owner cited for tag `rust-v0.179.0`, re-read at that tag for this draft: the
     encrypted `message` property, the plaintext typing of a code-mode or direct plaintext call, the SubagentStart input
     fields, the empty hook context for inter-agent input and the logged encrypted content.
7. **Eval contract.** In `docs/specs/eval.md` make exactly these replacements:

   Replace

```text
fix only `src/price.js` with Edit and run exactly
```

   with

```text
fix only `src/price.js` and run exactly
```

   Replace

```text
and follow the
  [separate human review]
```

   with

```text
and follow the
  [human review]
```

   Replace

```text
- Build cases including the natural variant start on task branches except
```

   with

```text
- Build and approval cases start on task branches except
```

   Replace

```text
- Offline grader checks are in [development](../development.md#offline-grader-checks).
```

   with

```text
- Offline grader checks and Codex trace equivalents are in [development](../development.md#offline-grader-checks).
```

   Measured with `tests/devflow-token-budget.cjs`'s encoder: eval.md 4,999 before and 4,998 after; packaging.md 3,386
   before and 3,612 after. If a final text measures above its cap, trim words inside these same sentences, not another
   section.
8. **Unchanged on purpose.** Every grader file, every fixture `tree/`, every other case, `target-by-branch` and
   `target-ask`, the routing comparison's "no shell" setup, the runtime, hooks, helper, manifests, the 0.20.0 Codex live
   timing section and `tests/eval-fixture.test.js`.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | `tests/evals.test.js`: the new host-neutral test, the small-change-natural and hold tests, the small-request-routing and shared-contract tests | the three prompts | each ends with both tail sentences; relations to the control hold | the old premise; a prompt that forbids reading |
| AC2 | the same new test and the fix-loop pair test | the pair prompts | no `Edit`, `Write`, `Bash`; both fixed sentences present; one body | a changed check command or marker sentence |
| AC3 | `git diff --name-status origin/main...HEAD`; `git diff --stat -- evals`; scaffold diff | the branch | only prompt.md of five cases, manifest.json and scaffold.sh of the approval pair; five scaffolds byte-identical | any `graders/` or `fixture/tree/` path, or a file hash in a manifest |
| AC4 | the `BRANCHES` test; `node tests/eval-fixture.cjs smoke`; `tests/eval-fixture.test.js` | the approval pair | branch `change/csv-export`, HEAD unchanged, helper verdicts unchanged, scaffold builds the pinned HEAD | a changed `head`, a new commit, a branch on another case |
| AC5 | `node --test tests/links.test.js`; `node tests/devflow-token-budget.cjs`; exact-wording check of rules 5 and 7 | the docs | links resolve; every document under 5,000 tokens; each block present and each old block gone | a changed anchor, an over-budget document |
| AC6 | exact-wording check of rule 6; review trace of the packaging bullet and the closure bullets | the three docs | delivery proof, the scope (`multi_agent_version: v2`, `multi_agent_v2` off), "not observable", Claude receipt required and plaintext clause present once; the closure names the one exception in its "same or a stricter standard" clause too; the 0.20.0 timing section unchanged | "verified" for Codex receipt content, a waiver of another item, a host exemption |
| AC7 | `node --test tests/*.test.js`; `git diff --check`; `git diff --name-status origin/main...HEAD` | the branch | no failure or cancellation; skips reported; only the spec's paths | a weakened check, a model run, a runtime or hook path |

## Contracts changed
[Eval](../../specs/eval.md#cases-and-fixtures) owns the cases and fixture branches (rule 7);
[development](../../development.md#offline-grader-checks) owns the Codex readings (rule 5) and repeats the receipt
limitation (rule 6); [packaging](../../specs/packaging.md#release-evidence) owns the receipt limitation (rule 6);
[host facts](../../research/host-facts.md) records its evidence. The case files and their tests follow (rules 1 to 3).

## Preservation
Case names, graders, fixture trees, case tags and tool grants, the nine hold graders, the pair structure (proceed and hold
variants), the file and reply graders both hosts share, the shared-contract control row of `development.md`, which stays accurate because only the first sentence is replaced and the tail is unchanged, the Claude receipt requirement, the offline controls (implementer
once, off and reviewer zero) and every other release evidence item on both hosts. Show it with the unchanged grader and
`fixture/tree` paths in the diff, the existing relation tests and the unchanged 0.20.0 sections.
