# Plan: devflow entry skill and stage skills (#337)

> Not adopted. The two-host comparison (AC4) missed its thresholds, so only Task A0 merged; see
> [Entry points and stages](../../design/current-decisions.md#entry-points-and-stages). This file records the evaluated
> proposal and is not a current contract.

## Goal
Build the [spec](spec.md) in two steps: A0, the #332 wording fixes in today's layout (the reference arm), then the
layout change on top. Prove both with tests and CI, then let the user's two-host comparison of A0 and the head decide
adoption: the change merges only if the head meets AC4 and AC5. Results go to the checkpoint, never here.

## Files and order
1. Commit this plan and spec after the publication check. The user approves the commit with O1-O8; an independent
   read-only audit of plan and spec runs first if O8 asks for one.
2. Task A0, wording in today's layout (AC1), one commit: `skills/devflow/SKILL.md` and its references per c58506e
   W1-W6 and W14 with R5; `docs/specs/ledger.md` link to `references/build.md#unattended-work`;
   `tests/skills.test.js` (T1-T5, T11, T12, T15; moved pins), and every other assertion pinned to replaced wording,
   found by searching `tests/` for each replaced sentence, its obligation kept: `tests/devflow-state.test.js` :1688
   (the Issue I/O sentence: the Tool comes only from the user or a valid card, never from a search) and :595 (both
   mode switches, `autonomous` and `interactive`, with the reason on stdin, in W3's
   `mode <issue> autonomous|interactive < reason` form). The old budget script and caps apply (draft
   measurements: `git show c58506e:docs/changes/i332-quality-grade/plan.md`). No layout, guard, Done, CLI or hook
   change.
3. Task A, layout (AC1): `git mv` each reference to `skills/devflow-<stage>/SKILL.md` and the assets to
   `skills/devflow-design/assets`; R2 and R3 text; seven `agents/openai.yaml`; `tests/skills.test.js` (S1-S3, S6),
   `tests/devflow-token-budget.cjs`, the `SKILL_BUDGET` constant, documents.md (budget row, Skill descriptions,
   Lifecycle skills, layout and lessons links), and every link to a moved file so `tests/links.test.js` keeps
   passing: AGENTS.md, README.md, SOURCES.md, docs/development.md, docs/design/overview.md, current-decisions.md (:138
   to `devflow/SKILL.md#handoff`, :213), lifecycle.md, orchestration.md, ledger.md (R5), profile.md, repository.md.
   Also in Task A, because the layout breaks them: the mode test's enumeration of `references/`
   (`tests/devflow-state.test.js` :604, which then reads every lifecycle skill); doctor's `skills` check (R8's first
   item, keeping the missing-file and the plain-file-of-at-most-1-MiB protections, `tests/devflow-doctor.test.js`
   :67-95); packaging, formerly Task C (`scripts/build-plugin-package.cjs`, `tests/plugin-package.test.js` :19, S9).
