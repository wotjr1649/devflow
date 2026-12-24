# Contract: a contract only for listed paths, several pull requests or on request

## Goal
0.24.0 must be no worse than 0.23.0 in any measure fixed before the comparison. In 156 paid sessions the nine task and model
pairs whose sessions wrote a contract cost twice as much as with 0.23.0, with fewer accepted results (18 of 27 against 23) and more
needless code and tests. The other 17 pairs cost the same (0.98 times), with 50 of 51 accepted against 46. So contracts become rare
and short; asking first stays.

## Done when
1. "When to use devflow" in `skills/devflow/core.md` reads, after its unchanged first sentence: "A change needs a contract the
   owner approves before code only if it touches a path in docs/risk-paths.txt, needs several pull requests, or the user asks for
   one. Load the devflow skill for it, and to approve, review, merge, deploy or diagnose an incident, even read-only. Otherwise
   agree when it is done, edit and check. Report what cannot be undone; change real data only on the user's word."
   Safety and Working rules stay, with one independent review per pull request. Core and delivery stay within 600 tokens.
2. `references/contract.md`: nothing else brings a contract. The agent or a reviewer may suggest one in a sentence; the user decides.
   A listed path is lowered only by changing the list. The audit of the text goes.
3. `references/review.md`: one review per pull request, or before the report for a contract without one, and no second reading. The
   reviewer reports what breaks the request, the contract, a check or the base's `REVIEW.md`, what exposes data or widens access, and
   what a user would plausibly meet; no style. The author fixes those or refutes them with evidence, and names the rest in one line
   each, unfixed. The affected tests run again and the report says what changed since the review. A fix that changes the approach
   goes to the user. A required check must still pass.
4. `references/deploy.md`: commits after the review only fix its findings or merge the default branch with the same diff.
5. `docs/risk-paths.txt` gains `skills/devflow/SKILL.md` and `docs/specs/checks.md`, which hold the approval gate.
6. The entry's description, the AGENTS.md sentence and its copies, the specs, README, the distribution README, the manifests, the
   marketplace entry, the design documents, `docs/development.md` and `docs/research/sources.md` say the same. README tells a project to
   list the paths whose changes need approval. `hooks/core.json` is generated.
7. Tests pin the new conditions, and that the core, entry, references, workflow spec and safety spec name no audit of a contract.
   `devflow--fresh-change`, `devflow--fresh-change-en` and the routing request `p-plan` now expect the entry to stay quiet, since
   they describe ordinary changes. No other case changes what it expects. The full tests and the token budget pass.

## Out of scope
- Who approves, the digest, the helper, the gate script and the branch rules.
- The approvals for merging, deploying and rolling back. The independent skills.

## Decisions
- The owner chose fewer contracts, no audit and one review over dropping only the audit and second reading (2026-12-24).
- A permission or data change without a pull request gets no extra review (proposed). With one, Opus is estimated at 1.16 times the
  cost of 0.23.0 and Sonnet at 0.93; without it 0.99 and 0.81.
- "Large" becomes "several pull requests", because agents read "large" and "migration" into ordinary features (proposed).

## Risks and undo
- Authentication, permissions, secrets, untrusted input, deletion, migration, shared interfaces and steps that cannot be undone no
  longer bring a contract by themselves. A project without a list gets one only for several pull requests or on request.
- Without a pull request nobody else reads such a change. In the 27 contract sessions the audits held 48 findings a reader called
  real, 29 of them not found later, and the reviews six. All those tasks now need no contract.
- A fix after the review is read by nobody else before the merge question. The second reading had found no real defect.
- The cost figures without contracts are estimates. The release evidence and the comparison run again on this text, and 0.24.0 is
  not called ready while one of the fixed measures is worse than 0.23.0.
- Undo: revert the pull request.
