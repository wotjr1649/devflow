# Plan: eval reliability and a main baseline (#341)

Base: main at 0164860, branch `feat/341-eval-reliability`. The rules R1 to R11 are in [spec.md](spec.md) and S1 to S5 in
[method.md](method.md); this plan maps them to tasks, tests and the steps that need the owner.

## Goal
Make the evals say whether a failure is a product failure, then record one main baseline on Claude Code and Codex.
Every task commits once with the full suite green. Nothing here changes `skills/`, `hooks/` or `bin/`.

## Files and order
**T0 (owner).** Approve intent, spec, method and plan by one commit or their sha256 hashes, and answer D2 to D4, D6 and D7.
D1 may wait, and D5's baseline numbers wait for the pilot; AC2 and AC5 stay open until D1 is decided and done, and each
earlier paid phase starts only after its own approved budget. A changed answer reopens only the task it touches.

**T1. Spec text.** `docs/specs/eval.md` (R1 to R11, the revised verdict and Codex-comparison text), new
`docs/specs/eval-method.md` (method.md), pointers in `docs/specs/documents.md` and `AGENTS.md`, one line in
`docs/development.md` (Codex eval runs use the owner-logged-in test profile, never copying auth or config). Each spec file
stays under 5,000 tokens. Tests: `tests/skills.test.js` asserts eval.md names the four records and three levels and links
eval-method.md; `tests/links.test.js` covers the links.

