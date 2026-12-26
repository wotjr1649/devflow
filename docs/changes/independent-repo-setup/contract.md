# Contract: Independent repository setup

## Goal
Developers can set up a repository with just the repo-setup folder. They choose separately whether to adopt devflow.

## Done when
1. Inspect a copy of skills/repo-setup alone. Its instructions, reference and Codex prompt work without sibling skills,
   plugin files or a plugin prefix. Both hosts still require explicit invocation and keep the bundled command names.
2. Walk through empty, existing and non-Git folders. Setup checks README, agent instructions, Git files, check
   command, license, overview and decisions. Respect equivalents, ask for missing facts and fill only real gaps.
   Path rules and hooks require evidence and user selection. Even when bundled, setup adds no devflow defaults
   to instructions or ignores and recommends no risk list, contract process or adoption link.
3. Only on explicit adoption, the shipped devflow skill proposes its two AGENTS.md sentences and missing repository
   ignores for /.work/ and /artifacts/. Check actual Git coverage. Explain optional CI. Propose justified existing
   paths for docs/risk-paths.txt and include only user selections. Keep the list format, reject unrepresentable
   names and create no list for an empty selection. No setup invocation or source checkout is needed.
4. For either request or both, preserve existing rules. Without Git skip only Git-specific files and operations.
   Show full new files and diffs. Get one approval before writing the final plan's files, via the required contract
   when applicable. Respect existing project and session gates. Check a protected file and first list creation with
   enforcing versus advisory base CI for the target branch. Hold uncertain writes. A completed rerun needs no edits
   or approval. Keep branch, link, tracked-file and line-ending safeguards, safe checks and reporting.
5. Align README examples, decisions, owning specs, package text and tests. Check isolation and explicit activation
   on both hosts statically, compare shipped sentences with the repository spec and test list protection. Run the
   repository gate and token checks. Report unobserved host behavior. Shorten repo-setup and keep all limits.
   Aim for no net growth in docs or scripts. Report each byte delta from the base separately from change records.

## Out of scope
No new skill, package, dependency, script or workflow mode. No changes to core delivery, approval criteria, gate
logic or CI. No migrations, live host or hook changes, paid runs, publishing or releases.

## Decisions
- Keep one self-contained folder so it can travel alone. Honor applicable writing rules when bundled.
- Keep the general checks to cover common omissions. Repository evidence limits optional rules and hooks.
- Put adoption in the existing devflow skill on explicit request so setup does not choose a project's policies.
  Reuse the current layout and remove duplicate guidance to limit reading and maintenance.

## Risks and undo
A hidden dependency can break standalone use. A missed approval can expose protected changes. Compare both routes
on a fresh project and an already protected one, including a combined request and a second run. Revert the plugin
change together. Reverting cannot undo files or hooks users have already applied in other repositories.
