# Plan: devflow-lean skill and lean delivery

## Goal
Build the [spec](spec.md): the explicit-only `devflow-lean` skill, the hook change, the retired reference and the amended contracts, then the private (A) study, the (C) observation and the (D) period that the removal verdict needs.

## Files and order
The files below are those of the v4 revision: the build steps change only the lean body lines, the hash and the
constants that pin them.
1. **Skill.** Create or update `skills/devflow-lean/SKILL.md` and `agents/openai.yaml` from spec rules 1 and 2 (v4 body, hash8 `0a42755d`).
2. **Hook.** `hooks/lean.cjs`: read the skill, parse, hash, build the three shapes, export `context` (rules 3 to 6). `hooks/lean.json`: keys `startup`, `end`, `compact`. The logic is unchanged by v4.
3. **Move references.** Delete `skills/devflow/references/lean.md`. Entry fallback link and the entry cap the owner picks (rule 10); delegation wording (rule 11); `scripts/build-plugin-package.cjs` required list; `evals/serial-trigger.cjs` expected context via `context()`.
4. **Tests.** `tests/lean-session.test.js`: new shapes, freeze constants for the v4 bytes, malformed skill files in a copied plugin root (no opening delimiter, no closing, empty body, CRLF, missing file give nothing). `tests/skills.test.js`: skill set and folder, links (entry gains `../devflow-lean/SKILL.md`), mode pins, duty pins (the v4 test and stop lines, and the absence of the v3 wording) and policy exclusion with precedence wording on the new body, retired-path scan with its one exempt sentence, and "compact and unknown are stated once". `tests/devflow-token-budget.cjs`: new rows, injections built with `context()`, route checks. `tests/plugin-package.test.js` and `tests/serial-trigger.test.js`: new paths and the unverified case.
5. **Contracts and docs.** The files listed in the spec's contract section, in one commit with the code so no spec contradicts the code.
6. **Delta audit and review.** The trust and security audit of the hook change covers the v4 delta: the hook logic is the same, and only the text lines, hash and constants differ. Independent Test review follows Build.
7. **Study preparation.** Only after step 6: prepare the (A) confirmatory study in the private apparatus (exact startup bytes in the lean arm against the unchanged Ponytail 5.4.0 full arm, both hosts, margins and futility rule of intent decision 1, two stages, about 31 pairs, about 64 model sessions). Its statistical pre-registration gets an independent methodology review before any paid call, and its SHA-256 is fixed before stage 1.
8. **Spending approval.** The owner gives a separate approval with a ceiling. Nothing paid runs before it.
9. **Stage 1.** Run the first stage; compare the startup bytes with the frozen constant first. Stop after its 16 pairs for futility under the rule of intent decision 1.
10. **Stage 2.** Run the second stage only if stage 1 did not stop.
11. **(C) observation.** Only after the owner's release and installation instruction: observe hash8 in fresh sessions on both hosts, and compact where it can be triggered, recording the number of bodies in context after it.
12. **Verdict.** Report (A) with the v3 NOT MET result, (B) and (C) to the owner. Ponytail removal itself is not part of this plan; the (D) period of 2 to 4 weeks starts at the removal decision and runs with its tripwires (intent decision 1).

Later, not this change: after the study passes, optimize the startup injection (any byte change needs its own measurement).

## Git
Base `origin/main` at `e24a35bc`. Branch `change/lean-ponytail-replacement` in the worktree `.work/worktrees/lean-ponytail-replacement`.

## Inputs and conditions
Windows with Node and the repository's installed test dependencies (tiktoken); a clean task branch. Items 9 to 11 need the owner's approvals above (item 8 is the spending approval) and private records outside the repository.

## Commands and expected assertions
- `node --test tests/lean-session.test.js tests/skills.test.js tests/plugin-package.test.js tests/serial-trigger.test.js`: all pass.
- `node tests/devflow-token-budget.cjs`: exit 0; entry at its cap (505 under option 1), lean skill at most 205, built startup and compact outputs at most 200, route at most 1,300, descriptions at most 499.
- `node --test tests/*.test.js`: all pass (AC11).
- A repository search for `references/lean.md` outside `docs/archive` and `docs/changes` finds nothing (AC2).

## CI
The `test` workflow runs `scripts/verify.sh` on the pull request; it must pass before review reuse or merge.

## Risks
- Hook change and compact injection are a trust and security change: READY audit before approval; Codex re-trust after update is requested from the owner, never done here. Undo: revert the merge; the 0.21.0 files return unchanged.
- Entry at its 500 cap: the link costs 5 tokens and no entry wording can be shortened without editing a pinned safeguard, so the owner chooses the cap or the pin edits of rule 10 (intent open question 4).
- An off choice lost from a compaction summary turns lean on again until the user repeats it; accepted in intent decision 5, advice only.
- An explicit `/devflow-lean` followed by a compaction can leave two bodies in context; accepted, and (C) records the count.
- The frozen bytes are the (A) subject: any later byte change voids the study and the freeze test fails first.
- The study can stop for futility, or fail, and then the new text does not ship; a 0.20 margin on about 31 pairs shows only large losses, so MEETS reads "not worse within the margins", not "equal".
- The v3 text measured NOT MET (in the test area on Claude); v4 changes its test and stop lines on a hypothesis, which the study tests.
- During the (D) period the owner may re-enable Ponytail on a tripwire and then turns devflow lean off in each conversation, so Ponytail stays installed, disabled unless re-enabled.
- Startup plus a later compact injection together exceed 1,300 with entry and a stage in one context (397 added tokens); a summary normally replaces the startup text, so the cap is checked per injection, not summed.
- A CRLF or half-written skill file silently disables delivery; the entry fallback read still works, and the tests cover it.
- Spending in (A) and installation in (C) cannot be undone; neither starts without the owner's approval.

## Dependencies
Owner approval of intent and design; the READY audit; independent review; the spending approval and ceiling for (A); the independently reviewed pre-registration for (A); the release and installation instruction for (C); the private Risk32v2 apparatus and records.

## Evidence links
Private local records, outside the repository and not cited by path: the Risk32v2 study records, the Ponytail capability analysis and the adversarial review of this plan.

## Decided
- By the owner (intent decisions 1 to 7, revised 2026-12-18 after the v3 result): removal verdict with the confirmatory study, margins and (D) period, the skill, the plain list, the header and Off line, compact re-injection with unknown counting as on, advice-only lean, no other skill.
- Proposed in this design, for approval: hash computed at run time; wrapper strings stay in `lean.json`; the hook exports `context`; the freeze lives in `tests/lean-session.test.js`; description "Guides lean coding." (it reuses an allowed opening verb). The entry cap of rule 10 is the owner's open question 4.

## Rejected alternatives
- Stored hash8: it can disagree with the file and needs a second test.
- Deleting `lean.json` and inlining the wrapper text: it moves packaging and trust-visible files for no gain.
- Eval and budget script rebuilding the text themselves: two copies of the hash logic drift.
- Keeping a short compact reminder: long sessions lose the body.
- Delivering to subagents by hook: rejected in the intent; briefs cover implementers.
- Mandatory lean in stages: left to the later stage-duties change, which also takes the completeness, root-cause, comment and stop duties.
- Shipping the v3 text, or judging v4 by the old "discordant wins" rule: v3 measured NOT MET and the rule is replaced by margins.
- Removing Ponytail now: on hold until the new study and the (D) period decide.

Results go to the PR body or the report, never here.
