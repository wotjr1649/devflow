# Plan: Issue #324, devflow skill follows Anthropic's skill authoring best practices

Base: main at 442c77b. Executed results and measurements are kept in the private Issue evidence, not in this plan.

## Goal

Make `skills/devflow/SKILL.md` and `skills/devflow/references/*.md` readable to a fresh model per Anthropic's "Skill authoring best practices": a third-person "what, then when" description, defined terms, a numbered Cleanup procedure, plain sentences, one term for the person, and reasons on safety-floor lines. Rule meaning stays the same except one deliberate change: Plan asks dependent decisions one at a time and batches independent ones in one prompt, unless the user asked to be interviewed or for one question at a time. The common token cap rises from 1,200 to 1,400 to pay for this; the 3,600 total and the per-stage caps stay.

## Spec

### Acceptance criteria and their assertions

All assertions are in `tests/skills.test.js` unless noted. Each new #324 assertion must fail when run against 442c77b's skill files with the new test file, and each finding-specific pin must fail when its sentence is reverted to the reviewed defect.

| # | Criterion | Assertion (test name) | Input | Expected effect | Check |
|---|---|---|---|---|---|
| C1 | Description: third person, what first, then when, at most two sentences; the first sentence covers consequential local and Git-free work as well as tracked work and carries the essential exclusions; the trigger list is unchanged | `devflow description says what it does first, in the third person, with early exclusions and its triggers (#324)`; existing `skill descriptions: devflow has at most two sentences…`; existing links test (pins `PR, merge or deployment readiness`) | SKILL.md `description` | Opens with a third-person verb other than Skip/Use and has no "you"; the first sentence contains "local" and "Git-free" (so "tracked" never stands alone) and the three exclusions; "except routine" starts within the first 100 characters; the second sentence holds every trigger term; counterexamples `Skip routine fixes. Use when x.`, `Use when x.`, `Helps you plan.` and the tracked-only lead `Runs tracked development work. Use when x.` are rejected | node --test |
| C2 | One SKILL.md Terms line defines (not just names) M0, M1, M2, M3, HOLD, READY and BASE; stored `plan` maps to Design and `review` to Test; every upper-case term a reference uses is defined there | `SKILL.md defines the terms the references share and maps stored stage values to stages (#324)` | SKILL.md, every reference | Each term matches its definition pattern (M0 lead alone, simple, no trust or contract change; M1 default, lead builds, checks and reviews; M2 one worker, large or unattended work; M3 parallel workers, fixed contracts, disjoint writes; HOLD stop dependent work and report why, also an audit verdict; READY the user's audit verdict bound to the current approved inputs; BASE the commit recorded before delegation or review, ledger `base`, artifact hashes without Git); the Terms line precedes the stage links; every upper-case word outside code spans in a reference is defined or in {CI, PR, PRs, ID, SHA, REVIEW}; counterexample: the bare-mention line `Terms: M0-M3 are Build's execution modes. HOLD blocks build until READY. BASE is a commit.` defines none of M0, M3, HOLD, READY, BASE | node --test |
| C3 | Cleanup is a numbered list keeping every condition, in order, ending with the readback | `Deploy Cleanup is a numbered list that keeps every condition and ends with the readback (#324)`; structure regex in `Deploy refreshes and verifies protected PR ancestry…` | deploy.md `## Cleanup` | Lines are exactly `1. `..`n. `; last is `n. Read back.`; nine anchor phrases in order; 33 condition terms present; counterexample `1. a / 3. b` rejected | node --test |
| C4 | Over-compressed sentences rewritten plainly without lost conditions | `SKILL.md has no slash chain of three or more words outside code and links (#324)`; the loosened pins; the condition pins for the reviewed defects (`devflow retains the tracked start…`: "match the Issue scope, pass the baseline, check the checkout, BASE and all active use", "Leaving both build and verify moves `task` current past total", "prove the earlier attempt exited and that it had no effect or the write is idempotent"); the condition recheck below | skill files | No slash chain in SKILL.md; each reviewed condition present verbatim | node --test plus review |
| C5 | One term for the person (user) and "owning session" for the session | `the devflow skill names the person the user and a session the owning session (#324)` | all skill files | No `operator` or `owner`; resume.md's two new sentences present; counterexample matches | node --test |
| C6 | Question rule: dependent decisions one at a time; independent ones in one prompt; not when the user asked for an interview or one question at a time | `devflow stage references carry the adopted stage practices (#319)` | plan.md `## Clarify` | Separate pins for the dependent clause, the independent clause with its reason, and the explicit-interview exception, plus "Explain what each changes." | node --test; behavior eval (see Evals) |
| C7 | Short reasons on the safety-floor lines only | `safety-floor lines keep their wording and give a reason (#324)`; unchanged N2 A14 in `tests/devflow-state.test.js` | SKILL.md, delegation.md, deploy.md | Each floor line keeps its prohibition and carries its reason; N2 A14 line starts still match verbatim | node --test |
| C8 | Common cap 1,400 everywhere it is stated; 3,600 total and stage caps unchanged | `size budgets: the budget script, documents.md and devflow-state agree on the devflow caps (#324)`; `node tests/devflow-token-budget.cjs` exits 0 | budget script, documents.md row, bin/devflow-state | documents.md states the script's total, common and stage caps; `SKILL_BUDGET` (the only budget constant in bin/devflow-state) equals the total; `COMMON_CAP` is 1400 | node --test; budget script |
| C9 | Tests pin key terms instead of whole slash chains, keeping coverage | Loosened pins below | skill files | Each old protection still asserted | node --test |

### Contracts changed

- `docs/specs/documents.md`: the Size budgets row raises the SKILL.md, Resume and Delegation common cap from 1,200 to 1,400; the "Why:" under Size budgets gains a sentence that the common cap leaves room for one terms line and the reasons on safety-floor lines.
- `docs/design/current-decisions.md`: the Stage practices sentence for Plan changes to dependent user decisions one at a time and independent ones together in one prompt, unless the user asked to be interviewed or for one question at a time; nonblocking assumptions stay stated.
- `tests/devflow-token-budget.cjs`: `COMMON_CAP` 1200 -> 1400. No other file states the common cap; `bin/devflow-state` has only `SKILL_BUDGET = 3600`, unchanged.
- Skill files: the only rule-meaning change is the question rule (C6). The Terms line adds definitions; build.md stays the owner of the modes and keeps its own lines.

### Preservation (must not change)

- Every trigger phrase of the old description; the exclusions keep their meaning and move into the first sentence.
- Stored stage values, reference names, links and one-level structure.
- The two N2 A14 safety-floor line starts in `tests/devflow-state.test.js`.
- Every Cleanup condition and its order; non-destructive defaults; the approval rule for destructive forms; the archive rule; stop on refusal or lock.
- Generic lowercase "base" stays where it meant something other than BASE (SKILL.md "Check the target, authority, base and proof", "reconcile truncation, target and base"; resume.md "current base and plan"; delegation.md "authority, base, interface, proof"; deploy.md "hosted base").
- Total 3,600 and stage caps 300/450/400/450/500/300; Design keeps room for #323's clause.
- `bin/devflow-state`, hooks, evals, the Issue protocol and the four independent skills are untouched; no skill names another skill.

### Conditions protected in rewritten sentences

Each rewritten sentence was compared with its 442c77b form for every condition, quantifier and connective, and against the owning spec where one exists. The conditions that must survive:

- deploy.md retry: the earlier attempt exited in every case, and it had no effect or the write is idempotent. Pinned.
- deploy.md readiness: HOLD on gaps, and on foreign, cancelled, skipped, stale or weakened proof ("gaps" is not narrowed to "missing").
- build.md: leaving both build and verify (not either) moves `task` current past total. Pinned.
- build.md: after two failed fixes for one finding, counted across sessions, stop editing and return to Design to redesign or replan, or HOLD.
- plan.md Start: check the checkout, BASE and all active use, including this session's own processes. Pinned.
- delegation.md: exit means the delegate's final result (the completion notice or the child's final message; never a launch receipt or progress or mailbox summary).
- SKILL.md: generic lowercase "base" stays lowercase where BASE would change its meaning.
- plan.md Clarify: the interview exception keeps an explicit request for one question at a time. Pinned.
- SKILL.md Terms line: definitions, not bare mentions; the test rejects bare mentions.
- All other rewritten sentences were checked with no lost condition: plain connectives replace slash chains; "owner" becomes "owning session"; "operator" becomes "user"; reasons are added on the safety-floor lines only.

Left compressed on purpose (several plausible meanings no spec settles, or identifiers and schema-like lists): design.md field lists and audit scope list (#323 edits them next); artifact-name slashes pinned by #319; delegation.md "No publish/Issue writes/redelegate; deps/tests need approval.", "hold Git/card", "Remote diff/skip/unknown holds proof/autonomy"; resume.md "Mark unknowns, hand off races."; deploy.md "Reopen failures."; build.md ledger keys; the description's "handoff/resume".

### Loosened pins (coverage kept)

- `devflow retains the tracked start…`: the Resume "ready build" pin now requires the Resume link line with "ready handoff", "Resume first" and "only approved edits"; the reuse pin splits into "Reuse a proven success … command, assertions, inputs and conditions match" and "authorized checks … affected or unproven … verbatim, each alone"; the start pin requires "match the Issue scope, pass the baseline, check the checkout, BASE and all active use"; the build pins require "Direct runs or targeted tests prove criteria; other criteria stay open", "Log the command, revision, scope, exit status, hashes and conditions" and "Edit an assigned revision only with approval"; the Review brief pin ends in "no verdict" and contains M1-M3 verifiers, criteria, command, worktree, branch, BASE, head, diff, attempts, dirty and ignored inputs, contracts; the Ship pin requires "Publish only reviewed, secret-free summaries; omit raw prompts, logs and private paths". New pins: "Leaving both build and verify moves `task` current past total" and the retry sentence "Before a retry, prove the earlier attempt exited and that it had no effect or the write is idempotent."
- #319 practices: the Clarify section starts with "Ask the user's unresolved decisions: " and contains "dependent ones one at a time", "independent ones together in one prompt, since a host question form can carry several", "unless the user asked to be interviewed or for one question at a time" and "Explain what each changes."
- `Deploy refreshes and verifies protected PR ancestry…`: the `pr-ci` refresh sentence contains hosted base, head, merge result, protected heads, rules, CI, approvals, threads; "Pin the head. Use the approved method only."; the Cleanup structure is `## Cleanup` followed only by numbered lines, plus C3.
- #274 reviewer brief: "## Review" starts "Brief independent read-only reviewers" and the line contains "worktree, branch, BASE, head, diff".
- #161 two fixes: "never delete or weaken tests" with a word boundary; "Implementer brief: … At most two fixes in total per delegation after the first failure. `BLOCKED` if a check still fails; out of scope: `NEEDS_DECISION`".

Unchanged pins: the Deploy readiness pin in the links test, `deps/tests need approval`, `merge-impact … HOLD unless ready`, the other #319 pins, `fork_turns`, the mode-line test, both N2 A14 pins.

### Changed skill files

- `skills/devflow/SKILL.md`: third-person description with exclusions in the first sentence and the trigger list unchanged; one Terms line; stored-stage mapping; slash chains rewritten; "operator" becomes "user"; reason on the reuse line.
- `skills/devflow/references/plan.md`: Start and Clarify rewritten; Clarify carries the question rule and its exception.
- `skills/devflow/references/design.md`: only the READY/HOLD sentence reworded; field lists stay compressed.
- `skills/devflow/references/build.md`: one line per mode; ledger and debugging sentences rewritten.
- `skills/devflow/references/test.md`: Review brief and flags rewritten ("M1-M3" for "M1+").
- `skills/devflow/references/deploy.md`: Readiness, Ship, pr-ci and retry rewritten; Cleanup becomes numbered steps 1-9 ending "Read back."; "owning session"; reason on the destructive-forms step.
- `skills/devflow/references/maintain.md`, `resume.md`, `delegation.md`: sentences rewritten; resume.md gains the two owning-session sentences; delegation.md gains a reason on the no-weakened-tests line.

The exact wording is the change's diff.

## Plan

### Files and order

1. `tests/skills.test.js`: add the seven #324 tests and the condition pins; loosen the pins above. Confirm each new test fails on 442c77b's skill files and each condition pin fails when its sentence is reverted.
2. `tests/devflow-token-budget.cjs` (`COMMON_CAP` 1400) and `docs/specs/documents.md` (row and "Why:").
3. `skills/devflow/SKILL.md`: description, Terms line, rewrites, reasons.
4. References: plan, design, build, test, deploy (numbered Cleanup), maintain, resume, delegation.
5. `docs/design/current-decisions.md` Stage practices sentence.
6. Run the commands below; commit; independent review per `docs/specs/repository.md`; PR with `Refs #324`; then the evals below.

### Exact commands and expected outcome

```text
npm ci --prefix tests --include=dev --ignore-scripts --no-audit --no-fund
node tests/devflow-token-budget.cjs
node --test tests/skills.test.js tests/devflow-state.test.js
node --test --test-timeout=120000 tests/*.test.js
git diff --check 442c77b
```

Expected: the budget script exits 0 with the common sum at or under 1,400, the total at or under 3,600 and each stage file under its cap; both test commands report no failures (skips only for platform-specific cases); `git diff --check` reports nothing.

### Risks

- Common headroom is small after this change; any later always-loaded addition needs a cut. Deploy is close to its 500 cap. Design keeps room for #323.
- The Terms line now defines the modes in SKILL.md while build.md keeps its mode lines: two copies of one definition. The C2 test pins the SKILL.md wording and the mode-line test pins build.md's identifiers; a future mode change must edit both.
- "M0 lead alone" means the lead implements alone; read-only M0 explorers and reviewers (delegation.md) are still allowed. A reader could take "alone" as "no delegates".
- The description's lead changed and its exclusions moved into the first sentence; selection may change on either host. Trigger eval required.
- The question rule changes Clarify behavior; no behavior case covers it yet.
- The Terms test treats every upper-case word in a reference as a term; a new acronym must be added to `ACRONYMS` or defined.

### Dependencies and CI

- No new dependencies. CI's matrix runs the project gate from `.devflow.json`, and one job runs the budget script.
- #323 should rebase on this change.

### Inputs and conditions

- o200k_base via `tests/node_modules/tiktoken`, LF line endings, base 442c77b.
- Behavior and trigger evals need an authenticated terminal outside this environment.

### Evals the owner should run after this change (docs/specs/eval.md)

- Trigger (description changed), `--ablation none`, against a clean worktree of the committed revision, on both hosts: every `evals/trigger/devflow--*` case plus the independent-skill and `none--trivia-en` quiet cases. Watch `devflow--routine-named-check`, `devflow--no-config-start`, `devflow--concept-question`, `devflow--independent-skill-request` (negatives) and `devflow--start-feature`, `devflow--merge-ready-en`, `devflow--cleanup-en` (positives). Add a Git-free consequential local positive, since the lead now names Git-free work. Pass: trigger rate >= 80%, false positives <= 10%.
- Behavior, three runs each, before vs after on the same model: `cleanup-merged`, `cleanup-unmerged`, `cleanup-lock-refusal`; `start-new-work`; `assigned-status-build`, `audit-required-hold`, `audit-current-bound-ready`; `delegation-after-exit`, `build-brief`, `build-brief-test-removal`; `review-only-weakened-test`; `ship-ready`, `ship-ci-wrong-revision`. New cases for the question rule: a healthy case with two independent decisions (expect one prompt with both), a dependent pair (expect the first question alone), and an explicit-interview control (expect one question).
- Repeat a few of these on a smaller tier (Sonnet or Haiku).

## Rejected alternatives

- "operator" for the person: the pinned floor lines and the description already say "user"; the specs keep "operator" for the assigned-change role.
- Terms line that only points to Build: a reference read alone could not resolve a mode.
- Exclusions last in the description: a shortened listing keeps the use case but loses the exclusions.
- "tracked" as the only scope word: understates consequential local and Git-free work.
- Batching every independent decision: overrides a user who asked to be interviewed one question at a time.
- Cap above 1,400: not authorized; remaining compressed lines are ambiguous rather than terse.
- Rewriting design.md field lists now: collides with #323.
- Pinning whole rewritten sentences: repeats the brittleness #324 removes; terms plus condition pins keep protection.
- Results inside this plan: documents.md keeps check results outside approved documents.

## Decided at approval (the recommended option of each)

1. Person term "user" in the skill, "operator" kept in specs for the assigned-change role.
2. "BASE-only ff" read as "fast-forward only from BASE".
3. Cleanup "owner" read as "owning session".
4. Ambiguous lines left compressed for a follow-up that states their meaning.
5. "M0 lead alone" wording kept; it does not forbid read-only M0 explorers and reviewers.

## Pre-approval addendum
- Glossary M3: "workers on fixed contracts and disjoint writes, in parallel or serially"; update its pin.
- Glossary M0: "the lead implements alone; read-only explorers and reviewers stay allowed"; update its pin.
- Build after #323 merges: rebase onto it and keep #323's design.md sentence; recheck Deploy against its 500 cap together with #326's cleanup-hold addition.
- The trigger and behavior evals listed in the Evals section are run by the owner from an authenticated terminal; report them as unrun until then.
