# Plan: devflow docs, description and legacyOf fixes (#332)

## Goal
Fix the grading blockers outside the skill bodies: legacyOf fails closed on a linked `.work`, AGENTS.md limits
change-check to operator assignments, the docs agree with each other, and the devflow description is concrete. Wording
lives in the [spec](spec.md) (W7-W12, W15). The skill redesign moved to #337 and new concepts to #338.

## Acceptance criteria and their assertions
1) AGENTS.md 할당 규칙이 운영자 할당에만 적용됨이 분명하고, legacyOf가 링크된 .work 아래를 건드리지 않으며 링크면 쓰기를 거부한다(테스트)
   Tasks A, B; T9, T14, T17.
2) 문서 일관성 항목(긴 문서 목차, 결정 기록의 훅 거부 문구, README 설치 줄, 스펙 문구)과 devflow 설명 문구가 고쳐진다(테스트)
   Tasks C, D; T6, T7, T8, T10, T13, T16.
3) 전체 테스트·CI·독립 리뷰를 통과해 병합한다
   Step 6: full suite, budget script, CI and the independent review.

## Blockers and fixes
From: C = Claude report, X = Codex report. Tests are in `tests/skills.test.js` except T14.
- B12 (C): AGENTS.md:47 reads as covering Issue-tracked reviews. Fix: W10. Proof: T9: the exact sentence; AGENTS.md
  stays under 1,200. (AC 1)
- B18 (Issue): legacyOf probes below a linked `.work`. Fix: W9, fail closed by lstat. Proof: T14; T17 pins W9's
  sentences in repository.md and profile.md (counterexample: "refuses ledger and Issue writes" with no create or
  SessionEnd exception). (AC 1)
- B1, documents part (C X): documents.md says "commit before review" twice and names no publication check. Fix: W8.
  Proof: T6 pins the order: "Run the publication check on the text before its first commit" and "commit the folder's
  documents before their first independent review"; not "In Git, commit documents before their first review."
  Counterexamples: "…publication check … after its first commit"; "… before their first review". (AC 2)
- B10 (C X): long public docs have no contents list. Fix: W8's scoped sentence and format. Proof: T7 pins that sentence
  in documents.md and applies it: each file in scope links every H2 outside code fences; tests/links.test.js resolves
  the anchors. (AC 2)
- B11 (C X): current-decisions.md:352 says hooks deny nothing; devflow-hook.js:375 denies. Fix: W11. Proof: T8: has
  "their one denial keeps an operator-assigned single-document revision to its document", so edits outside the
  assigned document are denied; no "grant and deny no permissions". Counterexample: "their one denial permits edits to
  other documents" fails, since no sentence may say the denial permits, allows or grants. (AC 2)
- B14, specs part (C): step names read as stages in lifecycle.md:65,73, ledger.md:21,32, issues.md:34,40,146. Fix: W7.
  Proof: T10 requires W7's sentences: state transition "then `done` after Deploy's ship step"; Issue closure
  "Deploy's ship step writes the state block as done on the Issue branch and closes the Issue" and "close at the ship
  step once all acceptance criteria are confirmed"; integration timing "`local-merge` and `push-on-request` do this
  before integration, `pr-ci` after confirming the merged result"; later recording "Deploy's cleanup and any Maintain
  after it are recorded only in the ledger"; plus ledger.md:21, :32 and issues.md:40, :146 as in W7. It also bans
  "post-ship", "at ship", "after ship" and lines starting "ship writes" or "ship uses" in docs/specs. Counterexamples:
  each old sentence; "`pr-ci` before integration"; "recorded in the Issue". Skill files wait for #337. (AC 2)
- B15 (C): description says "set checks" and "Use when assigned". Fix: W12. Proof: T13: the EXCLUSIONS pin reads
  "routine unassigned fixes with named checks", the trigger pin "Use when the user assigns a change"; "except routine"
  stays within the first 100 characters and every other trigger term stays. (AC 2)
- README install (C X, already fixed). Fix: none (W15). Proof: T16: each host's two install commands are separate
  lines in a `bash` fence under `## Install`, and no line joins them with `&&`. (AC 2)

## Moved to #337
The skill redesign owns these; nothing here edits them. B1 (design.md list), B2 (delegation wording), B3 (resume
wording), B4 (Card, Tool, Ledger terms), B5 (SKILL.md headings), B6 (Issue I/O placement), B7 (mode definitions), B8
(Common room), B9 (conditional ledger and commit wording), B13 (Deploy link text), B14 (resume.md:7 "post-ship"), B16
(the three clarify behavior cases), B17 (owner trigger and behavior evals), B19 (safety rules kept in SKILL.md); T1
(slash-chain test over every skill file), T2-T5, T11, T12, T15; the rule moves (old spec W14) with the ledger.md:99
link that follows Unattended work; the A-grade re-grade; open decisions O2 (readings of compressed delegation phrases)
and O3 (rule moves for Common room).

## Files and order
1. Commit this plan and spec after the publication check; independent read-only pre-build audit (legacyOf narrows a
   filesystem trust path); the owner approves the commit and binds the READY verdict.
2. Task A (AC 1): `bin/devflow-state` (W9), `docs/specs/profile.md`, `docs/specs/repository.md`,
   `tests/devflow-main-tree.test.js` (T14), T17.
