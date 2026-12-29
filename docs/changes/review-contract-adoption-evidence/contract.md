# Contract: Make each development stage verifiable

## Goal
A maintainer can tell when each stage starts and ends, what evidence carries forward and what to do if it is missing.
Keep ordinary work short and use the existing contract, PR or report only where it applies.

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

## Out of scope
New files, scripts, dependencies, hook registrations, CI changes, extra workflow gates or reviews, persistent work
tracking, host changes, publication, live operations and behavior trials. Any optional paid evaluation is separate
and needs named cases and an approved spending ceiling.

## Decisions
The owner requested all P1 through P3 improvements with unchanged token limits, core-only startup, task-specific
references and one independent review per PR. Reuse this contract and existing instructions, template and specs.
Regenerate only the existing core payload if core wording changes.

## Risks and undo
Compression can hide exceptions or turn optional design work into a gate. Check the existing exceptions and held cases.
After integration, reversing the guidance needs an updated contract and fresh approval. Never restore an old grant.
Reversing the guidance cannot undo decisions already acted on.