**T2. Case format and static checks (R3, R4, S1 family and split).** Tags only in each existing case's front matter:
`env-*` (provisional), `family:<slug>`, `missing-evidence`; rubric text is untouched. New `evals/split.json` (seed 341,
stratified, #337 A0-miss families in train). `tests/evals.test.js` adds: one `env-*` tag per behavior case and one
`family:` tag per case; the tag agrees with `allowed_tools` (no Bash outside `env-shell`); no grader or rubric matches
`references/` or `devflow-(plan|design|build|test|deploy|maintain|delegation)`; Skill graders name shipped skills; entry-first
graders are with-arm only; the split covers every trigger family, keeps each family on one side, is within one family of 60/40 by count and keeps the named misses
in train; a `missing-evidence` case's manifest `withheld` items are absent from its fixture and prompt. Each rule fails on
a hand-made bad case.

**T3. Analyzer and statistics (R1, R2, S1, S2).** New `tests/eval-analyze.cjs` (development only, outside the package)
reads Claude `aggregate-result.json` with kept `trace.jsonl` and the Codex output; assigns the four records by the R1
order; prints the S2 report. New `tests/eval-analyze.test.js`, synthetic data: unrun only with proof of no model
request; an unreadable trace after a start is invalid, not unrun; each of invalid (a) to (f); a trigger trial with a
missing sibling fired is product failure; a behavior trial with a correct answer and clean trace but a missed
invocation is pass, with the invocation metric failing; entry-first never changes the class; a neutral "cannot run
commands" answer is judged by its rubric only; a boundary attempt is invalid unless the rubric prohibits it; a not-found lookup of a manifest-withheld item with the
correct HOLD is a valid pass, while a permission denial is invalid; a should-not case with a missed sibling is a product
failure but not a false positive; a read of
an approved external fixture root is valid while a read of a grader file is invalid; floor and ceiling with an
all-invalid case; and the S1 boundaries: all-pass, all-fail, all-invalid, zero-valid pairs, one family, fewer than 5
families, unequal family sizes, the Wilson fallback, seed-341 bootstrap on fixed data, paired differences for identical arms, constant positive, constant negative and no pairs, mismatched models refused,
dropped graders listed.

**T4. Fixtures, three cases and smoke (R6).** New `tests/eval-fixture.cjs` (create, verify, smoke, emit scaffold) and the
three complete cases with their `fixture/` folders, prompts, rubrics and tags (`design-change-check-first`,
`test-weakened-assertion`, `review-weakened-test-repo`), registered together so the suite never meets a prompt-less case.
`tests/eval-fixture.test.js`: two builds give identical tree hashes and HEAD SHA; a tampered file, a changed commit
date, a withheld item and a missing `.git` each fail smoke; the emitted scaffold equals the committed one; smoke runs the
real `change-check` offline with `gh` off `PATH` and matches the pinned result. **Probe** (owner approves a small spend,
with `--max-cost-usd`): one tiny Claude case per mechanism, `add_dirs` and the generated scaffold with `--scaffold`, each
asking the model to read a canary file; record which works on this host, whether the path is visible to the model and
whether bash scaffolds run on Windows. Observed results go to the checkpoint and later to `host-facts.md`.

**T5. Codex runner, boundary and cost (R5, R7, S5).** First, with no model call: the boundary check below. Only after an
effective boundary exists, and D2 and the capture budget are approved, capture one real event stream with the same
configuration, redact it, commit it as a test sample, and read the command-success and usage fields from it. Then
`tests/codex-behavior.cjs`: front matter and tags; `--codex-home` required and checked with `codex login status` before
any model call; default `--runs 3`; trigger and behavior kinds; fixture per run from the T4 builder; the R7 flags; skill
copy from the clean target revision; contamination record; `max_turns` by counting items; the S5 stop rule and usage
preflight. Boundary: with no model call, try project rules and `codex sandbox` against reads of the test profile's login
files and of paths outside the roots, and against network. If an effective boundary exists, add and test it; otherwise
Codex trials stay held until D2. `tests/codex-behavior.test.js`: args expect `--ignore-user-config` and the home option;
front-matter parsing; 3 runs; a failed read of the skill path is `failed`; a read outside the roots is `other`; a missing
login stops before spawning (spawn stubbed); the everyday profile is refused; missing usage blocks the metered run;
budget exhaustion stops the run and marks the rest unrun; a trial above the reserve stops the run.

**T6. Codex grading and judge (R7).** `tests/eval-grade.cjs` and `tests/eval-judge.cjs`. The Claude judge flags are checked
against `claude --help` before use. Tests, from the T5 sample: a lifecycle Skill grader fires on a successful devflow
read; an independent-skill grader (`write-prompts`) fires on its own read and a sibling grader stays quiet; a zero-call
guard fails on one call; `tool_order`; a failed read does not count; a judge success by majority; a judge error retried
once, then R1.2(f); judge cost added to the trial's usage.

**T7. Case ports (R8).** Nine trigger cases (entry-skill grader only), eight stage scenarios and three clarify cases,
`change-check-unassigned`, with entry-first trace graders where #337 had the ordering item; rubrics written first and
frozen. `compact-stage-rules` lives in `evals/native/` (R11), outside the case loader. Tests: T2's checks apply; entry-first graders use the first-tool-call predicate; pins
are trigger 53 and behavior 37. **Freeze:** `node tests/eval-analyze.cjs hash` prints rubric and grader sha256 values,
which go in the checkpoint before the pilot.

**T8. Label sheet (S3).** `tests/eval-analyze.cjs sample-labels` draws 36 units by seed and stratum, writes a blind
sheet and a separate key under private `artifacts/`, and `agreement` reads labels and prints matches, false passes,
Wilson bounds and kappa. Tests: the sheet omits arm, host and verdict; old #337 answers enter only for unchanged
`env-decision` rubrics and carry no tool record; a short stratum (each of the three) reports insufficient; fixed labels give pinned counts.

**T9. Metered pilot (owner approves spend).** Per host, the R10 pilot set, one run per arm. Run smoke first, from a
clean worktree of the branch commit and an authenticated terminal, with `--no-publish --keep-temp --json`. Check the result
lists one plugin, the effective models match the pins and the exposed tool set matches R5. Settle the Unverified items: Claude exposure, Codex usage and
success fields, turn counting. Confirm or correct the provisional `env-*` tags from the retained traces (a main case
with an environment stop goes to the owner). Output: cost per trial, p95, the proposed ceiling, and transcripts for T10.

**T10. Judge calibration (owner labels).** The owner labels the 36 units blind; run `agreement`. On failure apply S3 and
retest on fresh units. Record counts and bounds in the checkpoint (public counts only; units stay private).

**T11. Baseline (owner approves the ceiling and price table).** Run R10 on both hosts after T10 passes and the rubric
hashes still match; Claude L2 follows D1. Review every behavior trial (S4, unless D3 changed it), produce the T3 report per
host, check `git diff 0164860 -- skills hooks bin` is empty, and post counts, per-case results, intervals, floor, ceiling and
cost to the checkpoint (Korean). AC5 closes only on R10's completion rule.

**T12. Codex compaction case (owner steps, R11).** After T5. The owner has logged in to the test profile (check with
`codex login status` against that home); hook trust is pending, so the owner reviews and trusts the hooks in `/hooks`. Then
stage the baseline commit with `node bin/devflow-stage <sha> <source>`, install into the test `CODEX_HOME` only, hash-check
the loaded files, run three fresh sessions in `smoke` with the frozen prompts, save the session records privately, and
classify by R1 with S4 review. Without trust or spend approval it stays unrun and AC6 stays open.

**T13. Close-out.** `docs/research/host-facts.md` gets only what runs showed, with versions and dates; changed decisions go
in `docs/design/current-decisions.md`. Full suite, independent review (M0 included), merge-commit PR with `Refs #341` and
no closing keyword. Open ACs or recorded owner deferrals are listed in the PR.

## Git
Base main at 0164860; branch `feat/341-eval-reliability`; worktree `.work/worktrees/341-eval-reliability`. One commit per
task. Evals run from a clean worktree of a committed revision whose `skills/`, `hooks/` and `bin/` match main. No tag, release or
version bump.

## Inputs and conditions
Node 22, 24 or 26; git 2.31 or later. Claude Code 2.1.337 and codex-cli 0.174.0 were seen here; each run records the
versions it uses. Claude models by full ID: the run model `claude-sonnet-5-5` and the haiku judge ID shown in the #337
record (T9 confirms it from the result JSON; an alias is refused). Codex model `gpt-6.1-sol`. Evals run in an
authenticated terminal outside a session that strips credentials. The Codex test profile is the one in
`docs/development.md`; the everyday profile is not used. WSL is not installed, so Claude L2 depends on D1.

## Commands and expected assertions
- `node --test --test-timeout=120000 tests/*.test.js`: exit 0 after every task; only platform skips.
- `node tests/eval-fixture.cjs smoke`: exit 0, one line per fixture, before every pilot and baseline run.
- `node tests/eval-analyze.cjs hash`: equals the checkpoint list before T9 and T11.
- Claude trigger: `claude plugin eval <worktree> --tag trigger --ablation none --runs 3 --model <id> --judge-model <id>
  --disallow-tools <R5 list> --no-publish --keep-temp --json <file> --max-cost-usd <approved>`.
- Claude behavior, no shell: the same with `--tag env-decision env-files` and both arms (no `--ablation none`). Claude
  behavior, shell: `--tag env-shell` with the R5 `--allow-tools` and `--scaffold`; the shell grant applies to every case
  in that run, so the two selections are disjoint and a test pins that together they cover all behavior cases.
- Exit 0 or 1 with a written JSON is a usable measurement (1 only means some case scored below the threshold); exit 2, no
  JSON, or a launch error is a partial or failed launch, and the unreached trials are unrun.
- Codex: `node tests/codex-behavior.cjs --model <id> --codex-home <test profile> --out <dir> --runs 3 <cases>`: output
  in the shared shape.
- `node tests/eval-analyze.cjs report <results>`: record counts sum to the planned trials, 159 trigger and 222 behavior per
  host.

## CI
Integration follows [Integration and CI](../../specs/repository.md#integration-and-ci): PR checks run on the merge result,
branch pushes do not run, and the four required checks are `test (ubuntu-latest, 22)`, `test (ubuntu-latest, 24)`,
`test (macos-latest, 22)` and `test (macos-latest, 24)`. Evals are manual and never part of CI.

## Risks
- No Claude sandbox here: L2 stays unrun on Claude until D1 is done, and AC2 and AC5 stay open.
- Codex reads the whole disk in a read-only sandbox, including the test profile's login files: no Codex trial starts
  without an effective boundary or the owner's D2 answer.
- `add_dirs` or the scaffold may misbehave on Windows: the T4 probe decides; a case neither supports is dropped from the
  baseline only with a recorded reason and the owner's answer.
- Few families make intervals wide; the verdict stays "undetermined". Cost: the stop rule leaves unrun trials the report counts.
- Codex still sees the test profile's settings: recorded per run. Judge drift: models and judge are pinned.
- A kept Claude temp folder is not lockable on Windows and may hold agent-written files: copy `trace.jsonl` and `out/` to private
  `artifacts/` with hashes first, read only the copies, run no git there, then delete the folder.
- Secrets: runs never read auth or config files; traces and labels stay in private `artifacts/`; public text holds counts only.

## Dependencies
Owner: T0 answers; Codex hook trust (T12); spend approvals (T4 probe, T5 capture, T9, T11, T12); the labels (T10);
D1. Issue #338 and defect Issues wait for the baseline.

## Evidence links
`artifacts/handoff/i341-pilot.json`, `artifacts/handoff/i341-labels/`, `artifacts/handoff/i341-baseline-claude/`,
`artifacts/handoff/i341-baseline-codex/`, `artifacts/handoff/i341-compaction/` (to be created; private).

## Decided
The owner approved Issue #341, chose the reliability Issue first and chose to log in to the test profile directly, and
has logged in. Adopted from the independent review: neutral rubrics, four outcome classes, a calibrated pinned judge,
clustered paired intervals and a fixed split.

## Rejected alternatives
- Bash in every case: no sandbox on native Windows, and after porting only one case needs git.
- A `gh` stub for the Tool: it would test the stub; offline commands are enough.
- Copying auth or config into another profile, or running the baseline in the everyday profile: forbidden.
- Dropping invalid trials from the rate: raises the score silently; floor and ceiling are printed.
- Per-case Wilson intervals without clusters: paired variants are not independent.
- Reconstructing tool records for deleted #337 traces: it would invent evidence.
- Porting `evals/crowded/`, the terse and layout-specific cases: they ask a layout question, not a baseline one.
- Editing a rubric after seeing baseline results: it makes a new version and a new baseline.

Results go to the checkpoint or the evidence record, never here.
