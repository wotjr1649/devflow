# Intent: Scale development checks to risk

## Problem
A formatting miss can close an entire release series before unrelated work is checked.
Exact wording tests also reject equivalent guidance. Neither helps users complete routine work.

## Outcome
Use three risk levels and keep the existing stages available on demand. Guide different hosts toward the same required outcomes without scripting every action.

## Affected users and systems
Solo developers, delegated teams and maintainers using Claude Code and Codex.

## Constraints
Preserve trust, authority, branch, privacy, spending and repository protections. Keep existing skill and session budgets. Use existing tools and records.

## Decisions
Ordinary features with clear success criteria need a short plan and affected checks. Separate safety stops from functional holds and presentation corrections. Let the main session adapt staffing to the task and owner instructions. Replace the fixed release series with evidence of changed risks and core use on both hosts.

## Open questions
None.

## Acceptance criteria
- AC1. Small edits proceed directly, ordinary features follow a short plan, and consequential changes retain documented approval. Classify by impact, even for a single file.
- AC2. Preserve required review and safety, allow different authorized paths, and limit holds to the affected work.
- AC3. Release readiness depends on relevant functionality and safety on both hosts. Keep earlier failures and separate research.
- AC4. Reduce redundant guidance and brittle checks without adding a runner, permanent state, prompts or hooks.

## Scope, exclusions, dependencies and permissions
Local workflow, guidance, associated tests and documentation. No installation, live assessment, credential or account changes, publication, merge or release. Existing signed change folders stay intact.
