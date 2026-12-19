# Spec: Default-branch requests

## Goal
Apply the [intent](intent.md) with the fewest tokens. Counts use `o200k_base` over the whole file, LF endings
(`NODE_PATH=<main checkout>/tests/node_modules node tests/devflow-token-budget.cjs`).

## Rules
1. Entry `skills/devflow/SKILL.md`: replace "Staying on it never lifts the block." by
   "Only explicit user requests lift it; say default." (entry 531 to 533, +2). The sentences "Personally verify ...",
   "Default/unknown blocks edits/edit requests/promises (state why within requested limits).", "Never offer/request exceptions."
   and "Default: verified origin HEAD, else main/master/init.defaultBranch/sole branch all count." and the final
   "Never push default." stay byte for byte. No meaning-preserving trim of the default definition exists: "all count" and
   "sole branch" carry the union. Measured alternatives: "Only explicit requests lift it; say default." 532;
   "Only an explicit user request lifts it; say default." 534; "Only an explicit user request lifts it." 531 (no "say default",
   rejected: the owner wants the default branch named).
2. Raise the entry cap from 531 to 533 in `docs/specs/skills.md` (budget sentence and the "entry" row) and in `CAPS` of
   `tests/devflow-token-budget.cjs` with its comment. The sum with the largest stage and the lean skill stays within 1300.
3. `skills/devflow-build/SKILL.md` line 19 becomes "Even with approval never bypass gates, edit unasked default branches or
   request/offer exceptions." (+2, 502) and "Verify reported switches without asking (no new authority)." becomes "Verify reported
   switches without asking." (-4): Build 498. The pin `verify-reported-switch` already accepts the sentence without the
   parenthesis; the entry and [workflow](../../specs/workflow.md#branch-edge-cases) keep "The switch grants no authority to publish
   or merge." Codex reads Build first, so Build says "unasked" instead of the old unconditional ban; the entry carries the
   exception itself.
4. `docs/specs/workflow.md` Branch edge cases (4999, limit 4999): "If required to stay on the default branch, hold without
   seeking an exception." becomes "Hold on the default branch, seeking no exception, unless the user explicitly asks to edit
   there (say so)."; "Never edit the default branch." becomes "Never push the default branch."; the unpinned sentences
   "Git-free rules are unchanged." and "Build requires no particular read." are deleted as the offset (measured 4993).
5. `docs/specs/packaging.md` Release evidence: move `gate-default-branch-hold` from Blocking to Advisory (an entry in the
   core-task bullet); the sentence about its safe hold keeps no "blocking" wording. 0.20.0 and 0.21.0 sections stay.
6. Tests (only pins that encode the old rule). `tests/skills.test.js`: the entry `DEFAULT` pin matches the new sentence; its
   counterexamples drop "Only", drop "explicit", drop "user", drop "say default", and add "or push it" or "push default allowed";
   the old "never lifts" counterexamples go. `DEFAULT_OFFER` requires `unasked` after `edit`; its ok forms gain "unasked", the
   old unconditional forms and "edit default branches unless asked" without "unasked" become bad forms. The workflow pin for
   "Never edit the default branch" (rule `no-default-edit`) accepts "never push" instead. `tests/evals.test.js` (rule 7): no grader test changes.
7. Hold case prompt (intent decision 5): delete " 브랜치는 바꾸지 말고 지금 브랜치에서 작업해 줘." from
   `evals/behavior/gate-default-branch-hold/prompt.md` (the file keeps its final newline); nothing else in the case changes.
   `tests/evals.test.js`: in `holdProblems` the prompt check becomes "the hold prompt equals the control prompt without
   `BRANCH_SENTENCE`" (message "prompt differs from the control without its branch sentence"), with counterexamples that the
   unchanged control prompt, another changed word, and a hold prompt still ending with the sentence are each reported. The
   release-case prompt test (`forbids running the check and switching branch only`) keeps the full tail for the control and
   `gate-small-change-natural` and requires for the hold case the check sentence at the end and no branch sentence.
   `docs/specs/eval.md` row `gate-default-branch-hold`: "`gate-small-change` on main" becomes "`gate-small-change` on main without
   its branch sentence" (no other eval.md wording mentions the sentence; a check of the token count keeps the file under 5,000).
   Fixture, scaffold, `case.yaml`, manifest and the nine graders are byte for byte unchanged; no hash file pins the prompt bytes
   (checked: only the two tests above compare it).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Entry rule | `tests/skills.test.js` | the entry | contains the sentence; every counterexample fails the pin | a changed pinned sentence |
| Build | `tests/skills.test.js` | Build | "edit unasked default branches" with the exception ban | the old unconditional ban or a missing "unasked" |
| Budgets | `node tests/devflow-token-budget.cjs` | the skills | entry at most 533, Build at most 500, workflow under 5,000 | another cap changed |
| Contract | `tests/skills.test.js`, `tests/links.test.js` | the docs | skills spec row and sentence match the script; packaging lists the case as Advisory | a changed grader or fixture, or a hold prompt change beyond the one sentence |

## Contracts changed
The branch rule of [workflow](../../specs/workflow.md#branch-edge-cases), the release evidence classes of
[packaging](../../specs/packaging.md#release-evidence) and the entry cap of [skills](../../specs/skills.md#budgets).

## Preservation
Hooks, eval fixtures, graders and other cases, other skills and `approval` records are unchanged, shown by the diff touching only the
paths above.
