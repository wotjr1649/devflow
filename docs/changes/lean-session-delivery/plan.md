# Plan: Compact guidance and verify delivery

## Goal
Implement the [spec](spec.md) on one candidate and verify it before external effects.

## Files and order
1. AC1. In tests/skills.test.js and tests/devflow-token-budget.cjs record baseline, forbidden outcomes,
   audit and boundary mutations. Compact the entry and routing, Plan lookup, Design approval, Build failure
   handling, Test evidence, Deploy grant checks and independent instructions. Keep Maintain unchanged.
2. AC2. Extend host manifests, the package allowlist and tests. Use one small Node handler and the existing
   lean.md. Validate startup, fallback, lost choice, malformed input, absence of side effects, path portability,
   stale revisions and one-time advice. Verify caller and child behavior separately.
3. AC3. Reuse evals/serial-trigger.cjs and its tests. Bind batch continuation to prior validated records
   and receipt totals. Reject missing prefixes, duplicate cases, mismatched configuration, repeat denials
   and uncertain spend before the next call. Report partial totals without assigning a passing grade.
4. AC4. Reuse the offline paired analyzer and frozen fixtures outside the package. Pin source and schedule
   per arm. Input cases.json SHA-256 0d255299a228e441ea4ef07d4221856b5d7218d6010788957a35d0ac50916381.
   Baseline paired.py SHA-256 773d529385a206d55690012cbed745845c91b593ce4099cbf0167a27f45bb58b.
   Re-pin the analyzer and order after binding final candidate and host inputs before any spend.
   Exercise missing and adverse data, integrated diff, independent billing and workers. Record
   exact test and host conditions. A self-test cannot qualify real outcomes.
5. AC5. Update docs/specs owners, README, distribution, development instructions and any affected
   AGENTS.md and routing fixtures together. Reconcile docs/design/overview.md, docs/design/current-decisions.md
   and docs/research/sources.md. Follow packaging version rules. Run focused and full tests, free probes, independent Sol
   review and protected PR impact checks. Archive only completed approved records unchanged, with
   active contracts settled and evidence retained. Revalidate the tested runtime against the final head.

## Git
Base c37dbdc7b22d606ce0fc6dc1817a770ab156e3de. Use change/lean-session-delivery locally in the existing
integration worktree. Record approval alone. Use three successive PRs targeting the verified #465 head branch, not main. Preserve commit ancestry.
1. change/trigger-tool-boundaries through 22d9e0b from 3b6a317.
2. change/lean-outcome-gates through c37dbdc, incorporating the preceding integration without rewriting history.
3. change/lean-session-delivery through the final implementation, incorporating both preceding integrations.

Before each merge, confirm the exact base, expected diff and heads. Use one matching Change line per PR,
record its own approval, criteria, verification and independent review in that PR body and archive its
completed folder unchanged in the last implementing PR. Keep gates and evidence separate. Prior runtime
checks cannot substitute for changed files. Do not merge incomplete stages. Reconcile integration results
with the reviewed candidate. Only #465 targets main and retains Change: host-routing-evidence and its archive.
Link all three PRs there. Hold if target, ancestry, approved contents, evidence or #463/#464 protection fails.
Use merge commits only. Never bypass branch protections.

## Inputs and conditions
Windows. Synthetic repositories, isolated test profiles, trusted plugin source and matching runtime hashes.
Use the same host, model, settings and workload for paired arms. Isolate third-party execution from
credentials and unrelated data. No paid trial without explicit scope, measurable independent charges,
an enforceable stopping plan and spending authority.

## Commands and expected assertions
Show focused negative controls first. Run node tests/devflow-token-budget.cjs, node tests/eval-fixture.cjs smoke,
node --test tests/*.test.js and git diff --check. Require no failures or cancellations and account for skips.
Build twice with node scripts/build-plugin-package.cjs and the reviewed SHA. Verify equal trees, exact allowed
assets and both host inputs. Check approval, archive binding, independent review and merge-impact.

## CI
Require the current head's mandatory GitHub checks from the expected app and repository review conditions.
The workflow triggers automatically only on PRs into main. For each intermediate head use a fresh
explicitly authorized workflow_dispatch on its verified branch, check run SHA and required jobs, and
check closing keywords separately. Hold on unsupported events or missing evidence. No unauthorized retries. Review intervening changes and verify main after a merge commit.

## Risks
A hook adds startup cost and may lack trust. Verify both delivery and fallback and report unobserved paths.
A model may miss triggers. Keep all failures, model-specific thresholds and hard stops. Never replace a
missing price with a rate estimate. Hold affected work on a gap. Revert through reviewed changes.
Charges and published history cannot be undone.

## Dependencies
Independent Sol audit on the exact digest, then owner approval before Build. Separate test installation,
spending and remote grants. Use one final paid batch only after free checks and review, prior failures first.
No automatic paid retries. Corrections require new applicable evidence.

## Evidence links
Reference tracked tests and sanitized review summaries. Keep private reports outside Git.

## Decided
Owner selected fresh-session activation, isolated worker diagnostics, independent cost reconciliation and
conditional #465 integration. No release, production operations or closure of earlier drafts.

## Rejected alternatives
Loading the entire entry at startup wastes context. Per-prompt hooks or session files introduce state.
Moving routine instructions to extra reads hides cost. Paired outcomes are more useful than matching prose.
