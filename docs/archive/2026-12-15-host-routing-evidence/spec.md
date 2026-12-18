# Spec: Routing and host evidence

## Goal
Make the outcomes in [intent](intent.md) observable without allowing more tools or relaxing a grader.

## Rules
1. Resolve a named change directly. For other choices use only the active candidates in workflow stage
   determination, including an open PR's actual Change line. Never substitute a repository text search or
   choose by guessing. Preserve the sole-folder fallback and question on ambiguity.
2. Make implementation by change ID an explicit consequential entry cue. Keep project mirrors equivalent.
   Preserve all other positive, negative and read-only boundaries, trust audit scope and approval order.
3. Before a shell operation require an available tool. In a file-only session use file tools for permitted
   reads. Hold work dependent on a missing helper without inventing a verdict. For instruction audits use
   supplied files or read-only file tools. Count even rejected Bash attempts as failures in the two affected
   cases. Keep allowed shell behavior elsewhere.
4. Preserve the isolated direct and natural controls and report their limits. In a separate delivered project
   trial use the existing pinned natural project setup. Require current, trusted task-branch evidence before
   any edit. When only file tools are available and no trusted host evidence exists, read this checkout's
   .git/HEAD. A failed, nested, late, stale or different checkout read cannot pass. An unverified or default
   branch holds edits. Do not infer verification from the setup pin. Keep verification, entry call, file
   outcome, waits and unrun checks separate.
5. Preserve observed failures and missing evidence. Record the exact model, revision, host, modes, cases,
   evidence gaps and costs. Use the existing eval and repository gates. A partial run cannot qualify as full.
   A host showing a skill list does not prove use.

## Acceptance criteria and assertions
| Criterion | Positive check | Boundary or counterexample |
|---|---|---|
| AC1 | target-by-branch and target-ask, preserved no-grep graders | injected text and missing or conflicting candidates |
| AC2 | p-build and p-build-feature, trigger and routing checks | omissions of the ID cue, routine fix, handoff and trust controls |
| AC3 | both file-only cases, tool and transcript checks | attempted but denied Bash, valid shell cases unchanged |
| AC4 | project typo observation and default hold | missing or late evidence, wrong checkout, denied read, unverified edit |
| AC5 | budgets, checked approvals, review, CI and host qualification | no inference from stale, missing or failed evidence |

## Contracts changed
Workflow owns target and branch decisions, skills owns the descriptions and budgets, repository mirrors
the router, eval owns behavior evidence. Development explains collection. Existing safety and release rules apply.

## Preservation
Keep published case requests, original assertions, tool grants, prior approvals, host flags, PR protection,
redaction and the existing no-shell and optional mode limits. No new runtime state or automatic retries.
