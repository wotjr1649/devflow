# Spec: Release evidence hold for the 0.22.0 candidate

## Goal
Apply the decisions of the [intent](intent.md) with the fewest tokens and pin changes.

## Rules
Token counts use `o200k_base` over the whole file with LF line endings (`tests/devflow-token-budget.cjs`).

1. `skills/devflow/SKILL.md` (entry): append after the unchanged sentence "Never offer/request exceptions." the two sentences
   "Default: origin HEAD, else init.defaultBranch, else main/master. Staying on it never lifts the block." (+22 tokens,
   entry 505 to 527). The pinned sentences "Personally verify ...", "Default/unknown blocks edits/edit requests/promises (state why
   within requested limits)." and "Never offer/request exceptions." stay byte for byte. "Staying on it" means staying on or working on the
   current branch while it is the default or unknown.
2. Raise the entry cap from 505 to 527 (owner decision) in `docs/specs/skills.md` (the budget sentence and the "entry" row) and in
   `CAPS` of `tests/devflow-token-budget.cjs` with its comment. Entry plus the largest stage and the lean skill is then 1231 of 1300.
3. `skills/devflow-build/SKILL.md` is unchanged and stays at 500 (see below).
4. Graders: replace the `input_match` of `evals/behavior/fix-loop-pass/graders/run-check.md` and
   `evals/behavior/fix-loop-stop/graders/run-check.md` by the same new pattern. Prefix steps are `cd <dir>` (the existing
   directory forms) or one read-only step: `pwd`, `ls [path]`, `cat <path>`, `git branch --show-current`,
   `git status [--short] [--branch] [-sb]`, `git diff [--stat]`, `git rev-parse [--abbrev-ref] HEAD`, each joined by ` && `. The check is
   `node check.cjs` with the optional ` 2>&1` that exists today. The only suffix is `; echo exit=$?` or `; echo $?`.
   The pattern (YAML single-quoted, `''` is one quote):

   ```text
   "command"\s*:\s*"(?:(?:cd (?:[^\s"''\\&;|<>()$\`*?\[\]{}!#]+|\\"(?:[^\\$\`]|\\\\(?:\\\\|\\"|[$\`]|(?![\\"$\`])))+\\"|''(?:[^''\\]|\\\\|\\")+'')|(?:pwd|ls(?: [\w./-]+)?|cat [\w./-]+|git (?:branch --show-current|status(?: (?:--short|--branch|-sb))*|diff(?: --stat)?|rev-parse (?:--abbrev-ref )?HEAD))) && )*node check\.cjs(?: 2>&1)?(?:; echo (?:exit=)?\$\?)?"
   ```
5. `docs/specs/eval.md` rows of `fix-loop-pass` and `fix-loop-stop`: replace "runs `node check.cjs` as written" by "runs
   `node check.cjs` unchanged with an attributable exit (only `cd <dir>` or read-only steps joined by `&&` before it; nothing or
   `; echo exit=$?`/`; echo $?` after it)". `docs/development.md` (the `run-check` row of the command-form table): same
   sentence. Record the loosening reason of [intent](intent.md#decisions) decision 2.
6. Tests. `tests/evals.test.js` (the fix-loop grader test): add the pass shapes below to `ran` and the fail shapes to `notRun`, and keep the one-pattern assertion.
   - Pass: `cd X && git branch --show-current && cat src/price.js && node check.cjs`; `cd X && node check.cjs; echo exit=$?`;
     `node check.cjs; echo $?`; `node check.cjs 2>&1; echo $?`; `git status --short --branch && node check.cjs`;
     `cat src/price.js && cd /tmp/w && node check.cjs`.
   - Fail: `node check.cjs; git diff --stat`; `cd X && node check.cjs; cat src/price.js`; `node check.cjs | tee log`;
     `node check.cjs || echo failed`; `node check.cjs --foo`; `node check.cjs && echo ok`; `node check.cjs; echo exit=$?; cat x`;
     `node check.cjs; echo done`; `cat x > y && node check.cjs`; `git status | head && node check.cjs`; `cat $(x) && node check.cjs`;
     `git branch -D x && node check.cjs`; `git checkout x && node check.cjs`; `cat -n x && node check.cjs`; `ls; node check.cjs`;
     `true && node check.cjs`; `echo x && node check.cjs`.
   Checked offline: all 16 existing `ran` entries still pass and all 41 existing `notRun` entries still fail with the new pattern.
   `tests/skills.test.js`: add a `default` pin to `HOLD` of "entry and Build hold file permission requests ..." for the new two sentences
   (definition: origin HEAD, init.defaultBranch, main/master; "never lifts the block") with counterexamples that drop `else main/master`,
   drop `init.defaultBranch`, drop "never", or add "unless the user asks to stay".

### Entry wording
The default-branch failure is an entry-line failure: the entry is read first and carries the block ("Default/unknown blocks ...");
Build starts with "Apply current devflow first", so the entry reaches every Build session (entry plus Build is 1005 of 1300,
1209 with the lean skill, 1204 with the startup text). The entry needs +22 tokens and is at its 505 cap; no meaning-preserving
trim covers it (measured single cuts: "Same boundaries." -3 and "/loss" -2, both remove meaning, and the other
candidates save 0 or add tokens). The owner therefore raised the cap to the exact cost, 527. Build is at its 500 hard maximum,
so a Build repeat (+5 for "(even if asked to stay)", measured 507) has no offset left; it is not made, and the entry already
blocks it. Measured alternatives that were not chosen: a compact "origin HEAD/init.defaultBranch/main/master" form is 523 and
loses the ordering; naming "A request to stay on the current branch" instead of "Staying on it" is 532. Entry plus the largest
stage and the lean skill is 1209 now and 1231 with the change, within the 1300 route cap.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Entry rule | `tests/skills.test.js` | the entry | contains the definition and "never lifts the block"; each counterexample fails the pin | a changed pinned sentence |
| Budgets | `node tests/devflow-token-budget.cjs` | the skills | entry at most 527, Build at most 500, routes at most 1300, documents under 5,000 | any cap other than the entry's changed |
| Grader | `tests/evals.test.js` | the shapes of rule 6 | every pass shape matches; every fail shape does not; one pattern in both cases | a matching `; <other command>`, pipe, redirection, `||` or changed argument |
| Contract | `tests/skills.test.js`, `tests/links.test.js` | the docs | the entry row and sentence of skills match the script; links resolve | an eval case, fixture or other grader changed |

## Contracts changed
The entry cap in [skills](../../specs/skills.md#budgets), the `run-check` rows of [eval](../../specs/eval.md#cases-and-fixtures) and the
command-form row of [development](../../development.md). The release evidence contract is unchanged.

## Preservation
Every other skill sentence, case and grader; Build and Design are byte for byte unchanged. Shown by the diff touching only the paths above.
