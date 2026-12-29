# Contract: Make each development stage verifiable

## Goal
A maintainer can tell when each stage starts and ends, what evidence carries forward and what to do if it is missing.
Choose the correct skill and reference from the user's task, including read-only judgments. Keep ordinary work short.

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
   branches and extra startup content. Preserve all caps, existing protections and the single startup registration.
9. Before assessing a specific merge or a service symptom, health, cause or recovery, load devflow and read its
   Deploy reference even for advice based solely on supplied facts. General explanations, text transformations
   and routine work alone do not trigger this route. Retain existing contract, approval, review and adoption routes.
10. Reproduce the missing routing requirements in existing tests before fixing them. Check both decisions, the
    fallback, core-only delivery, unchanged caps and ordinary work. Run the affected tests, budget, repository
    gate and one independent review. Keep evidence of failures and report unverified behavior.
11. With separate approval, compare isolated native installs of the same candidate on Claude Code and Codex.
    Use the six original Korean merge and incident requests verbatim and six negative controls without routing
    hints, each in a fresh session. Verify native startup, skill and reference use separately from the tool traces.
    Target both reads on every positive and neither on controls. Count misses, extra reads and false positives
    per host. Never infer routing from an answer or omit failed attempts.
12. Keep SessionStart, the core payload and PreToolUse unchanged. Add one UserPromptSubmit registration in
    hooks/hooks.json. With normal delivery emit nothing at submission. Only when hooks/core.json is absent
    in a valid installation with the fallback files, return a short fixed routing instruction. Read no event
    input, save nothing, run no network calls and never block a prompt. Test both branches and invalid paths.
13. Repeat item 11 with and without the payload file, with no project routing instructions or forced skill.
    Trace both hook events separately. On every positive require devflow, then core.md exactly once if
    undelivered and never if delivered, then Deploy once. Require no reads on controls. Compare identical
    requests, count misses by stage, report costs and gaps, and restore temporary trust. Keep existing caps.

## Out of scope
New files, scripts, dependencies, other hook registrations, CI changes, extra gates or reviews, persistent work
tracking, daily host changes, publication, live operations and broad behavior suites. Model calls need separate
approval of the cases and limits. Use existing authentication only.

## Decisions
The owner requested all P1 through P3 improvements with unchanged token limits, core-only startup, task-specific
references and one independent review per PR. Reuse this contract and existing instructions, template and specs.
For missing delivery, the owner allows the submission hook because a skill cannot guide selection before it opens.
Keep the original requests and scoring. Update the existing registration file, documentation, tests, contract
and approval record. Do not change simulated prompts or host defaults.

## Risks and undo
The hook adds a local check per submission. A missing file can cause repeated guidance or unrelated reads.
Disabled or untrusted hooks and a present file that failed to reach the model are outside this detection path.
Check time, output, omissions and false positives. Revert the registration, documentation and tests together.
After integration, reversing the guidance needs an updated contract and fresh approval. Never restore an old grant.
Reversing the guidance cannot undo decisions already acted on.
