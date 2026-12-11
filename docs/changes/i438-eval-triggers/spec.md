# Spec: Run paid evals on defined triggers and keep their raw results outside the work tree

## Goal

One trigger table in `docs/specs/eval.md` decides which paid evals a change runs, and raw results leave the work tree
([intent](intent.md)).

## Rules

1. `eval.md` gets a section `## When to run` before `## Paid runs`, holding this table. It replaces the three
   per-eval lists: the trigger eval's "Worth running when", the routing check's "Run it when" and "Run it again when",
   and the behavior eval's "Worth running when". Each of those sections links to `#when-to-run` instead.

   | Change | Paid evals | Left open when skipped |
   |---|---|---|
   | Docs, tests, version or packaging only; or wording in the entry or a stage file that keeps every rule | None; the review says why the wording keeps every rule | Model and host drift since the last run |
   | Helper internals with the same commands, output and verdicts | None; the helper's tests cover it | Host calls the tests do not model; a changed output or verdict is the next row |
   | The meaning of the entry body, a stage file, the gate, the approval rule or the helper's `approval` output or verdicts | Behavior: all seven cases, proceed and hold together | Skill selection; an `env-shell` case a host cannot run (it needs an OS sandbox) is reported unrun |
   | An independent skill's invocation frontmatter, or a skill added, removed or renamed | That skill's trigger cases and the boundary cases that name it | Requests far from those cases that the changed skill could take |
   | The routing line, the entry's invocation frontmatter, the routing requests, or the default model | The full trigger eval and the routing check on the Claude Code models in use; on a model change, the behavior cases too | Codex routing unless it runs; requests that depend on project state, which trigger cases in an empty directory understate |
   | Eval cases (prompts, case metadata, fixtures, graders) or runners | The free fixture and grader tests first, then the changed cases, a behavior case with its proceed or hold pair | Cases that did not change |
   | A release | None when evidence still valid for every changed runtime file exists; otherwise the rows its unmeasured changes match | Unrun cases, listed as release limitations |

2. A run counts as evidence for a later change only while the tested runtime files, cases, host version and model
   still match; a version number alone proves nothing.
3. The table never authorizes spending: every paid run keeps the owner's approval of the run and its ceiling.
4. Raw results stay in a directory outside the work tree that the operator names, for example
   `../<repository>-evidence/`, because `delegation-check` hashes every file in the work tree, ignored ones included.
   `eval.md` states this where it now names `artifacts/`; the commands in `development.md` write there. `workflow.md`'s
   raw-log rule points devflow's own eval results to this rule; a project's `artifacts/` convention stays.
5. `development.md` keeps commands, preconditions and the sizing example, and links to `eval.md#when-to-run` for the
   selection instead of restating it.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| One table, linked from the eval sections | `tests/evals.test.js` "paid eval selection lives in one table" | `docs/specs/eval.md` | one `## When to run` heading with the seven rows; no "Worth running when" or "Run it when"; trigger, routing and behavior sections link `#when-to-run` | a second selection list |
| Development guide does not restate it | same test | `docs/development.md` | links `specs/eval.md#when-to-run`; its eval section has no sentence that runs an eval on a kind of change | a selection rule of its own; the test's own counterexample, an added "Run the full trigger eval whenever ..." sentence, passing |
| Raw results outside the work tree | same test | both files | no `artifacts/` in either file; `$evidence` is set to a path starting with `../` and every `--json` and `--out` uses it | an output path inside the work tree; the counterexample `$evidence = './eval-results'` passing |
| Links resolve | `tests/links.test.js` | all Markdown | every anchor resolves | broken anchors |
| Suite passes | CI | the PR | 9 jobs pass | weakened tests |

## Contracts changed

- `docs/specs/eval.md`: the trigger table, the evidence-reuse rule, raw results outside the work tree.
- `docs/development.md`: links to the table; output paths outside the work tree.
- `docs/specs/workflow.md`: its raw-log rule points devflow's own eval results to `eval.md`.
- `docs/design/current-decisions.md`: the Evals and rejected-alternatives text links the table.

## Preservation

- Paid runs keep the owner's approval and ceiling (`## Paid runs` unchanged).
- Case lists, graders, thresholds, fixtures and the routing runner are unchanged; `tests/evals.test.js` and
  `tests/eval-fixture.test.js` pass as before.
- `repository.md` keeps `artifacts/` for project evidence.