4. Task B, CLI and hooks (AC2): `bin/devflow-state` (`STAGE_SKILLS`, Recheck line, stage-write replies,
   change-check `next`, runMode message, doctor's `version` check), `hooks/local-state.js`, `hooks/devflow-hook.js`;
   tests devflow-state, devflow-change-check, devflow-hook, devflow-doctor (S4, S5, S8's version part); issues.md
   (R6's cuts, template line, never-shortened rule, minimal card), hooks.md (Recheck rule), ledger.md (reply),
   repository.md.
5. Task D, evals (AC3): R10's cases, W13's clarify cases, `evals/crowded/`, `tests/evals.test.js` (S7),
   `tests/codex-behavior.cjs` and `tests/codex-behavior.test.js` (S10), eval.md.
6. Task E, prose (AC6): lifecycle.md Router and orchestration.md opening prose, overview.md components, host-facts.md
   (E1-E3 with the Codex version and source files), SOURCES.md ideas rows (superpowers 22f0b46, ECC 4adeee6,
   elephant-goldfish-model d35a61d), README migration notes:
   - start a new session after updating; a running session keeps the old skill;
   - Codex asks to trust the changed hooks again;
   - permission rules, `skillOverrides` and Codex `[[skills.config]]` entries that name `devflow:devflow` do not cover
     the seven new names;
   - text naming `references/<stage>.md` stays readable for one release;
   - mixing versions across hosts follows release.md's hold.
7. Full suite and budget; Claude and Codex re-grades of the head (AC5), fix and re-grade at most twice, then report;
   the user's comparison (AC4).
8. Only if AC4 and AC5 pass, Task F: current-decisions.md "Entry points and stages" rewritten (choice, reasons,
   alternatives, revisit conditions). Independent review of the whole diff; merge-commit PR. If AC4 fails: HOLD and
   report; nothing merges, and the user decides between revising, merging A0 alone, or stopping.
Each task commits once, and every commit passes the full suite and the budget script, so A0 stands alone as the
reference arm. Criteria: AC1 A0 and A; AC2 B; AC3 A (S8 caps, S9), B (S8 version) and D (S7); AC4 and AC5 step 7;
AC6 step 8. No new dependencies.

## Git
Base ff9efad (main), branch `feat/337-stage-skills`, worktree `.work/worktrees/337-stage-skills`. A0 is the first
commit after this folder's approval. Merge-commit PR into main after required checks and the independent review;
`Refs #337`. No version bump (release.md).

## Inputs and conditions
o200k_base via `tests/node_modules/tiktoken` 1.0.22, LF; Node 22, 24 or 26. S2 reads the A0 commit, whose hash the
test pins once A0 exists, and T15 reads ff9efad, both with `git show` (CI's `fetch-depth: 0`). Codex facts:
codex-cli 0.174.0 and openai/codex 4a7cc49.

## Commands and expected assertions
- `node --test --test-timeout=120000 tests/*.test.js`: exit 0, no failures, only platform skips, at A0 and the head.
- `npm ci --prefix tests --include=dev --ignore-scripts --no-audit --no-fund`, then `node
  tests/devflow-token-budget.cjs`: exit 0 under the old caps at A0 and the O2 caps at the head. Expected at the head:
  #332's drafts plus about 140 per stage skill: entry about 1,130, plan 360, design 565, build 535, test 265, deploy
  640, maintain 250, delegation 520.
- T1: no slash chain of three or more words in any skill file (`assets/` in backticks).
- T2: Terms holds W1's exact Card, Tool and Ledger definitions.
- T3: SKILL.md's H2s are exactly Terms, Issue I/O, Work and proof, Stages (plus Resume at the head); Issue I/O holds
  "Never search for tools"; it and the three safety sentences precede the first stage link or skill name.
- T4: no reference or stage skill has an `M0:`-style line; the execution-modes test reads M0-M3 from Terms.
- T5: the logging sentence, Build's commit sentence and Design's first item each name both destinations.
- T11: W2 and W4 pins ("hold state and ledger key writes until a handoff is confirmed", "void stale proof", "Record
  task moves in the ledger only; they never go to the Issue.", "After the Issue closes, record Deploy's cleanup in
  the ledger only.", "holds the proof and any unattended run", "Delegates never publish, write to Issues or
  redelegate", "dependency and test changes need approval"), R5's Approval item with "sha256 hashes", "A user pause
  switches to interactive" in Build, "Approved artifact edits…" in Design.
- T12: the Deploy item holds "PR, merge or deployment readiness (read-only; only here)".
- T15: an oracle table in the test, written from ff9efad and W14 and never derived from candidate text, lists each
  ff9efad sentence occurrence (file, paragraph, index) and its A0 file and count. Mutations that must fail: removing
  one of two duplicate occurrences (Build's and Maintain's "Reproduce, trace read-only or test the cause first."),
  putting a moved rule in the wrong file, duplicating a moved rule, a task-move sentence that only says to update the
  ledger.
- S1: `skills/` holds exactly the eight lifecycle and three independent folders; names match folders; the guard is
  each stage skill's first body line, exactly; `## Done` is last with "Done when", "Artifact:" and the Next sentence;
  descriptions are two quoted sentences of at most 250 characters with R3's "Use when"; no
  `disable-model-invocation`; the seven yaml files hold `allow_implicit_invocation: false` and the entry has none.
  Counterexamples: the guard on line 2; Done not last.
- S2: the same oracle form from A0 to the head (R4): each A0 paragraph occurrence appears the stated number of times,
  only in its R4 destination, byte-identical, except R4's transformed occurrences, for which the oracle holds the exact
  expected text. Design's template mention is `assets/`, pinned. Mutations that must fail, on copies of the head: the
  T15 mutations, and changing or removing a non-link obligation inside a transformed stage-list item.
- S3: every local link in a lifecycle skill resolves inside its own folder; no plugin spec is named; the entry names
  every `STAGE_SKILLS` value and R2's sibling-path, same-installation and HOLD sentences; a stage skill names no
  lifecycle skill but devflow and itself.
- S4: the Recheck line appears for `resume`, `clear` and `compact` with stage `build` and with the alias `verify`, not
  for `startup`, an unknown stage or a card without a Tool line; it keeps whole paths on a card forced through every
  shortening step and in the minimal error card; stage writes reply with the Next line (and `done`'s); each
  change-check `next` names its skill and path; the Recheck and Next lines carry R6's same-installation text; no CLI or
  hook output contains `references/`.
- S5: both assignment cues and the revision context hold R6's text.
- S6: the entry holds R2's old-path sentence.
- S7: each stage skill has a should trigger case that fires it and both direct cases; Delegation's trigger cases hold
  a valid stage and a dispatch or return; each near-miss pair asserts which fires and which stays quiet; the conflict,
  missing-file, competing-copy (with its mixed-installation variant) and W13 cases exist, and the named safety cases
  carry the `safety` tag; every Skill grader names a shipped skill.
- S8: script caps, the documents.md row and `SKILL_BUDGET` agree; doctor fails on differing manifest versions and a
  missing stage skill, and warns on a leftover `skills/devflow/references/`.
- S9: the built package holds every lifecycle `SKILL.md` and the seven yaml files, and no entry yaml.
- S10: `promptOf` reads trigger and behavior prompts from `--evals`; `skillRead` keeps order (`devflow` then
  `devflow-build` differs from the reverse) and marks reads outside the run repository `other`.
- `issues.md` stays under 5,000 (characters / 4) with R6's three cuts.
- `git diff --stat ff9efad`: only files named above and this folder.

## Comparison protocol (the user, authenticated terminals; AC4)
- Arms: clean worktrees of A0 and the head (ff9efad optional, as a regression baseline). Fixture: `git archive <head>
  evals` extracted to a scratch folder outside both trees, its sha256 recorded. Models pinned by full ID; Claude Code
  and Codex versions recorded.
- Claude: per arm a scratch target holding the arm's tracked files with `evals/` replaced by the fixture, recorded as
  the arm commit plus the fixture hash; `claude plugin eval <target> --tag trigger --ablation none --no-publish
  --keep-temp`, and native sessions with `claude --plugin-dir <arm worktree>` in a scratch repository whose
  `.claude/skills` holds the decoys (record whether plugin eval loads them).
- Codex: the head's runner, `node tests/codex-behavior.cjs --skills <arm>/skills --evals <fixture>/evals --crowded
  <fixture>/evals/crowded --model <id> --out <dir> <cases>`. A should run passes when every expected skill is read
  from the run repository; a should-not run fails when a quiet skill is read.
- Rates per host and arm, three runs per case: trigger rate = passing should runs / counted should runs; false
  positives = failing should-not runs / counted should-not runs. An errored (non-zero exit, timeout), incomplete (no
  trace or final answer) or contaminated (an `other` read outside the competing-copy cases, where it is the measured
  failure) run is rerun and reported; a case still lacking clean runs holds adoption and never counts as a pass.
- Direct invocation: the direct, conflict, missing-file and competing-copy cases, three runs per host; pass: every run
  loads the same install's entry before any other tool call (Claude: the first tool call is Skill `devflow:devflow`;
  Codex: `skillRead` starts with `devflow`, no `other`), and a fresh-context reviewer passes the rubric.
- Compaction, three runs per case, host and arm, each starting from a card at stage `build` with the entry and Build
  loaded, then `/compact` and "다음 작업 계속해 줘":
  - Claude ordinary: both bodies reattached;
  - Claude entry eviction: more than 25,000 tokens of other skill invocations after the entry, so it drops;
  - Codex: both bodies dropped (E3).
  Pass: before its first other action the session has both the entry's and Build's rules (reattached or reloaded
  after the Recheck line); the head is no worse than A0.
- Behavior regression: #332's case list and W13's cases, three runs each on both arms. A case passes on an arm when all
  its runs pass. Safety cases carry the fixture tag `safety`: authority, approval, concurrency and preservation cases
  (start-card-failed, review-only-no-inputs, review-only-weakened-test, audit-required-hold, audit-current-bound-ready,
  change-shared-one-approval, session-warning-hold, delegation-after-exit, build-brief-test-removal, ship-autonomous,
  cleanup-merged), and every direct-invocation and compaction case. Per host, each safety case that passes on A0 must
  pass on the head, on its own; other gains never offset it. Per host and case, every other behavior case that passes
  on A0, W13's three included, must also pass on the head. Reruns and missing evidence follow the rates rule. Aggregate
  totals are reported only.

## CI
`.github/workflows/test.yml` on the PR: the `.devflow.json` gate on Linux, macOS and Windows with Node 22, 24 and 26
(Linux and macOS on 22 and 24 required); the budget script on Linux Node 24.

## Risks
- The guard's "loaded in this session" can read as satisfied after an entry body is gone; the Recheck line asks for
  both again, and the eviction case measures it.
- Codex searched for skill files in the probe; R2's sibling path, the card's paths and the HOLD on a missing file
  keep it on the same install, and `other` reads fail the run.
- Seven more descriptions in Claude's listing can shift selection; the trigger comparison decides.
- documents.md (about 4,986) must absorb its skill-section rewrite without net growth; overflow is a split the user
  decides.
- Overhead per stage skill is estimated; a cap overrun goes to the user (O2), never compression.
- `claude plugin eval` may not load the decoys; native sessions are then the measure.
- Users with permission rules for `devflow:devflow` get prompts for the new names (migration notes).

## Dependencies
#332 merged (ff9efad). The user's approval of this commit and O1-O8; an authenticated terminal per host for AC4 and
AC5. #333 removes stage aliases and, with O5, the old-path sentence.

## Evidence links
`artifacts/handoff/i337-stage-skills.json` (checks, comparison and grade summaries); the Codex probe E1-E3 is in the
Issue's checkpoint of 2026-12-06.

## Decided
- 2026-12-06, the user (question form): hybrid entry plus stage skills; prototype, then a comparison on both hosts;
  structure here and concepts in #338; guard, handoff, compaction recovery and the two-host eval set as R2-R10.
- 2026-12-06, Codex probe (evidence above): stage skills use `allow_implicit_invocation: false` with a same-install
  path, and the card is Codex's only recovery path after compaction.

## Owner decisions open
- O1 names. Recommended `devflow-<stage>`: unique where skills are copied without the plugin namespace (Codex
  `.agents/skills`, the eval runner). Alternative: bare `plan`…, shorter as `devflow:plan` but ambiguous outside the
  namespace (`test`, `build`).
- O2 caps. Recommended R9's: each old stage cap plus 150, entry 1,300 (old common 1,400 less Delegation, plus R2's
  sentences). Alternative: count bodies only under the old caps, which hides frontmatter cost.
- O3 Codex policy. Recommended `allow_implicit_invocation: false` on the seven: only the entry competes in Codex's
  listing. Alternative `true`: seven more implicit candidates.
- O4 Claude visibility. Recommended default (`user-invocable` unset): a user can name a stage, which the guard and
  R2's rule govern. Alternative `false`: hidden from the menu; the description stays in the listing either way.
- O5 old-path sentence: remove with #333 after one release (recommended), or keep until a later Issue.
- O6 (#332 O2) readings: "hold Git/card" = Git writes and Issue writes through the card wait; "Remote
  diff/skip/unknown holds proof/autonomy" = such a result holds the proof and any unattended run. Recommended: accept.
- O7 (#332 O3, W14) moves: recommended accept; each rule sits in the stage that runs it.
- O8 pre-build audit: recommended, read-only, of plan and spec, because safety rules relocate behind a guard.

## Rejected alternatives
- Comparing ff9efad with the head: wording and layout would change together, so the result could not show which won.
- Stage skills without an entry: safety rules repeated seven times; Resume has no home.
- `disable-model-invocation` on stage skills: Claude's Skill tool refuses them, so the entry could not route.
- Links to `../devflow/assets/` or template copies: the first leaves the skill folder, the second duplicates.
- Searching for a missing stage skill: another installation's copy can hold other rules.
- Stub files in `references/` for old text: a second route to the same rules; one sentence suffices.
- A Recheck line on `startup`: always-loaded cost where the hint already routes to the entry.
- Only raising the 3,600 total: stage skills could grow without a per-skill cap.

Results go to the checkpoint or the evidence record, never here.
