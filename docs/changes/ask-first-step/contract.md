# Contract: ask open business decisions as the first step

## Goal
An agent that uses devflow asks the user about an open business rule before its first edit. The current core has this as one
rule among many. In a paid measurement Sonnet 5.6 followed it in 8 of 9 sessions and Opus 5.6 in 0 of 9: Opus took a default
from the code and named it in its report. With the text below it was 9 of 9 and 6 of 8.

## Done when
1. `skills/devflow/core.md` differs from main in exactly these places, word for word as measured:
   - "When to use devflow" starts: "Before the first edit, list what the request leaves open that only the user can know; if
     anything, stop and ask, even if a default is easy to change. A change needs a contract the owner approves before code when
     it touches a path in docs/risk-paths.txt;". The instruction to read that file first goes.
   - The rule about questions becomes: "Ask open decisions together, recommended first with each outcome. Reopen settled ones
     only on new evidence or request." The words "Before code or a contract", "material", "naming or reusing a default is not
     asking" and "the user's" go.
   - Shorter to stay under the cap: "Load the devflow skill for it, and to approve, …"; "Otherwise agree when it is done, edit
     and check."; "When the request and its tests are done, stop; only mention other improvements."
2. `hooks/core.json` is generated from it. The caps in `docs/specs/skills.md` stay as they are and hold.
3. An implementer subagent gets the first step together with the Working rules, in `references/review.md` and the workflow
   spec, because it receives no core.
4. The workflow spec says for both levels: before the first edit, a contract included, what only the user can know is asked.
   It keeps that naming a default is not asking. The test pins the new Working rules and the first step.
5. The full tests pass.

## Out of scope
- The conditions for a contract, who approves, the digest, the audit and the rules of the review itself.
- The contract reference and the template, which already want the open decisions answered first.
- Further wording for the cases that still fail.

## Decisions
- The user chose to measure this text, and then a short check on Sonnet and small tasks although the second measurement had
  missed a limit set before it. That limit counted questions on tasks that turned out to leave something open.
- The core ships exactly as measured, because a reworded one would be unmeasured (proposed).
- "With any test it needs" becomes "and its tests" again, only for room; it was once chosen so that a trivial change is not
  taken to need a test (proposed).

## Risks and undo
- Small sample: one to three sessions per model and task. The aim for Opus was 7 of 9; one session did not start, so 6 of 8
  leaves it undecided. Opus still asked only after building in 2 of 3 sessions of one task. Codex and subagents were not measured.
- The agent may ask more. In 12 sessions on small, complete requests it asked nothing. On larger requests Opus asked about
  open points in 3 of 6.
- Nothing tells the agent to read `docs/risk-paths.txt` any more; it has to conclude that from the condition, and whether it
  does was not measured. Only a repository that added the change-approval check catches a miss, and only at the pull request,
  after the code is written.
- Without a person to answer, the session stops at the question.
- The behavior evaluation before the release has to run on this text.
- Undo: revert the pull request. Nothing else is stored.
