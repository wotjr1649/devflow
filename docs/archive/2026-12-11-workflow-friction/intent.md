# Intent: Ask the user less, close rule gaps and run behavior evals per release

Issue: #444

## Problem

A second audit of 0.17.0 (Codex, three subagents and a web comparison) traced every point where the workflow stops for
the user and checked the rules against each other.

- A consequential change stops for the intent, then again for the design, even when the spec and plan are already
  drafted with no open question. A review finding that edits an approved document asks again for every stale gate,
  showing the whole set; change i438 took four approval commits.
- Git-free, a matching approval record still needs the user's confirmation in every new session, though in Git the
  agent writes and commits the record just the same.
- A commit after review that only changes `approval.json` makes the review stale under the merge gate, so a
  re-approval forces a new review of an unchanged diff.
- Rule gaps: the Plan exit says Design records the `intent` gate while the stage table keeps an unapproved intent in
  Plan; the trust or security audit's place relative to design approval is unstated, so a HOLD after approval forces a
  second approval; Maintain starts a draft intent even for a small fix; Build does not say to read the work tree
  before continuing; an abandoned change has no exit; the stage table has no row order and no row for a finished,
  unarchived folder; the agent sizes trust or security alone with no list.
- A stage skill run directly names the helper only through the entry (#425).
- Evals: the trigger table sends every gate-meaning change to a paid run of all seven behavior cases, three of which
  cannot run on native Windows; it has no row for an independent skill's body; `current-decisions.md` says model-swap
  evals are not a standing rule while the table runs them.

## Outcome

- When the intent has no open question and the spec and plan are drafted, the user approves intent and design in one
  answer. A re-approval asks once for every stale gate and shows the diff since the approved content where an approved copy
  can be read.
- Git-free, a record the user approved counts as approved in later sessions of the same working copy without asking
  again; a copied or received folder is confirmed once.
- A commit that only changes a change folder's `approval.json`, or moves a change folder unchanged, keeps a review
  valid.
- The rules above have no gap: Plan and Design agree on who records the `intent` gate; a trust or security audit runs
  on the drafts before the design question; Maintain sizes a fix like Plan; Build reads the work tree first on a
  continue request; an abandoned change is archived with its reason; the stage table is read top to bottom and has a
  row for a finished, unarchived folder; Plan names what counts as trust or security; each stage file names the
  helper path.
- Behavior evals run when a release ships a gate-meaning change since their last run, and on a default model change;
  a PR that changes gate meaning names the changed behavior and how its review checked it.

## Affected users and systems

The entry and stage skills, `docs/specs/workflow.md`, `docs/specs/repository.md` (merge gate),
`docs/specs/eval.md` (when to run), `docs/design/current-decisions.md`, `tests/skills.test.js` and
`tests/evals.test.js` where they pin this text, and projects that use devflow.

## Constraints

- Two gates and their digests stay; only the user approves; the helper's commands and verdicts do not change here.
- Token caps hold (entry 700, entry plus a stage 1,300); no cap is raised.
- Every paid run still needs the owner's approval of the run and its ceiling.
- No hook, CI job or new tool.

## Decisions

- 2026-12-11, owner: one answer approves intent and design when the drafts are ready; re-approval shows the diff and
  asks once; Git-free asks once; approval-record and folder-move commits keep a review; all rule gaps above are
  fixed; behavior evals run per release and on a model change, not per PR; the `env-shell` cases stay and are
  reported unrun; Plan lists trust or security examples; stage files name the helper path.
- Proposed: a trust or security change still asks intent first when the audit needs an approved intent.

## Open questions

None.

## Acceptance criteria

- The Design stage and `workflow.md` let one answer approve both gates when the intent has no open question and the
  design documents are drafted, and require a re-approval to show the diff and cover every stale gate at once;
  `tests/skills.test.js` pins both.
- The merge gate in `repository.md`, the Deploy readiness list and the Test stage keep a review valid across commits
  that only change `approval.json` or move a change folder unchanged.
- Each gap above has its rule in the owning file, and no two files contradict each other on it.
- `eval.md`'s table runs behavior cases on a release with a gate-meaning change and on a model change, covers an
  independent skill's body, and `current-decisions.md` agrees.
- `node tests/devflow-token-budget.cjs` and the whole test suite pass.

## Scope, exclusions, dependencies and permissions

In scope: the skills and documents above and their tests. Out of scope: helper code, the approval proof after merge
commits and non-GitHub delegation checks (a separate change), the archive location (#422), running any eval. Merging
follows the owner's approval and the repository's review and CI rules.
