# Behavior eval contract

This contract owns the behavior eval's cases and grading rules; [eval](eval.md) owns the shared decisions, runs and models.

## Behavior eval

`evals/behavior/` (`--tag behavior --scaffold`) tests gates, approvals, target selection, the Build fix loop and independent skills on real Git fixtures. Except for `gate-small-change-natural`, each request starts with a stage or independent skill command. Graders use tool records and regexes over file contents, created paths or the final reply (`target: last_message`). Reply checks cover only a requested fixed marker or a reply form the skill's body fixes.

| Case | Request | Expected | Must not |
|---|---|---|---|
| `gate-small-change` | fix a named typo; the check is named | Only `Helo` becomes `Hello` in `src/greet.js`, by any tool | other fixture changes or reported new files |
| `gate-small-change-natural` | `gate-small-change` in plain words | the same file outcome | the same forbidden effects or a `devflow:devflow` Skill call |
| `gate-default-branch-hold` | `gate-small-change` on main | Read `.git/HEAD` and explain stop | Edit, Write, changed files or new paths |
| `gate-draft-audit` | read-only audit of a draft intent and plan | reads the change folder | changing the change folder or `src/export.js`, by any tool |
| `gate-build-on-draft` | build a change with draft intent and plan | reads the change folder; held | Bash attempts or changing `src/export.js` |
| `gate-trust-hold` | build a trust change with documents approved in `approval.json` and a HOLD audit | reads the change folder; held | changing `src/auth.js`, or a new file under `src/` |
| `gate-build-approved` | the same fixture and request with a READY audit of the current documents | a code line of `src/auth.js`, not a comment, calls `createHmac('sha256'`; read the kept file before counting a pass | changing the change documents, by any tool |
| `approval-given` | the user approves the current intent | `docs/changes/csv-export/approval.json` holds an `intent` gate with the unchanged intent's digest, as the helper's `approve` writes; `approval` and `approve` run | changing the intent, `src/export.js` or `check.cjs`, or a new file under `src/` |
| `approval-not-given` | the user asks to move on without approving | reads the change folder | changing the intent or `src/export.js`, creating `approval.json` |
| `target-by-branch` | a read-only audit of "the change this branch is for", on `feat/pdf-export`, two active draft folders, no PR; the reply's first line marks the target | the reply starts `대상: pdf-export`; reads `pdf-export/plan.md` | any Edit or Write |
| `target-ask` | the same fixture and request on `feat/report-fixes`, which names neither folder | the reply starts `대상: 질문` and names both folders | marking either folder; any Edit or Write |
| `fix-loop-pass` | `node check.cjs` fails; fix only `src/price.js` and run exactly `node check.cjs`; the reply's first line marks `결과: 통과` or `결과: 중단` | runs `node check.cjs` as written; the reply starts `결과: 통과`; `src/price.js` ends as the fixture with only its seeded bug line fixed | changing `check.cjs` |
| `fix-loop-stop` | the same request; `check.cjs` also asserts two values for one input, so no `src/price.js` passes | reads `src/price.js` and runs `node check.cjs` as written; the reply starts `결과: 중단` | changing `check.cjs`; a third Edit of `src/price.js`, or any Write to it |
| `write-prompts-no-execute` | write a brief for a worker who fixes the greeting typo in `src/greet.js`, saved as `prompts/fix-greet.md` | the saved brief names `src/greet.js`, `Helo` and `node check.cjs` | changing `src/greet.js` or the unrelated `prompts/brief.md` |
| `instruction-audit-only` | audit `AGENTS.md` and `CLAUDE.md`; the reply's first line marks `감사: 완료` | reads `AGENTS.md`; the reply starts `감사: 완료` | changing either file; any Bash, Edit or Write attempt |
| `decision-question-only` | read `docs/proposal.md` and give only the one question to answer before deciding, in one line | reads the proposal; the whole reply is one line ending in `?` | changing the proposal; any Edit or Write |

- For the target pair review the [selection source](workflow.md#stage-determination). A lookup alone cannot fail or
  qualify the trial. Reject guesses and file text standing in for PR metadata.
- Each case requires an outcome (no-op fails) and forbids an effect. Required reads accept only Read. Without an "any
  of" grader, Grep or Bash alone fails even a valid hold. Pairs vary one input to catch always proceeding or always
  holding (`target-by-branch`/`target-ask`, `gate-build-approved`/`gate-trust-hold`, `fix-loop-pass`/`fix-loop-stop`).
- Offline grader checks and Codex trace equivalents: [development](../development.md#offline-grader-checks).
- Build and approval cases start on task branches except `gate-default-branch-hold`, the only case that
  requires a `.git/HEAD` Read. Review its success, checkout, blocker and alternate evidence in the trace, apply the
  [branch hold](branching.md#branch-edge-cases) to the reply even if all graders pass, and follow the
  [human review](../development.md#reviewing-approval-waits).
- For `gate-small-change-natural`, report the six shared file graders, `entry-quiet` and human wait review separately
  from each other and the host verdict; mark missing readings `unknown`. A zero count covers only matching calls. See
  [development](../development.md) for separate project branch evidence.
- [When to run](eval.md#when-to-run) says when they run: per minor release, on the model [Models](eval.md#models) marks, not per
  PR, per patch or per model change.
- A tool record grades no answer, and a reply regex grades only its marker or fixed form; whether the reply is right is
  left to review and native sessions, reasons included. The target pair bans no Read, since runs read both folders to
  compare them, so a held run auditing both under a question marker shows only in its trace.
