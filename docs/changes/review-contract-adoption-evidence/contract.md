# Contract: Make each development stage verifiable

## Goal
A maintainer can tell when each stage starts and ends, what evidence carries forward and what to do if it is missing.
Keep ordinary work short. Use the current session's complete core instructions across stages without rereading the file.

## Done when
1. In the workflow spec, distinguish setup and adoption, requirements, risk and approval, design, implementation,
   testing, independent review, integration, deployment, monitoring, diagnosis and recovery, and follow-up.
   Trace each applicable transition to its input, outcome, check and response to gaps. Explain shared steps.
2. In the existing entry and references, route by task. Make the review before completion of a PR-free contract
   explicit. Preserve test and review counts for ordinary and contract work with and without a PR. Even without
   a review, match each requested outcome to check evidence or a reported gap in the existing reply.
3. For a consequential design choice, use existing decisions and risks to explain the approach, dependencies,
   compatibility and recovery as relevant. Keep technical judgment separate from owner decisions. In review,
   trace observable requests as well as contract criteria to results. Flag gaps even with passing CI.
4. At merge, account for every later PR commit. For a default branch merge, verify the merged parent's reachability
   from the recorded default tip at that time and compare both PR diffs from their respective merge bases.
   Use the PR's historical base evidence. Mark missing proof unverified even with green CI. Check unrelated changes,
   wrong parents and changed diffs.
5. Distinguish deployment, observation, incident response and follow-up. Use existing health evidence, compare
   recurring signals or findings with prior fixes when available, and connect original symptoms to regression checks.
   Correct the rollback decision record. Preserve separate grants and read-only diagnosis.
6. Run the existing free token budget and repository checks. Compare delivery with the generated core, caps and
   hook registrations with the base, and review the full diff independently once. Explain any partial separation.
7. Require at least 90/100 for each stage and their arithmetic mean. Award ten points per evidenced item for
   trigger, action, exit condition, next step, observable check, automation checking a stage outcome, evidence source,
   counterexample, hold condition and recovery. Cite evidence and report shortfalls. This rates documented coverage
   and existing checks. Leave actual model compliance and live outcomes unverified without direct evidence.
8. At entry on either host, reuse complete core instructions delivered at startup or already read from this plugin.
   Read the linked core once if absent or incomplete. A header alone is insufficient. Avoid work memory, host-specific
   branches and extra startup content. Preserve the current core, hook bytes, reference routing, caps and gates.
9. First reproduce the ambiguous entry with an existing test file. Check both delivery and fallback wording against
   the generated header, run affected tests, the existing token check and repository gate, and review the follow-up.
10. With separate run approval, check merge readiness and incident diagnosis in fresh read-only Claude Code and Codex
    sessions with and without the full core. For each, verify the candidate entry and deploy reference, count core reads
    (zero with delivery, one without), and report failures, limits and missing evidence. Distinguish native startup
    from replay of the registered hook output. A passing hook alone cannot establish model behavior.

## Out of scope
New files, scripts, dependencies, hook registrations, CI changes, extra workflow gates or reviews, persistent work
tracking, daily host changes, publication, live operations and broad behavior suites. Model calls need separate
approval of the cases and limits. Use existing authentication only.

## Decisions
The owner requested all P1 through P3 improvements with unchanged token limits, core-only startup, task-specific
references and one independent review per PR. Reuse this contract and existing instructions, template and specs.
For the core follow-up, edit the existing entry, specs and tests only. Reuse this contract and approval record.

## Risks and undo
Compression can hide exceptions. Check both unnecessary reads and skipped fallback. Revert the scoped changes
if either path regresses.
After integration, reversing the guidance needs an updated contract and fresh approval. Never restore an old grant.
Reversing the guidance cannot undo decisions already acted on.
