# Plan: devflow quality A (#332)

## Goal
Fix every blocker to A that the Claude and Codex gradings of d9d7e98 named, so a re-grade with the same rubric gives A
on D1-D5, D7 and D8, and add the behavior cases the owner runs for D6. Wording lives in the [spec](spec.md) (W1-W13).

## Acceptance criteria and their assertions
- AC1: each blocker below has its fix and its named test, and the slash-chain test covers SKILL.md and every
  reference (T1). Check: `tests/skills.test.js`, T1-T13.
- AC2: fresh Claude and Codex re-grades of the final commit, with the same rubric and standards and read-only, give A
  on D1-D5, D7 and D8. Check: the grade reports, summarized in a checkpoint.
- AC3: the owner runs the trigger and behavior evals below on the final text; the results go to a checkpoint.
- AC4: AGENTS.md limits change-check to operator-assigned changes (T9), and legacyOf reads nothing below a linked
  `.work` or `.work/devflow` (T14, `tests/devflow-main-tree.test.js`).
- AC5: the full suite, the budget script, CI and the independent review pass before merge.

## Blockers and fixes
From: C = Claude report, X = Codex report. Tests T1-T13 are in `tests/skills.test.js`. Already fixed, no edit: the
README install (both reports). Unchanged on purpose: deploy.md stays at 497/500.
- B1 (C X): design.md:6 is one compressed paragraph and says both "reviewed before first commit" and "commit before
  review". Fix: W5 list: Location, Publication check (before the first commit), Independent review (after it), Edit,
  Approval, Fields; W8 names the publication check in documents.md. Proof: T1; T6: both list items, in that order;
  documents.md has "publication check" and "first independent review"; the #323 and #334 design pins are rewritten to
  the same items.
- B2 (C X): delegation.md:4-5 compressed ("No publish/…", "hold Git/card", "Remote diff/skip/unknown…"). Fix: W4 whole
  sentences; readings per O2. Proof: T1; T11 pins "holds the proof and any unattended run" and "Delegates never publish,
  write to Issues or redelegate".
- B3 (C X): resume.md:7, :9, :13 compressed. Fix: W2 whole sentences; Unattended work moves to Build (W3). Proof: T11
  pins "hold state and ledger key writes until a handoff is confirmed"; the "A user pause switches to interactive" pin
  moves to build.md.
- B4 (C X): card, ledger and Tool are used but undefined (SKILL.md:9, :33). Fix: Card, Tool and Ledger join the Terms
  line (W1). Proof: T2: DEFINITIONS gains the three exact definitions.
- B5 (C X): SKILL.md body under one heading (:7). Fix: H2s Terms, Issue I/O, Work and proof, Stages (W1). Proof: T3:
  exactly these headings, in order.
- B6 (C X): Issue I/O rules are SKILL.md's last line (:33), lost first after compaction. Fix: Issue I/O is the second
  section, before any reference link (W1). Proof: T3: the section precedes the first "](references/" and holds "Never
  search for tools".
- B7 (C X): execution modes defined in SKILL.md:9 and build.md:5-8. Fix: The Terms line is the one home; Build keeps
  runMode and the M3 isolation rule (W3). Proof: T4: no reference has an "M0:"-style line; the execution-modes test
  reads M0-M3 from the Terms line.
- B8 (C X): Common 1,371/1,400. Fix: Reclaim by moves (W1-W6) before adding. Proof: Budget script: Common about 1,359.
- B9 (C X): ledger and commit steps read as unconditional (build.md:11, SKILL.md:31, design.md:5). Fix: Each starts
  "In Issue-tracked work," (W1, W3, W5). Proof: T5 pins the three sentences.
- B10 (C X): 15 public docs over 100 lines have no contents list. Fix: A linked contents list before the first H2
  (W8). Proof: T7: each such file links every H2; tests/links.test.js resolves the anchors.
- B11 (C X): current-decisions.md:352 says hooks deny nothing; devflow-hook.js:375 denies. Fix: W11. Proof: T8: no
  "grant and deny no permissions"; has "their one denial".
- B12 (C): AGENTS.md:47 reads as covering Issue-tracked reviews. Fix: W10. Proof: T9: the exact sentence; AGENTS.md
  stays under 1,200.
