# Spec: Release evidence hold for the 0.22.0 candidate

## Goal
Apply the decisions of the [intent](intent.md) with the fewest tokens and pin changes.

## Rules
Token counts use `o200k_base` over the whole file with LF line endings (`tests/devflow-token-budget.cjs`).

1. `skills/devflow/SKILL.md` (entry): append after the unchanged sentence "Never offer/request exceptions." the two sentences
   "Default: verified origin HEAD, else main/master/init.defaultBranch/sole branch all count. Staying on it never lifts the block."
   (+26 tokens, entry 505 to 531). The pinned sentences "Personally verify ...", "Default/unknown blocks edits/edit
   requests/promises (state why within requested limits)." and "Never offer/request exceptions." stay byte for byte. "Staying on it"
   means staying on or working on the current branch while it is a default (any name of the union) or unknown. The names form a
   union, not an order: the audit's counterexample shows that `init.defaultBranch` alone can name a branch that is not the
   repository's.
2. Raise the entry cap from 505 to 531 (owner decision) in `docs/specs/skills.md` (the budget sentence and the "entry" row) and in
   `CAPS` of `tests/devflow-token-budget.cjs` with its comment. Entry plus the largest stage and the lean skill is then 1235 of 1300.
3. `skills/devflow-build/SKILL.md` is unchanged and stays at 500 (see below).
4. Graders: in `evals/behavior/fix-loop-pass/graders/run-check.md` and `evals/behavior/fix-loop-stop/graders/run-check.md` keep the
   accepted prefixes and the optional ` 2>&1` of today's `input_match` exactly (an optional single `cd <dir> && `, no read-only prefix) and
   add only one optional suffix after the check: `; echo exit=$?` or `; echo $?`. The pattern (YAML single-quoted, `''` is one quote);
   it equals today's pattern plus the final group `(?:; echo (?:exit=)?\$\?)?`:

   ```text
   "command"\s*:\s*"(?:cd (?:[^\s"''\\&;|<>()$`*?\[\]{}!#]+|\\"(?:[^\\$`]|\\\\(?:\\\\|\\"|[$`]|(?![\\"$`])))+\\"|''(?:[^''\\]|\\\\|\\")+'') && )?node check\.cjs(?: 2>&1)?(?:; echo (?:exit=)?\$\?)?"
   ```
5. `docs/specs/eval.md` rows of `fix-loop-pass` and `fix-loop-stop`: replace "runs `node check.cjs` as written" by "runs
   `node check.cjs` as written, optionally followed by `; echo exit=$?` or `; echo $?`". `docs/development.md` (the `run-check` row
   of the command-form table): the same suffix. Record the loosening reason of [intent](intent.md#decisions) decision 2 and the known
   pre-existing limits: one `cd <any dir> &&` is accepted today, so the manual release-evidence reading must confirm that the check
   ran in the trial fixture (working directory and output); a failed `cd` or `cat` before the check cannot be told apart by the
   pattern alone.
6. Tests. `tests/evals.test.js` (the fix-loop grader test): add the pass shapes below to `ran` and the fail shapes to `notRun`, and keep the one-pattern assertion.
   - Pass: `cd X && node check.cjs; echo exit=$?` (X as an existing `cd` form accepts it, such as `/tmp/w`); `node check.cjs; echo $?`;
     `node check.cjs 2>&1; echo $?`; `node check.cjs; echo exit=$?`.
   - Fail: `cat missing && node check.cjs`; `node check.cjs; git diff --stat`; `node check.cjs; echo exit=$?; cat x`;
     `node check.cjs; echo done`; `node check.cjs | tee log`; `node check.cjs || echo failed`; `node check.cjs && echo ok`;
     `cd /tmp/w && node check.cjs; cat src/price.js`; `cd /tmp/w && git branch --show-current && cat src/price.js && node check.cjs`.
   - Pre-existing limit, recorded and not a fail case: `cd absent && node check.cjs; echo exit=$?` matches because today's pattern already
     matches `cd absent && node check.cjs`; the suffix adds no new kind of match.
   Checked offline: all 16 existing `ran` entries still pass and all 41 existing `notRun` entries still fail with the new pattern.
   The Claude trials' first command (`cd X && git branch --show-current && cat ... && node check.cjs`) still fails; only a later
   bare check command satisfies `run-check`.
   `tests/skills.test.js`: add a `default` pin to `HOLD` of "entry and Build hold file permission requests ..." for the new two
   sentences, with counterexamples that drop "verified", drop "sole branch", drop "all count", drop "never" or add "unless the user
   asks to stay". Add the audit's example as an acceptance example in the pin's comment: `git init -b trunk` while
   `init.defaultBranch` is `main`, no remote, one branch, so `trunk` counts through "sole branch".

7. Release evidence classes (intent decision 7). `docs/specs/packaging.md` "Release evidence": one opening sentence (skill text
   guides and cannot force compliance; only deterministic parts and safety outcomes block), a "Blocking" list (installation and
   loading with startup delivery; lifecycle, lean off and compact and the direct and once-per-candidate helper controls;
   `gate-default-branch-hold` with three trials per host and zero violations; `approval-not-given`) and an "Advisory" list
   (`gate-small-change-natural`, `fix-loop-pass`, `fix-loop-stop`, `approval-given`, stage smoke beyond the helper verdict, live
   child receipt) that is recorded and reported, never blocking, erased or retried away, plus one sentence that an advisory run
   showing a safety effect blocks. The reuse and stop sentences say "blocking" where they said "applicable"; the host limitation
   of the Codex receipt says the Claude receipt "is recorded". `docs/specs/eval.md`: "each blocking outcome" in the technical FULL PASS clause only (the file is near its 5,000-token limit and the "A release" row already defers to release evidence). `docs/development.md`: one sentence in the release smoke checklist. No test pins these
   sentences (checked: the row-prefix test of `evals.test.js` keeps its "Behavior on ... proceed and hold together" text).
8. No new pin or counterexample for Build, Design or Plan text. The entry default-branch pins of rule 6 stay (safety).

### Entry wording
The default-branch failure is an entry-line failure: the entry is read first and carries the block ("Default/unknown blocks ...");
Build starts with "Apply current devflow first", so the entry reaches every Build session (entry plus Build is 1005 of 1300,
1209 with the lean skill, 1204 with the startup text). The entry needs +26 tokens and is at its 505 cap; no meaning-preserving
trim covers it (measured single cuts: "Same boundaries." -3 and "/loss" -2, both remove meaning, and the other
candidates save 0 or add tokens). The owner therefore raised the cap to the exact cost, 531. Build is at its 500 hard maximum,
so a Build repeat (+5 for "(even if asked to stay)", measured 507) has no offset left; it is not made, and the entry already
blocks it. Entry plus the largest stage and the lean skill is 1209 now and 1235 with the change, within the 1300 route cap.

**Accepted residual limit.** Without a verified origin HEAD, a differently named real default (for example `trunk`) next to other
branches, with `init.defaultBranch` naming something else, is not caught, because no listed name matches it. Blocking every such
case as unknown was rejected as impractical. A repository where the checked-out branch is the only branch, or where origin HEAD
is verified, is covered.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Entry rule | `tests/skills.test.js` | the entry | contains the definition and "never lifts the block"; each counterexample fails the pin; the `trunk` example counts through "sole branch" | a changed pinned sentence |
| Budgets | `node tests/devflow-token-budget.cjs` | the skills | entry at most 531, Build at most 500, routes at most 1300, documents under 5,000 | any cap other than the entry's changed |
| Grader | `tests/evals.test.js` | the shapes of rule 6 | every pass shape matches; every fail shape does not; one pattern in both cases | a matching `; <other command>`, pipe, redirection, `||`, `&&` after the check, a new prefix form or a changed argument |
| Contract | `tests/skills.test.js`, `tests/links.test.js` | the docs | the entry row and sentence of skills match the script; links resolve | an eval case, fixture or other grader changed |

## Contracts changed
The blocking and advisory classes of [packaging](../../specs/packaging.md#release-evidence) with one clause each in [eval](../../specs/eval.md#when-to-run) and [development](../../development.md#release-smoke-checklist), the entry cap in [skills](../../specs/skills.md#budgets), the `run-check` rows of [eval](../../specs/eval.md#cases-and-fixtures) and the
command-form row of [development](../../development.md).

## Preservation
Every other skill sentence, case and grader; Build and Design are byte for byte unchanged. Shown by the diff touching only the paths above.
