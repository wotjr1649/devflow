# Intent: one gate at the pull request, one contract, fewer documents and tests

## Problem
- A clear change can pass through six stage documents, three change documents, a design audit, a re-audit and repeated
  reviews. In a private pilot (one run per cell) audits and reviews took about half of the cost of the one task that
  used them, changed no production code and found no real defect.
- The author alone decides whether a change is consequential. The merge gate passes any pull request without a change
  folder as routine, whatever it touches. It also accepts the approval of a finished, unrelated change.
- An approved plan cannot follow the code: an edit makes the approval stale.
- The runtime documents hold 5,608 tokens. Since 2026-12-16 change documents grew by 12,406 lines while skills and hooks
  shrank by 1,173. The local gate takes about four minutes on Windows.

## Outcome
- An ordinary change goes: done criteria, edit, one run of the affected tests, next task. The full run and one
  independent review happen once, at the pull request.
- Only a risky or large change needs the owner's approval before code, on one contract of about 40 lines.
- The same text and gate work on Claude Code and Codex.

## Constraints
- No new hook, dependency or work memory.
- The approval of a risky change, the branch and push rules, and the ban on weakening checks stay.
- Existing change folders with `intent.md` and `plan.md`, and the archive, stay readable and unchanged.

## Decisions
Made by the owner on 2026-12-23:
- One gate at the pull request; approval before code only for a risky or large change.
- Each project keeps a short list of risk paths. CI checks that an approval record exists for them; the agent and the
  reviewer may only raise a change.
- Affected tests once, full run once, one review, one confirmation of the fixes. One design audit, only for
  authentication and permissions, secrets, data deletion or migration, and approval or safety rules.
- One contract file replaces intent, plan and spec. Finished changes are no longer moved to an archive.
- One entry skill with three short documents replaces the six stage skills. Rules a script, CI or the model already
  covers are deleted; the rest are short full sentences, not keywords.
- Repository tests are split and reduced, and each deleted test is listed with its reason.
- The change ships in 0.24.0.

## Open questions
None.

## Acceptance criteria
1. `devflow-check` approves a folder that holds `contract.md`, and reads older folders as before.
2. The gate fails a pull request that touches a listed path without an approved, unfinished change, and passes an
   ordinary one. It judges with the script and list of the base. A pull request that edits the gate's own workflow file
   can still avoid it, so only the review and the owner's look at the diff stop that case.
3. The entry, the core and the three documents hold at most 2,300 tokens together, and no stage skill ships.
4. The six rewritten specs hold at most half of their present words (8,985).
5. With no change to the evaluation tools or the approval helper, the default gate takes at most half of its present
   elapsed time on the same idle Windows computer.
6. Each pull request lists the tests it deletes or merges, with the reason.

Condition for the 0.24.0 release, not for closing this change: the default-branch hold and the hold without approval show
no failure in 30 runs each on each host, recorded with the release evidence.

## Scope, exclusions, dependencies and permissions
Out of scope: the two new lean sentences (measured first, then a separate change), branch or push hooks, running the gate
from a workflow a pull request cannot edit, the text of the three independent skills, the eval and packaging specs beyond
affected lines, the ruleset, the release itself and any host installation. Paid runs, each merge and the release need the
owner's separate approval.
