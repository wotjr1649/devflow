# Intent: Route small requests with omitted details

## Problem

A user can ask to fix the greeting typo without naming the source or the check. The current definition of a small
change mentions named files and checks. It leaves unclear who must name them. The natural-language behavior case
supplies both and has no automatic routing instruction. It cannot tell us when a lookup saves a question or when
discovery should stop an edit.

## Outcome

A bounded edit can proceed when the user's intent and authority are clear and the repository establishes the target
and a meaningful check. A change to a shared contract or trust boundary still needs the consequential workflow.
Design exposes missing coverage or unresolved decisions before requesting approval.

## Affected users and systems

Users of devflow on Claude Code and Codex, maintainers of project instructions, and reviewers of the entry, Plan and
Design stages.

## Constraints

- Preserve requested endpoints, independent review, required checks, branch rules and the user's exclusive authority
  to approve. Discovery supplies technical facts only.
- Keep the existing skill names, activation modes and token limits. Keep comparison details out of routinely loaded
  instructions. Use the current fixtures, file checks and human review of waits.
- Keep offline checks separate from observations of a live host. Preserve every failure and disclose missing evidence.

## Decisions

- The owner chose impact and verifiability as the test for small work. This lets an agent use available technical
  evidence without asking the user to repeat it. One changed file can still affect consumers or permissions.
- The owner wants the work to reach the authorized endpoint without routine handoff questions. A missing material
  choice still belongs to the user.
- The owner kept full-document approval digests and independent trust audits. A coverage check before approval
  reduces avoidable reapproval without changing what the user approves.
- The owner chose matched comparisons on each host so a lower question or token count cannot conceal worse outcomes.

## Open questions

None.

## Acceptance criteria

1. A comparison isolates file and command omission, protects the published controls and detects invalid setups.
2. A uniquely resolvable small request proceeds to its allowed endpoint without a redundant question, approval,
   entry invocation or change folder. A known unavailable check is reported accurately.
3. A similar request that changes a contract or trust boundary routes to Plan. Genuine ambiguity, missing authority,
   insufficient verification and read-only requests preserve their distinct limits.
4. Design links each criterion to work, a check and a forbidden outcome before seeking approval. Existing digest,
   audit and approval rules hold.
5. The routing instruction, its mirrors, the skills and the owning contracts agree within budget. Verification
   reports correctness, interruptions and cost by host, including unmeasured outcomes.

## Scope, exclusions, dependencies and permissions

After approval this change covers the entry, Plan, Design, their contracts and tests, and the comparison procedure.
It adds no runner, published case family, hook, code map, host installation or change to Build. The existing behavior
cases stay intact. Each model evaluation needs separate permission and a cost ceiling. The draft grants no
implementation, installation, publication, merge or release authority.