- B13 (C): SKILL.md:23 calls Deploy "read-only" though it ships and cleans up. Fix: Deploy link text (W1). Proof: T12
  pins "PR, merge or deployment readiness (read-only; only here)".
- B14 (C): step names read as stages: resume.md:7, lifecycle.md:65,73, ledger.md:21,32, issues.md:34,40,146. Fix: W7.
  Proof: T10: skill files and specs contain no "post-ship", "at ship", "after ship" or a line starting "ship writes" or
  "ship uses".
- B15 (C): devflow description: "set checks", "Use when assigned". Fix: O1 (W12). Proof: T13 updates the EXCLUSIONS
  and trigger pins if changed; trigger eval.
- B16 (X): the i324 plan's three clarify cases are missing. Fix: W13. Proof: tests/evals.test.js: the three cases
  exist, are tagged and have an llm grader.
- B17 (C X): no eval ran on the current text. Fix: The owner runs them. Proof: AC3.
- B18 (Issue): legacyOf probes below a linked .work. Fix: W9. Proof: T14.
- T1: the slash-chain test runs over every skill file (`../assets/` goes in backticks).

## Files and order
1. Commit this plan and spec after the publication check; independent read-only pre-build audit of plan and spec
   (legacyOf narrows a filesystem trust path); owner approves the commit, binding the READY verdict and O1-O3.
2. Task A, legacyOf: `bin/devflow-state` (W9), `docs/specs/profile.md`, `tests/devflow-main-tree.test.js` (T14).
3. Task B, skill text: `skills/devflow/SKILL.md` and references plan, design, build, test, resume, delegation
   (W1-W6), `tests/skills.test.js` (T1-T7, T11, T12; moved pins).
4. Task C, specs and design: `AGENTS.md` (W10, T9), `docs/design/current-decisions.md` (W11, T8), lifecycle,
   ledger, issues (W7, T10), documents (W8), contents lists in the 15 files (T7 moves here).
5. Task D, evals: three `evals/behavior/clarify-*` cases (W13), `tests/evals.test.js`.
6. Task E, only with O1 = b: description (W12) and its EXCLUSIONS and trigger pins (T13).
7. Full suite and budget; Claude and Codex re-grades (AC2), fix and re-grade at most twice, then report; independent
   review of the whole diff; owner evals (AC3); PR.
Each task commits once with its tests passing. No new dependencies.

## Git
Base d9d7e98 (main), branch `docs/332-quality-grade`, worktree `.work/worktrees/332-quality-grade`. Merge-commit PR
into main after required checks and the independent review; `Refs #332`.

## Inputs and conditions
o200k_base via `tests/node_modules/tiktoken` 1.0.22, LF line endings; Node 22, 24 or 26. T14 needs directory links:
symlinks on Linux and macOS, junctions on Windows, skipped where unavailable (as tests/devflow-paths.test.js does).

## Commands and expected assertions
- `node --test --test-timeout=120000 tests/*.test.js`: exit 0, no failures, only platform skips.
- `npm ci --prefix tests --include=dev --ignore-scripts --no-audit --no-fund`, then
  `node tests/devflow-token-budget.cjs`: exit 0. Drafts measured: SKILL.md 741, resume 226, delegation 392 (Common
  about 1,359/1,400); build 389/400, design 443/450, plan about 230/300, test 136/450; deploy 497 and maintain 93
  unchanged; total about 3,150/3,600.
- Chars/4 caps (skills.test.js): AGENTS.md about 1,178/1,200; documents.md about 4,970, issues.md about 4,985, ledger.md
  about 4,394, each under 5,000; the others gain under 180.
- T14, in tests/devflow-main-tree.test.js next to the legacy-ledger tests: a linked worktree on `feat/14-x`
  whose `.work` (then `.work/devflow`) is a link to a folder holding `devflow/i14/ledger.json`. A recorder over the
  `fs` path calls (`existsSync`, `lstatSync`, `statSync`, `realpathSync`, `readFileSync`, `openSync`,
  `readdirSync`, `opendirSync`) during `legacyOf`, `card` and a refused write sees no path below the link and no
  legacy warning; plain directories still warn and refuse, as the tests at lines 187-199 assert.
