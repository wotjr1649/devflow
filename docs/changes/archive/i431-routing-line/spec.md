# Spec: Routing line as the supported path to automatic loading

## Goal

State what a project gets with and without the routing line, as measured ([intent](intent.md)).

## Rules

1. `repository.md` template: the routing line appears without the `(optional)` marker. The bullet about it reads, in
   substance: the routing line is what makes hosts load devflow for a consequential change without being asked; a
   project that leaves it out gets devflow only when the user invokes it (`/devflow` or a stage command), and the
   approval gate applies only once devflow is loaded. It links the routing check in `eval.md`.
2. `workflow.md` Session start: hosts load devflow automatically through the routing line; skill descriptions alone
   did not load it in the routing check. Routing below the eval threshold still goes to the owner.
3. README Install paragraph: tells the reader to add the routing line for automatic loading, and that without it
   devflow runs when invoked.
4. `eval.md` Routing check gains one bullet: the check was last measured on Claude Code with `claude-sonnet-5-5` and
   `claude-haiku-5-5`; Codex was not measured for the build requests. Run it again when the routing line, the entry
   description or the requests change, or when the default model changes. `--only` runs a subset; the PR names it.
5. `requests.json` adds `p-build` ("csv-export 변경을 구현해 줘."), `p-build-feature` (a build request naming the
   function, not the change) and `n-fix` (a named-file typo fix).

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Line not called optional | `tests/routing-eval.test.js` "format carries the routing line" | `repository.md`, README | the line is present; neither file says "optional routing line" or puts `(optional)` before it | drop the line |
| Subset runs | `tests/routing-eval.test.js` "--only runs the named requests…" | `--only p-build,n-nope` | exit 2, names `n-nope`, no output file | start a host |
| Requests well-formed | "every routing request has the expectation its prefix names" | `requests.json` | new ids pass | — |
| Suite | `node --test --test-timeout=120000 tests/*.test.js` | — | exit 0 | — |

## Contracts changed

`repository.md` (project AGENTS.md format), `workflow.md` (Session start), `eval.md` (Routing check), README, and the
same claim in `skills.md` (description rule), `docs/design/overview.md` (principle 5) and
`docs/design/current-decisions.md` (Routing without a session-start card).

## Preservation

The routing line's text and the arm fixtures are unchanged: "routing arms differ only by the routing line" passes.
