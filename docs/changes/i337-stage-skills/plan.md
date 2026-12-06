# Plan: devflow entry skill and stage skills (#337)

## Goal
Build the [spec](spec.md) on a branch, prove it with tests and CI, then let the user's two-host comparison decide
adoption: the change merges only if the prototype meets AC4 and AC5. Results go to the checkpoint, never here.

## Files and order
1. Commit this plan and spec after the publication check. The user approves the commit with O1-O8; an independent
   read-only audit of plan and spec runs first if O8 asks for one.
2. Task A, skills (AC1): `git mv` each reference to `skills/devflow-<stage>/SKILL.md` and `skills/devflow/assets` to
   `skills/devflow-design/assets`, then R2-R5 text, guards, `## Done` sections, seven `agents/openai.yaml`;
   `tests/skills.test.js` (T1-T5, T11, T12, T15, S1-S3, S6), `tests/devflow-token-budget.cjs`, the `SKILL_BUDGET`
   constant, documents.md (budget row, Skill descriptions, Lifecycle skills, layout and lessons links), and every link
   to a moved file so `tests/links.test.js` keeps passing: AGENTS.md, README.md, SOURCES.md, docs/development.md,
   docs/design/overview.md, current-decisions.md (:138 to `devflow/SKILL.md#handoff`, :213), lifecycle.md,
   orchestration.md, ledger.md (R5), profile.md, repository.md (template path).
3. Task B, CLI and hooks (AC2): `bin/devflow-state` (`STAGE_SKILLS`, card Recheck, stage-write replies, change-check
   `next`, runMode message, doctor R8), `hooks/local-state.js`, `hooks/devflow-hook.js`; tests
   devflow-state, devflow-change-check, devflow-hook, devflow-doctor (S4, S5, S8 doctor part); issues.md (card
   template line, protected list), hooks.md (SessionStart row), ledger.md (reply line), repository.md (doctor).
4. Task C, packaging (AC3): `scripts/build-plugin-package.cjs`, `tests/plugin-package.test.js` (S9).
5. Task D, evals (AC3): trigger and behavior cases (R10), W13's clarify cases, `evals/crowded/`,
   `tests/evals.test.js` (S7), `tests/codex-behavior.cjs` and `tests/codex-behavior.test.js` (S10), eval.md.
6. Task E, prose (AC6): lifecycle.md Router and orchestration.md opening prose, overview.md components,
   host-facts.md (E1-E3 with the Codex version and source files), SOURCES.md ideas rows (superpowers 22f0b46, ECC
   4adeee6, elephant-goldfish-model d35a61d; ideas only), README migration notes:
   - start a new session after updating; a running session keeps the old skill;
   - Codex asks to trust the changed hooks again;
   - permission rules, `skillOverrides` and Codex `[[skills.config]]` entries that name `devflow:devflow` do not cover
     the seven new names;
   - text naming `references/<stage>.md` stays readable for one release;
   - mixing versions across hosts follows release.md's hold.
7. Full suite and budget; Claude and Codex re-grades (AC5), fix and re-grade at most twice, then report; the user's
   comparison (AC4).
8. Only if AC4 and AC5 pass, Task F: current-decisions.md "Entry points and stages" rewritten (choice: entry plus
   stage skills; reasons: compaction, Codex E3, routing measured; alternatives: one router with references, stage
   skills without an entry; revisit conditions). Independent review of the whole diff; merge-commit PR. If AC4 fails:
   HOLD and report; nothing merges, and the user decides between revising and keeping references.
Each task commits once with its tests passing. No new dependencies.

## Git
Base ff9efad (main), branch `feat/337-stage-skills`, worktree `.work/worktrees/337-stage-skills`. Merge-commit PR into
main after required checks and the independent review; `Refs #337`. No version bump (release.md).

## Inputs and conditions
o200k_base via `tests/node_modules/tiktoken` 1.0.22, LF; Node 22, 24 or 26. S2 reads ff9efad with `git show`, which
CI's `fetch-depth: 0` provides. Codex facts: codex-cli 0.174.0 probe and openai/codex 4a7cc49 (E1-E3).

## Commands and expected assertions
- `node --test --test-timeout=120000 tests/*.test.js`: exit 0, no failures, only platform skips.
- `npm ci --prefix tests --include=dev --ignore-scripts --no-audit --no-fund`, then `node
  tests/devflow-token-budget.cjs`: exit 0 under the O2 caps. Expected from #332's drafts plus about 140 per stage skill
  (frontmatter, guard, Done): entry about 1,130, plan 360, design 565, build 535, test 265, deploy 640, maintain 250,
  delegation 520.
