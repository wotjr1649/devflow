# Contract: Restore deployment and incident guidance after the adoption split

## Goal
Restore the deployment and incident checks that the shorter reference left implicit or omitted. Keep the core as the
only startup payload and keep reference selection tied to the current task on Claude Code and Codex.

## Done when
1. The deployment reference and workflow spec require verification of the artifact, target environment, baseline, signals,
   window, stop criteria and a viable rollback target and procedure before rollout. A gap holds rollout, a regression stops it,
   and a healthy verdict cites evidence for the full window. Walk through a wrong target, an absent rollback procedure, an
   incomplete window and a regression. Preserve separate grants and verify the target before rollback and version and health after.
2. Both documents keep diagnosis read-only and require a revision or artifact, a healthy comparison, minimal reproduction when
   possible, evidence for observations and labeled hypotheses. A recovery alone establishes no cause. Missing evidence or failed
   reproduction requires the gap and the next check that can distinguish causes. Walk through these cases and a rollback without
   a grant. Diagnosis and rollback wait for no contract approval. Repairs follow the normal change rules and keep a regression
   test that rechecks the original symptom.
3. Keep all existing token caps and add no files. Use the existing budget checker and repository gate. Compare the entry, core,
   hook registration and startup payload byte for byte with the base. Check that ordinary work uses core alone and separate
   contract, adoption, review and deploy requests select their own references. Keep the core fallback and all merge rules.
4. Report when the core calls decision-interview, write-docs and write-prompts, where their use is conditional and whether the
   startup hook or the workflow scripts require them. Check the core, the skill spec and the relevant installed skill sources.

## Out of scope
Changes to skill selection, other references, independent skills, hooks, tests, scripts, CI, dependencies, host settings or releases.

## Decisions
- The owner requested the existing startup layout, task-specific references, unchanged caps and no new documents or scripts.
- Reuse the contract that last changed the deployment reference. Use static comparison, manual case walkthroughs and free
  local checks. Leave model routing and live rollout behavior unverified.

## Risks and undo
An ambiguous rule can allow rollout with missing evidence or confuse contract approval with permission to roll back. Check the
paired wording and cases above. Revert the deployment reference, owning spec and contract update together. Reverting guidance
cannot undo deployment actions already taken under it.
