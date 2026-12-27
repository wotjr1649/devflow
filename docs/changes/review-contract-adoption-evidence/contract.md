# Contract: Make review evidence, contract drafts and adoption status easier to verify

## Goal
Help owners verify a change, approve an implementable contract and see what their repository enforces using the existing devflow flows.

## Done when
1. In the existing independent review of a contract change, compare each observable done criterion with its check and result. Record the evidence in the PR body, or in the report without a PR. Reuse matching evidence and mark gaps unverified, even when CI passes. When changed error handling can mask failure, or a fix may alter behavior the contract preserves, check the affected failure or preservation case. Walk through an all-green PR with one unsupported criterion and a fully supported PR; use a benign fallback or compatibility case to show the evidence that resolves a gap.
2. Before requesting approval, make the contract understandable from the draft and permitted sources by naming the relevant situation, expected result and check in the existing done criteria. Surface only material gaps. On request, use the existing read-only review with a fresh context for a draft; disclose when independence cannot be established. Walk through a vague criterion and a self-contained one. Draft feedback adds no approval gate and grants no permission to implement.
3. On explicit adoption, report core delivery in the current session, the documented project check and its source, whether the risk list exists, and whether the approval check is required on the target branch. Mark items without available evidence unverified. Distinguish confirmed enforcement from confirmed absence; a copied job, an advisory job or a job on another branch alone does not establish enforcement. Use read-only evidence; report no Git where applicable. Walk through a required check, a checked ruleset with no requirement, an inaccessible ruleset, and a folder without Git.
4. Keep the existing token caps. After implementation, inspect the diff for duplicate obligations, run the existing token-budget and full verification commands, and record the scenario walk-throughs. Report model behavior as unverified unless separately measured.

## Out of scope
New skills, hooks, commands, scripts, config, dependencies, CI jobs, approval or merge gates, additional mandatory reviews, host changes, live repository settings changes, model trials and release work.

## Decisions
- The owner requested all three improvements in one draft, minimal file changes, no new skills or hooks, and implementation only after approval. Use one PR for the approved changes.
- Review evidence: amend the existing review bullet in skills/devflow/references/review.md and the evidence rule in docs/specs/workflow.md. Keep the current review count, diff scope and required checks.
- Draft readiness: replace the existing done-criterion example in skills/devflow/assets/contract.md and amend the matching rule in docs/specs/workflow.md. Cover requested draft review in the existing reviewer instructions.
- Adoption: amend only the adoption section of skills/devflow/references/contract.md and the project-files rule in docs/specs/repository.md. Keep the committed ignore and single-approval rules. Fit the reference by tightening repeated wording.
- Update the relevant existing entries in SOURCES.md for the adopted review, drafting and adoption ideas.

## Risks and undo
Extra wording can turn evidence checks into routine ceremony or imply enforcement that was never verified. Compare concise cases with the existing paths and preserve explicit uncertainty. Revert the scoped text and credits together to restore the earlier guidance.
