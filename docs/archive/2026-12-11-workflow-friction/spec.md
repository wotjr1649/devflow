# Spec: Ask the user less, close rule gaps and run behavior evals per release

## Goal

Fewer stops for the user with the same two gates, no gaps between the workflow rules, and behavior evals timed to
releases ([intent](intent.md)).

## Rules

Approval (`workflow.md` Approval, the entry's Approval, the Design stage):

1. When the intent has no open question and `plan.md` (and `spec.md` when contracts change) are drafted, the agent may
   show the `intent` and `design` digests together; one approval of that content in the conversation approves both.
   The agent then runs `approve` for `intent`, then for `design`, and commits `approval.json` alone once. Otherwise
   the `intent` gate is asked first, as now.
2. A trust or security change runs its independent audit on the drafts and shows the READY verdict with the design
   digest in the same question; a HOLD is fixed and re-audited before the user is asked.
3. Approving again after an edit: one question covers every stale gate. In Git the agent shows the diff of the bound
   documents since the commit that recorded the approval; when no approved copy can be read (Git-free, or that commit
   is not in history) it says so and shows the current bound set. It never presents another text as the approved one.
4. Git-free, a gate reading `unverified (no git)` counts as `approved` once the user approved its digest in a
   conversation; that approval turn is the confirmation. A later session takes a matching record as that approval
   only for a folder kept in the user's own working copy; a folder or record that was copied, downloaded or received
   from elsewhere, or whose origin is unknown, is confirmed with the user once. A changed document is `stale` and
   asked again under rule 3.
5. The Plan stage records nothing: the `intent` gate is recorded by the Approval procedure, run from Design or from
   Plan's exit.

Review validity (`repository.md` merge gate, `workflow.md` evidence, Test and Deploy stages):

6. A review of head H stays valid for a later head whose added commits only merge the default branch with the same
   diff, change only `approval.json` inside a change folder, or rename a change folder's files unchanged (a move to the
   archive). Any other change to the reviewed files or scope makes the review stale.

Stage rules (`workflow.md` Stage determination, the entry's Stage, the Maintain and Build stages):

7. The stage table is read top to bottom and the first matching row wins. An incident or regression signal is the
   first row, so it reaches Maintain whatever state the change folders are in. A new row after the open-PR row: an
   active folder whose criteria are all met and whose change has no open PR goes to Deploy, to archive it.
8. Maintain ends in a diagnosis and then Plan, which sizes the fix: a small fix proceeds as a small change; a
   consequential one starts a draft intent linking the signal.
9. A continue request in Build first reads the work tree's status and the branch diff and keeps existing edits.
10. A change the user abandons is archived as it stands, with the reason in the PR body or the report.
11. Plan counts as trust or security a change to authentication, authorization or permissions, secrets, untrusted input,
    data deletion or exposure, or approval and safety rules.
12. Each stage file names the helper as `../devflow/scripts/devflow-check.cjs` relative to its own directory.

Evals (`eval.md` When to run and Paid runs, `current-decisions.md`):

13. A change to the meaning of the entry body, a stage file, an independent skill's body, the gate, the approval rule
    or the helper's `approval` output or verdicts runs no paid eval per PR. The PR body names the gate or skill
    behavior that changed and how the review checked it; what stays open is model compliance until the next release
    run.
14. A release whose runtime files changed gate meaning since the last behavior run runs the behavior cases the host can
    run, proceed and hold together where both run; `env-shell` cases a host cannot run are listed unrun as release
    limitations. A default model change runs them too.
15. `current-decisions.md` states rules 13 and 14 and no longer calls model-swap evals "not a standing rule".

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| One answer for both gates; diff on re-approval | `tests/skills.test.js` | Design stage, `workflow.md` | rules 1 and 3 stated | drop the two gates or "only the user approves" |
| Review kept across record and move commits | `tests/skills.test.js` | `repository.md`, Deploy, Test | rule 6 in each | keep a review across any other file change |
| Gaps closed | `tests/skills.test.js` | entry, Plan, Design, Build, Maintain, `workflow.md` | rules 2, 4, 5, 7-12 stated once in the owner and matched in the skill; the incident row first in both tables | two files stating different rules |
| Git-free reuse limited | `tests/skills.test.js` | `workflow.md`, entry, Build | rule 4: a later session reuses a record of the user's own working copy and asks once for a copied, received or unknown-origin folder | reuse on digest and name alone |
| Honest re-approval baseline | `tests/skills.test.js` | Design, `workflow.md` | rule 3: the diff since the recording commit, else the current set with a statement that no approved copy is readable | a diff against an assumed baseline |
| Eval timing | `tests/evals.test.js` | `eval.md`, `current-decisions.md` | rules 13-15; the table has an independent-skill-body entry | a row that runs behavior cases per PR |
| Budgets and suite | `node tests/devflow-token-budget.cjs`, `node --test tests/*.test.js` | the branch | exit 0 | a raised cap |

## Contracts changed

`docs/specs/workflow.md` (approval, evidence, stage determination, going back), `docs/specs/repository.md` (merge
gate), `docs/specs/eval.md` (when to run), `docs/design/current-decisions.md` (approval friction and eval timing
decisions), the entry and the Plan, Design, Build, Test, Deploy and Maintain stage files.

## Preservation

The helper and its verdicts, the two gates and their bound files, the record-only commit in Git, the READY audit for
trust or security, the independent review of every PR, and the owner's approval of every paid run stay as they are;
the existing skill, link and eval tests keep passing.
