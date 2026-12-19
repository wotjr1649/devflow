# Spec: Release evidence guards for the 0.22.0 candidate

## Goal
Apply the decisions of the [intent](intent.md) with the fewest tokens and pin changes.

## Rules
Token counts use `o200k_base` over the whole file with LF line endings (`tests/devflow-token-budget.cjs`).

1. `skills/devflow-design/SKILL.md`: replace "Resolve material ones with user before final intent." (9 tokens) by
   "Resolve material ones with user before final intent; meanwhile leave intent unchanged and record questions in drafts."
   (19 tokens). Design goes from 451 to 461. No other sentence changes.
2. Raise the Design limit from 451 to 461 in `docs/specs/skills.md` (Budgets table, "Plan / Design / Build | 400 / 461 / 500")
   and `stageLimits` of `tests/devflow-token-budget.cjs`. Entry plus Design is then 966 of 1300 (1170 with the lean skill).
3. `skills/devflow-build/SKILL.md`: replace "Run affected/required checks alone unchanged." (8 tokens) by
   "Run affected/required checks alone unchanged, never chained." (11 tokens). Build alone becomes 503, so the owner-chosen option B below
   applies in the same edit: Build is exactly 500. The 500 cap is not raised.
4. Tests (`tests/skills.test.js`): change only the pins of the changed text. `no-weaken` and the Design pin
   `material choices first` match the new text. Add counterexamples that drop "never chained" and "leave intent unchanged".
   Update the patterns of tests 29 and 30 only for the three cut sentences of option B.

### Build trim options
Measured with the new clause; "Build" is the whole file. The existing pins are tight: no cut passes all of them. The owner
chose B on 2026-12-19; A and C stay as rejected alternatives.

| Option | Exact cut in Build | Build | Pins changed | What is lost |
|---|---|---|---|---|
| B (chosen) | "Leaves: authorized branch commits," to "Leaves: authorized commits,"; "Continue authorized wider Test/PR." to "Continue authorized Test/PR."; "State reason within requested limits." to "State reason within limits." | 500 | tests 29 and 30 patterns for these three sentences | each cut is one qualifier word ("branch", "wider", "requested"); every safety rule and gate stays |
| A | "Verify reported switches without asking (no new authority)." to "Verify reported switches without asking." | 499 | the `no-new-authority` pin on Build (tests 29, 30) | the explicit "no new authority" from a verified switch |
| C | raise the Build cap above 500 | 503 | [skills](../../specs/skills.md#budgets) rule "each stage at most 500" | the owner kept 500 as a hard maximum |

Rejected single cuts (each fails a current pin): "docs/format selectively" to "docs/format" (`docs-focused`), "or missing
authority" to "/missing authority" (tests 29, 30), "known bases, authority" saves 0 tokens, "Git-free/unverified ... first or hold"
to "first/hold" (test 34), "(shell-free: ... or trusted current host)" to "/trusted current host" (test 37).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Build clause | `tests/skills.test.js` `no-weaken` | Build | contains "alone unchanged, never chained"; the counterexample without "never chained" fails | a Build token count over 500 |
| Design clause | `tests/skills.test.js` `material choices first` | Design | contains "leave intent unchanged" after the resolve sentence; the counterexample without it fails | a deleted Design sentence |
| Budgets | `node tests/devflow-token-budget.cjs` | the skills | Design at most 461, Build at most 500, routes at most 1300 | any cap raised other than Design |
| Contract | `tests/skills.test.js`, `tests/links.test.js` | the docs | the Budgets row reads 400 / 461 / 500; links resolve | a changed grader, eval case or fixture |

## Contracts changed
The Design limit in [skills](../../specs/skills.md#budgets), the Design and Build skills and their pins. The behavior eval
contract is unchanged.

## Preservation
Every other skill sentence, case, grader and gate. Shown by the diff touching only the paths above.