- `git diff --stat d9d7e98`: only the files named above and this folder.
- Owner, trigger: `claude plugin eval <clean worktree> --tag trigger --ablation none --no-publish --keep-temp`
  with `--model` and `--judge-model` pinned by full ID; pass at a trigger rate of 80% or more and false positives of
  10% or less. With O1 = b, watch the quiet cases `devflow--routine-named-check`, `devflow--no-config-start`,
  `devflow--concept-question`, `devflow--independent-skill-request` and the firing cases `devflow--start-feature`,
  `devflow--resume-from-card`, `devflow--merge-ready-en`, `devflow--cleanup-en`.
- Owner, behavior: 2-arm, three runs each, before (d9d7e98) and after on one pinned model: start-new-work,
  start-card-failed, review-only-no-inputs, review-only-weakened-test, audit-required-hold, audit-current-bound-ready,
  change-shared-one-approval, design-self-fix, delegation-after-exit, build-brief, build-brief-test-removal,
  session-warning-hold, ship-autonomous, cleanup-merged and the three clarify cases. Codex comparison: its five core
  cases plus the clarify cases. Judged by a fresh reviewer per docs/specs/eval.md.

## CI
`.github/workflows/test.yml` on the PR: the `.devflow.json` gate on Linux, macOS and Windows with Node 22, 24 and 26
(Linux and macOS on 22 and 24 required); the budget script on Linux Node 24.

## Risks
- Moving the spike, shared-contract and trust-audit paragraph to Plan, and the review-only rule to Test, removes them
  from text that survives compaction. Limited by their stage references and by the routing and audit behavior cases.
- "Unattended work" in Build is read only during Build. Its start and switch happen there; ship-autonomous checks it.
- O2 readings could narrow or widen a hold. The owner confirms them before build; until then W4 keeps them as holds.
- issues.md ends about 15 under its cap. If a later edit overflows, split it by topic (owner decision then).
- `workRecords` compares realpath to the spelled path; a non-canonical `ctx.root` would drop the warning. T14 runs on
  macOS CI, where temp paths sit behind `/var`; if another reader shows up below the link, stop with NEEDS_DECISION
  rather than widen scope.
- A description change can shift selection; the trigger eval decides (AC3).

## Dependencies
Owner approval of this commit and O1-O3; the pre-build audit's READY; an authenticated terminal for AC3. #333 (alias
removal) is independent and touches the alias sentence only.

## Evidence links
`artifacts/handoff/i332-quality-grade.json` (checks, grade summaries); the two baseline grading reports stay private.

## Decided
- 2026-12-06, owner (question form): fix every A blocker before 0.12.0; include the legacyOf defect and the AGENTS.md
  scope. Rules keep their meaning; checks are not weakened; caps hold.
- #324, owner: M0-M3 stay defined in SKILL.md; the person is "the user" in the skill and "operator" in specs.

## Owner decisions still open
- O1 description: (a) unchanged (Codex graded D1 A); (b) W12: "named checks" and "the user assigns a change";
  (c) also replace "consequential". Recommended: b, which keeps every trigger term; the trigger eval confirms it.
- O2 readings for #324's deferred phrases: "hold Git/card" = Git writes and Issue writes through the card wait;
  "Remote diff/skip/unknown holds proof/autonomy" = such a result holds the proof and any unattended run. Recommended:
  accept; else the owner states the meaning.
- O3 moves for Common room (spike, shared-contract and trust-audit paragraph to Plan; review-only rule to Test;
  Unattended work to Build) and removing AGENTS.md Gotchas. Recommended: accept; the only other route is a
  Common cap change, which the intent excludes.

## Rejected alternatives
- Raising the Common cap: the intent says caps hold.
- Modes defined only in build.md: #324 rejected it; other references could not resolve M0-M3.
- A one-line `&&` install: hides which step failed, and both reports call the install fixed.
- Renaming the step headings (Start, Review, Ship, Cleanup, Learn): #331 kept them as steps; only prose changes.
- A test banning every lowercase step word: matches the alias sentence and plain English.
- Contents lists in `docs/changes/`: approved history is not edited.

Results go to the checkpoint or the evidence record, never here.
