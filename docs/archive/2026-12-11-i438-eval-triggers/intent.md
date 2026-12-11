# Intent: Run paid evals on defined triggers and keep their raw results outside the work tree

Issue: #438

## Problem

`docs/specs/eval.md` says when each eval is "worth running" in three separate places, and `docs/development.md` repeats
the selection with its own refinements (a stage description needs no trigger case; an entry body change runs both
proceed and hold behavior cases). Neither says which changes need no paid eval, whether a release reruns evals that
already hold for its files, or what an unrun eval leaves open. So each change decides again, and the choice drifts
between spending on every change and skipping evals an approval change needs.

Raw eval results stay in ignored `artifacts/` inside the work tree. `delegation-check` hashes every file under the
work tree, ignored ones included, so these results slow every delegation: on this repository about 160 MB of old
results and drafts made `before` take about 25 s and wrote manifests of about 15 MB; moving them out took it to 21 s.

## Outcome

- `eval.md` holds one trigger table: for each kind of change, the paid evals it runs (none, behavior cases, the
  changed skill's trigger cases, or the full trigger eval with the routing check) and what a skipped run leaves open.
- A release reruns no paid eval whose evidence still holds for the files it tested; a version bump alone runs none.
- `docs/development.md` keeps the commands and preconditions and links to the table instead of restating it.
- Raw eval results go to a directory outside the work tree; the commands in `development.md` write there.

## Affected users and systems

Maintainers of this repository and the reviewers who check eval evidence; `docs/specs/eval.md`,
`docs/development.md`, `docs/design/current-decisions.md` where it points at the eval rules, and the raw-log rule in
`docs/specs/workflow.md`, which points devflow's own eval results to the eval contract. Projects that use devflow
are not affected: `repository.md`'s `artifacts/` convention for project evidence stays as it is.

## Constraints

- Every paid run still needs the owner's approval of the run and its ceiling; the table never authorizes spending.
- An unrun eval is reported as unrun, never as passed.
- A behavior run that touches the gate or approval keeps proceed and hold cases together.
- No eval moves into CI; nothing runs on a schedule.
- Public text holds no local absolute paths.

## Decisions

- The owner chose trigger-based paid evals over running them on every change or on every release (chat, 2026-12-11).
  Planning estimate from the audit: about $60 to $75 a year at 100 changes, against about $900 for every change.
- The owner chose to keep raw eval results outside the work tree and to put that rule in this change (chat, 2026-12-11).
- Proposed: the out-of-tree directory is named by the operator; the documented example is a sibling folder
  `../<repository>-evidence/`.

## Open questions

None.

## Acceptance criteria

- `eval.md` has one trigger table, and its trigger and behavior sections link to it instead of carrying their own
  "worth running" lists; a check in `tests/` fails if `development.md` restates the selection.
- The table has a row for: docs, tests or version only; helper internals with unchanged output and verdicts; entry
  body, stage file, gate or approval meaning; an independent skill's invocation frontmatter; the routing line, the
  entry description or the default model; eval cases or runners; a release. Each row names the paid evals it
  runs and what a skipped run leaves open.
- `eval.md` and `development.md` name no `artifacts/` path for raw eval results; their commands write to a
  directory outside the work tree.
- The link and skill tests pass, and the full suite passes in CI.

## Scope, exclusions, dependencies and permissions

In scope: `docs/specs/eval.md`, `docs/development.md`, `docs/design/current-decisions.md` links, a pointer in
`docs/specs/workflow.md`'s raw-log rule, a test that keeps the selection in one place. Out of scope: running any eval, CI changes, the delegation-check snapshot code, and the
`artifacts/` convention for projects in `repository.md`. Merging follows the owner's approval of the intent and design
and the repository's review and CI rules.