3. Task B (AC 1): `AGENTS.md` (W10), T9.
4. Task C (AC 2): `docs/specs/documents.md` (W8; T6, T7), contents lists in the 15 files (T7),
   `docs/design/current-decisions.md` (W11; T8), lifecycle, ledger and issues (W7; T10), T16 for README.md.
5. Task D (AC 2): the description in `skills/devflow/SKILL.md` (W12), T13.
6. AC 3: full suite and budget script, independent review of the whole diff, merge-commit PR.
Each task commits once with its tests passing. No new dependencies.

## Git
Base d9d7e98 (main), branch `docs/332-quality-grade`, worktree `.work/worktrees/332-quality-grade`. Merge-commit PR
into main after required checks and the independent review; `Refs #332`.

## Inputs and conditions
o200k_base via `tests/node_modules/tiktoken` 1.0.22, LF line endings; Node 22, 24 or 26. T14 needs directory links:
symlinks on Linux and macOS, junctions on Windows, skipped where unavailable (as tests/devflow-paths.test.js does).

## Commands and expected assertions
- `node --test --test-timeout=120000 tests/*.test.js`: exit 0, no failures, only platform skips.
- `npm ci --prefix tests --include=dev --ignore-scripts --no-audit --no-fund`, then `node
  tests/devflow-token-budget.cjs`: exit 0. Measured with W12: SKILL.md 735 (731 today); Common 1,375/1,400; total
  2,978/3,600; every reference unchanged.
- Chars/4 caps (skills.test.js): AGENTS.md about 1,193/1,200; documents.md about 4,986, issues.md about 4,985,
  ledger.md about 4,394, each under 5,000; the other files gain under 180.
- T14, in tests/devflow-main-tree.test.js next to the legacy-ledger tests: a linked worktree on `feat/14-x`
  whose `.work` or `.work/devflow` is a link or junction, each with and without `devflow/i14/ledger.json` behind
  it, or a file (two non-directory fixtures, `.work` and `.work/devflow`).
  (1) A recorder over the `fs` path calls (`existsSync`, `lstatSync`, `statSync`, `realpathSync`, `readFileSync`,
  `openSync`, `readdirSync`, `opendirSync`) sees no path below the link during legacyOf, the card and each write.
  (2) The card shows the W9 warning, not the old-Issue-folder text.
  (3) Refused set: `ledger-update`, `note`, `running add`, `mode`, each Issue write but `create` (`state`,
  `comment`, `remark`, `check`, `intent`, `close`, `reopen`, `sub-issue add`) and `release` exit 1 with the
  W9 refusal; the main tree's store is unchanged. Counterexample: the old "session writes" text fails the match.
  (4) Unchanged paths: `create` gives the same result as with the plain legacy fixture; SessionEnd with this session's
  id removes its own `sessions.json` record in the main tree, as for the legacy fixture.
  (5) Stop: with an owned autonomous main-tree ledger and an open task, Stop from the linked worktree returns no
  continuation and leaves `counts` unchanged.
  (6) UserPromptSubmit: the same seed and an explicit pause prompt from the linked worktree leave `mode`, `notes`,
  `counts` and the session records unchanged.
  (7) Plain directories keep today's warning and refusal (lines 187-199). (8) An absent `.work`, an lstat error
  (stubbed EACCES) and plain folders under an aliased ancestor keep today's result.
- `git diff --stat d9d7e98`: only the files named above and this folder.

## CI
`.github/workflows/test.yml` on the PR: the `.devflow.json` gate on Linux, macOS and Windows with Node 22, 24 and 26
(Linux and macOS on 22 and 24 required); the budget script on Linux Node 24.

## Risks
- W9 refuses more than today (a link with no ledger behind it). The warning says how to clear it; T14 (3) pins it.
- If T14's recorder shows another reader below the link besides legacyOf, stop with NEEDS_DECISION rather than widen
  scope.
- documents.md and issues.md end about 15 under their caps; a later overflow splits the file by topic (owner decision).
- The description ships without a trigger eval here, since the evals moved to #337. It keeps every trigger term and
  the exclusion, and T13 pins its structure, but nothing here shows the change leaves routing unchanged. #337's
  trigger eval is later evidence about this description; it does not prove #332 shipped without a routing change.

## Dependencies
Owner approval of this commit; the pre-build audit's READY. #333 (alias removal) touches only the alias sentence; #337
and #338 are independent of these files except the description line, which #337 takes as its baseline.

## Evidence links
`artifacts/handoff/i332-quality-grade.json` (checks); the two baseline grading reports stay private.

## Decided
- 2026-12-06, owner: fix the blockers outside the skill bodies in #332; the skill structure moves to #337 and new
  concepts to #338. O1 = b (W12). O4 = b (W9: fail closed). Rules keep their meaning; checks are not weakened; caps
  hold.
- #324, owner: the person is "the user" in the skill and "operator" in specs.

## Rejected alternatives
- O4 (a), an lstat guard that returns false: weakens a refusal, because writes would go to the main tree's store.
- A one-line `&&` install: hides which step failed.
- Renaming the step headings (Start, Review, Ship, Cleanup, Learn): #331 kept them as steps; only prose changes.
- A test banning every lowercase step word: matches the alias sentence and plain English.
- Contents lists in `docs/changes/`: approved history is not edited.

Results go to the checkpoint or the evidence record, never here.