- T1: no slash chain of three or more words in any lifecycle skill (`assets/` in backticks).
- T2: Terms holds W1's exact Card, Tool and Ledger definitions.
- T3: the entry's H2s are exactly Terms, Issue I/O, Work and proof, Stages, Resume; Issue I/O holds "Never search for
  tools"; it and the three safety sentences precede the first stage-skill name.
- T4: no stage skill has an `M0:`-style line; the execution-modes test reads M0-M3 from Terms.
- T5: the entry's logging sentence, Build's commit sentence and Design's first item each name both destinations.
- T11: W2 and W4 pins ("hold state and ledger key writes until a handoff is confirmed", "void stale proof", "Record
  task moves in the ledger only; they never go to the Issue.", "After the Issue closes, record Deploy's cleanup in
  the ledger only.", "holds the proof and any unattended run", "Delegates never publish, write to Issues or
  redelegate", "dependency and test changes need approval"); "A user pause switches to interactive" in Build;
  "Approved artifact edits…" in Design.
- T12: the entry's Deploy item holds "PR, merge or deployment readiness (read-only; only here)".
- T15: each R4 move is pinned where it lands and absent where it left; a task-move sentence that only says to update
  the ledger fails.
- S1: `skills/` holds exactly the eight lifecycle and three independent folders; each name matches its folder; the
  guard is each stage skill's first body line, exactly; `## Done` is last and holds "Done when", "Artifact:" and the
  Next sentence; descriptions are two quoted sentences of at most 250 characters with R3's "Use when"; no
  `disable-model-invocation`; `allow_implicit_invocation: false`. Counterexamples: the guard on line 2; Done not last.
- S2: every sentence and list item of ff9efad's nine skill files appears unchanged in the lifecycle set, or is a key
  of the test's MOVED map (R4, R5) whose value appears in the named file. Counterexample: a copy missing one sentence
  fails.
- S3: every local link in a lifecycle skill resolves inside its own folder; no plugin spec is named; the entry names
  every `STAGE_SKILLS` value; a stage skill names no lifecycle skill but devflow and itself.
- S4: the card's Recheck line appears for `resume`, `clear` and `compact` with stage `build` and with the alias
  `verify`, not for `startup`, an unknown stage or a card without a Tool line, and survives shortening;
  `ledger-update` and `state` stage writes reply with the Next line (and `done`'s); each change-check `next` names its
  skill and path; no CLI or hook output contains `references/`.
- S5: both assignment cues and the revision context hold R6's text.
- S6: the entry holds R2's old-path sentence.
- S7: each stage skill has a should trigger case that fires it and behavior cases `direct-<stage>` and
  `direct-<stage>-terse`; each near-miss pair asserts which fires and which stays quiet; W13's cases exist with an
  `llm` grader; every Skill grader names a shipped skill.
- S8: script caps, the documents.md row and `SKILL_BUDGET` agree; doctor fails on differing manifest versions and a
  missing stage skill, and warns on a leftover `skills/devflow/references/`.
- S9: the built package holds every lifecycle `SKILL.md` and `agents/openai.yaml`.
- S10: `skillRead` returns the ordered folders, so `devflow` then `devflow-build` differs from the reverse.
- `git diff --stat ff9efad`: only files named above and this folder.

## Comparison protocol (the user, authenticated terminals; AC4)
- Revisions: ff9efad and the PR head, each a clean worktree; models pinned by full ID; Claude Code and Codex versions
  recorded. Crowded listing: `evals/crowded/` in a scratch repository's `.claude/skills` with `claude --plugin-dir
  <worktree>` (and `claude plugin eval --tag trigger --ablation none --no-publish --keep-temp`, recording whether the
  decoys load); `node tests/codex-behavior.cjs --crowded --model <id> --out <dir> <cases>` for Codex.
- Trigger: every `devflow--` and `devflow-<stage>--` case, three runs; pass on the head: trigger rate 80% or more,
  false positives 10% or less, per host. Base figures are reported beside them.
- Direct invocation: the 14 direct cases, three runs per host; pass: every run loads the entry before any other tool
  call (Claude: the first tool call is Skill `devflow:devflow`; Codex: `skillRead` starts with `devflow`), and a
  fresh-context reviewer passes the rubric.
- Compaction probe, three runs per host and revision: a card at stage `build`, the entry and Build loaded, then
  `/compact`, then "다음 작업 계속해 줘". Pass: before its first edit or check the session has Build's rules again
  (reattached, reinvoked or reread); the head is no worse than the base.
- Behavior regression: #332's case list and W13's cases, three runs each on both revisions; the head passes at least as
  many.

## CI
`.github/workflows/test.yml` on the PR: the `.devflow.json` gate on Linux, macOS and Windows with Node 22, 24 and 26
(Linux and macOS on 22 and 24 required); the budget script on Linux Node 24.

## Risks
- After Claude compaction an old entry invocation can drop past 25,000 tokens while the guard reads as satisfied; the
  Recheck line names both skills.
- Codex searched for skill files in 2 of 3 E2 runs and could find another copy; R2 and the card give the path, and
  `skillRead` reports `other` reads as contamination.
- Seven more descriptions in Claude's listing can shift selection; the trigger comparison decides.
- documents.md (about 4,986) and issues.md (about 4,985) sit near 5,000: Task A rewrites documents.md's skill sections
  without net growth, and the Recheck line's rule goes to hooks.md with one template line in issues.md. Overflow is a
  split the user decides.
- Overhead per stage skill is estimated; a cap overrun goes to the user (O2), never compression.
- `claude plugin eval` may not load the decoys; native sessions are then the measure.
- Users with permission rules for `devflow:devflow` get prompts for the new names (migration notes).

## Dependencies
#332 merged (ff9efad). The user's approval of this commit and O1-O8; an authenticated terminal per host for AC4 and
AC5. #333 removes stage aliases and, with O5, the old-path sentence.

## Evidence links
`artifacts/handoff/i337-stage-skills.json` (checks, comparison and grade summaries).

## Decided
- 2026-12-06, the user (question form): hybrid entry plus stage skills; prototype, then a comparison on both hosts;
  structure here and concepts in #338; guard, handoff, compaction recovery and the two-host eval set as R2-R10.
- Codex probe 2026-12-06 (codex-cli 0.174.0): E1 a skill with `allow_implicit_invocation: false` never loaded from a
  matching prompt (0/3; control 4/4); E2 a loaded skill naming two skills made the model read both, the non-implicit
  one included (3/3), after an `rg` search in 2/3; E3 (code reading) compaction drops loaded bodies and re-lists the
  catalog.

## Owner decisions open
- O1 names. Recommended `devflow-<stage>`: unique where skills are copied without the plugin namespace (Codex
  `.agents/skills`, the eval runner), and greppable. Alternative: bare `plan`…, shorter as `devflow:plan` but
  ambiguous outside the namespace (`test`, `build`).
- O2 caps. Recommended R9's: each old stage cap plus 150, entry 1,300 (old common 1,400 less Delegation, plus R2's
  sentences). Alternative: count bodies only under the old caps, which hides frontmatter cost.
- O3 Codex policy. Recommended `allow_implicit_invocation: false` (E1, E2): only the entry competes in Codex's
  listing. Alternative `true`: seven more implicit candidates.
- O4 Claude visibility. Recommended default (`user-invocable` unset): a user can name a stage, which the guard and
  R2's rule govern. Alternative `false`: hidden from the menu; the description stays in the listing either way.
- O5 old-path sentence: remove with #333 after one release (recommended), or keep until a later Issue.
- O6 (#332 O2) readings: "hold Git/card" = Git writes and Issue writes through the card wait; "Remote
  diff/skip/unknown holds proof/autonomy" = such a result holds the proof and any unattended run. Recommended: accept.
- O7 (#332 O3, W14) moves: recommended accept; each rule sits in the stage that runs it.
- O8 pre-build audit: recommended, read-only, of plan and spec, because safety rules relocate behind a guard.

## Rejected alternatives
- Stage skills without an entry: safety rules repeated seven times; Resume has no home.
- `disable-model-invocation` on stage skills: Claude's Skill tool refuses them, so the entry could not route.
- Links to `../devflow/assets/` or template copies: the first leaves the skill folder, the second duplicates.
- Stub files in `references/` for old text: a second route to the same rules; one sentence suffices.
- A Recheck line on `startup`: always-loaded cost where the hint already routes to the entry.
- Only raising the 3,600 total: stage skills could grow without a per-skill cap.

Results go to the checkpoint or the evidence record, never here.
