# Contract: Load devflow adoption guidance only on request

## Goal
Reduce the text needed for routine contracts on Claude Code and Codex while keeping startup, routing and safety rules intact.

## Done when
1. The devflow entry links directly to `references/contract.md` for contracts and `references/adopt.md` only for explicit adoption.
   Check the links and required reading for a contract alone, adoption alone and both together. Only the last needs both references.
   Keep contract selection, drafting, exact approval, reapproval and the `build: ready` gate intact.
2. A risk-list edit without adoption needs no adoption reference, even when a contract is required. Compare the entry with the base
   for list coverage, CI enforcement, adds, deletes, renames, normalization, ambiguous matches, user choices and path syntax.
   Keep the core fallback, branch checks, shared-work protections and helper failure rules in place.
3. Compare the new adoption reference with the original adoption section and project-files spec. Include the rationale for suggested
   existing paths, both project instructions verbatim, read-only evidence and unknowns, all four committed ignore matches, preservation
   of existing files and the single plan or contract approval covering setup and adoption. Retain the existing adoption assertions.
4. Shorten repeated wording in `references/deploy.md`. Compare each condition with the base, including grants, required checks,
   review coverage, PR evidence, head and base rechecks, other PRs, rollout health, rollback and incident handling.
5. Update the layout and budget table in `docs/specs/skills.md` and the existing file, link and token checks. Verify all four
   references ship together and count toward 2,600. Keep every existing cap. Compare the core, startup payload, descriptions,
   invocation settings and review reference byte for byte with the base.
6. Use LF and `o200k_base`. Count each required document once, including the core without its delivery prefix. Report totals
   against 37ba5d80 for all paths above, review and deployment. Contract-only must shrink from 1,636, list-only must stay
   at or below 1,188 and startup must remain 697. Run the free local token check and repository gate after implementation.

## Out of scope
Changes to other skills, templates, hooks, scripts shipped with the plugin, CI policy, dependencies, host settings or releases.

## Decisions
- The owner chose option D to separate adoption without moving risk-list rules or rewriting the core.
- The owner excludes behavior evaluations and all paid checks. Use static comparisons and free local product checks only.
  Leave model routing accuracy, live host behavior and billing savings unverified.
- Proposed for one PR: cap the new reference at 200 tokens. The draft estimates of 193 for adoption, 1,444 for contract-only
  and 2,579 overall are comparison points, not new limits.

## Risks and undo
An unclear link could hide adoption checks or load them unnecessarily. A shorter deployment rule could omit a condition.
Check the path comparisons and rule diffs above. Revert the entry, references, spec and checks together. No data migration
is involved. Reverting guidance cannot undo actions already taken under it.
