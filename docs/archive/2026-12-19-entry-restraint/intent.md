# Intent: Shrink the devflow entry and add a restraint skill

Issue: #513

## Problem
The 544-token entry mixes routing and gates with detailed operating rules. Plan, Design and Test lack shared guidance against over-design, over-judgment, over-verification and repeated questions. This costs context and owner attention on both hosts.

## Outcome
- The entry keeps only the automatic entry, change targeting and sizing before a stage is chosen, stage routing with the helper command, the handoff first action, the default/unknown-branch edit hold, user-approved approval hashes for consequential build or merge, and never pushing the default branch. It is about 200 tokens and at most 250, frontmatter included. Frontmatter and description stay byte for byte.
- One shared on-demand reference holds the remaining common rules and their details. Duplicated rules have one owner.
- An explicit-only `devflow-restraint` skill is read by Plan, Design and Test through a direct relative link. Build relies on lean.
- Route budgets count the files a route reads. Package, tests and contracts stay consistent.

## Affected users and systems
Plugin users on Claude Code and Codex; `skills/`, `scripts/build-plugin-package.cjs`, `tests/`, `docs/specs/`, `docs/design/`, `docs/development.md` and both READMEs.

## Constraints
- No change to hooks, `devflow-lean`, independent skills, manifests, the helper or the routing description.
- No gate is removed, weakened or silently relaxed. Existing gate checks keep passing.
- Cross-host lean fallback and delegation stay reachable; no reference links another and no chain nests.
- Patch release rules: deterministic evidence only; no paid tools.

## Decisions
- Entry cap 250 (aim about 200), counted with `o200k_base` over the whole file including frontmatter, LF endings. Owner decision.
- Remove duplicated host or user guidance where coverage is assured. Keep unique protections in the distributed workflow so they also apply outside this project. Owner decision.
- Restraint covers over-design, over-judgment, over-verification and repeated questions, with a short decision-interview direction inside it; workflow files never read independent skills. Owner decision.
- The retained rules exceed 250 tokens if copied verbatim. Keep the gates, targeting and sizing concise and load the shared details before they matter. Count that reference in every route to bound the cost of moving text. Proposed.
- Three free real-use scenarios per host run after release, not before merge. Owner decision.

## Open questions
None.

## Acceptance criteria
- AC1: The entry is at most 250 tokens, keeps frontmatter byte for byte and keeps every listed rule.
- AC2: Each removed entry line is deleted with a named covering owner or sits once in the shared reference, which stays within its cap.
- AC3: `devflow-restraint` ships as an explicit-only skill within its cap; exactly Plan, Design and Test link it.
- AC4: All three 1,300-token route checks count the common reference and each applicable direction file once. Existing specialist references keep their own caps.
- AC5: The package carries the new files and the tests, specs, design notes and READMEs name no removed behavior.
- AC6: Nothing outside the listed files changes; `node --test tests/*.test.js` and the budget script pass.

## Scope, exclusions, dependencies and permissions
The plan lists the implementation files. This change leaves startup delivery, lean, independent skills, manifests, helper and routing description intact. The owner authorized a separate version PR, release, marketplace update, installation and real-use checks after merge. The change touches gates, so an independent read-only audit with a READY verdict naming the design digest precedes the joint approval.
