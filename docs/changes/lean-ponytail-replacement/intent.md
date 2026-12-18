# Intent: Replace Ponytail with a devflow lean skill

## Problem
Ponytail (third party, already disabled on both hosts) still carries lean-coding duties devflow lacks. Lean 0.21.0 has
no rule for change completeness, root-cause fixes, comment discipline, stopping when done, and
lean is a reference file delivered by a hook, so its text and the entry's budget are entangled. Compaction can also
drop the body, because only a short reminder follows it. Developers using Claude Code or Codex with lean on are
affected, and so is the owner, who cannot yet remove Ponytail without losing duties.

## Outcome
- A dedicated explicit-only skill `skills/devflow-lean/SKILL.md` holds a rewritten lean text. The old reference is
  gone and nothing points to it.
- The startup, clear and compact hooks deliver that text, and each session shows which text it received.
- Ponytail is removed only after a full removal verdict (decision 1). The verdict states non-inferiority on the measured
  tasks plus owner-approved dispositions, never superiority; an observation period with tripwires follows removal (decision 1).

## Affected users and systems
Claude Code and Codex users on Windows; the lean hook (`hooks/lean.cjs`, `hooks/lean.json`); the entry and delegation
lean lines; the workflow, skills, packaging and eval contracts and `docs/development.md#lean-delivery`; the package
build script, the serial-trigger eval and the tests that pin the text, caps and delivery.

## Constraints
- Lean stays advice that the user can switch off anywhere, including inside devflow stages (workflow conversation mode,
  skills contract). It holds no Git, approval or review rule.
- The injected startup text is at most 200 o200k_base tokens. Entry plus any one stage plus lean stays at most 1,300.
  The all-descriptions cap of 499 includes the new skill's description even though it is explicit-only, so Design
  must show the headroom.
- The 0.21.0 evidence covers only the 0.21.0 injected bytes. Any byte change, the header line included, needs its own
  measurement.
- Tracked text makes no cost, superiority, workflow or general replacement claim ([packaging](../../specs/packaging.md#release-evidence),
  [eval](../../specs/eval.md)). The verdict is a private, reversible owner decision. The task-cost rules in development.md
  govern devflow performance claims and do not apply to it.
- Compact injection and the hook change are a trust and security change: they need a READY audit and a Codex hook
  re-trust after update, which this change only requests.
- Paid model runs need a separate spending approval with a ceiling.

## Decisions
All numbered decisions were made by the owner on 2026-12-18.
1. **Ponytail is removed only after a full removal verdict that the released lean is not worse than Ponytail on the
   measured tasks, followed by an observation period.** The verdict needs all of:
   - (A) a new pre-registered confirmatory study of the exact startup injection bytes (decision 4) against the unchanged
     Ponytail 5.4.0 full arm on both hosts. Non-inferiority margins replace the earlier "discordant wins" rule. Hidden
     checks and new-assertion tests pass when the lower bound of a 90% paired score interval for the difference of
     proportions stays above -0.20. Tokens and production lines pass when the upper bound of the 90% interval of the
     lean/Ponytail ratio is at most 1.10. Strict format passes when lean has at most one more strict-format failure
     than Ponytail. The study has two stages, 48 pairs (four tasks, two hosts, six rounds) and at most 100 model
     sessions. More than one eighth of pairs excluded fails hidden checks and new-assertion tests. It stops for futility
     after stage 1 (16 pairs) when more than one eighth of its pairs are excluded, the point estimate of the paired
     difference for hidden checks or new-assertion tests is -0.20 or lower, or the point ratio for tokens or production
     lines exceeds 1.10. Reason for the size and the format allowance: with 32 pairs and no allowance an equal text
     failed in about 30% of simulated studies; at 48 pairs it passes 85% to 98% while a true 0.20 loss passes about
     5%. It runs only after a separate spending
     approval with a ceiling. The full statistical pre-registration lives with the private apparatus, is reviewed
     independently before any paid call, and its SHA-256 is fixed before stage 1. The v3 result below is reported
     alongside it;
   - (B) every Ponytail capability in both installed versions (5.3.3 Claude, 5.4.0 Codex) has an owner-approved
     disposition: the capability table below, and approving this intent is the sign-off;
   - (C) the delivered lean hash is observed in fresh sessions on both hosts per the lean delivery procedure, and the
     full test suite passes;
   - (D) an observation period of 2 to 4 weeks that starts at the removal decision, with tripwires: new nontrivial logic
     without a test, a fixed bug that recurs, or a regression the owner notices. On any tripwire the owner may re-enable
     Ponytail and then turns devflow lean off in each conversation. Ponytail stays installed, disabled unless re-enabled.

   If (A) fails or stops for futility, the new text does not ship: the 0.21.0 injected bytes stay unchanged and the
   owner decides from the 0.21.0 evidence. Reason: the 0.21.0 evidence covers only those bytes, and an agentic
   hook-delivered comparison is a new study, not a rerun. The result is read as "not worse within the margins on these
   tasks", not "better in every area".

   Why (A) changed: the v3 text (the lean body of decision 3 except its test and stop lines) measured NOT MET in the
   earlier apparatus, in the test area on Claude; the per-host counts go to the PR body. Diagnosis, a hypothesis from
   private records: v3 weakened the test rule ("leaves ...; trivial changes need none") and its stop sentence offered an
   exit ("stop; mention other improvements instead of making them, and name unrun checks"), echoing the stop guidance in
   [Anthropic's Sonnet 5.5 prompting guide](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-5)
   (section "Steer initiative and scope"). Ponytail removal is on hold until the new study decides.

2. **Lean moves to `skills/devflow-lean/SKILL.md`**, explicit-only (`disable-model-invocation: true`, `agents/openai.yaml`
   with `allow_implicit_invocation: false`). `skills/devflow/references/lean.md` is retired and every reference moves.
   Reason: the owner chose earlier to split lean out of the entry, and explicit-only adds no model-routing cost.
3. **The lean text is rewritten as plain sentences in a short list (v4).** It keeps every current duty and adds the
   Ponytail essentials:
   - change completeness (callers, tests, fixtures, config, exports);
   - fix a bug's root cause once, in shared code;
   - comment only the why the code cannot show;
   - when the request, with any test it needs, is done, stop and mention other improvements instead of making them.

   The test rule is: new nontrivial logic (branch, loop, parser, money, security) needs one small test or assert
   self-check, which is not an extra. Reason: the v3 test and stop lines measured worse on Claude (decision 1), so v4
   changes only those two lines. The test rule carries no scope wording ("part of the request"), because lean is advice
   the user can switch off and switching cannot change the request's scope (workflow.md, Conversation mode). The stop
   line says "with any test it needs", so it does not presume a test for a trivial change. The narrow duty to name unrun
   checks is dropped (capability table: accept loss). Withdrawn earlier choices: a 160-token cap (it forced dense
   wording), "add test files only when asked" (it lost the test area 0-13 without a test rule and conflicts with
   completeness), and the v3 test and stop wording.
4. **Startup and clear inject** a first line `devflow-lean on (<hash8>).` (hash8 is the first 8 hex characters of the
   SHA-256 of the body), the body, and a last line `Off: the user says \`devflow lean off\`.` The whole injected text is at
   most 200 tokens. A test freezes the SHA-256 of the startup injection so later changes cannot alter the measured
   bytes. Reason: each session shows which text it received, and (A) measures exactly those bytes.
5. **Compact injects the body again, and unknown counts as on.** Ponytail re-injects its rules on compact, while
   devflow's 29-token reminder lets long sessions lose the body. After compaction the body applies unless the conversation
   shows the user turned lean off. Reason: on is the default, and lean is advice with no authority. Accepted risk: an off
   choice lost by a summary re-enables lean until the user repeats `devflow lean off`. The compact text is at most
   200 tokens and must not claim lean is on when the conversation shows it off.
6. **Lean stays advice that the user can switch off anywhere.** Reason: making it mandatory contradicts the skills
   contract and conversation mode. Stage duties against over-judgment, over-design, over-implementation and
   over-verification belong to a separate later change (Plan, Design, Build and Test each own one; a single-owner
   static test and Test review check them) that must not change the frozen injected bytes. Lean's completeness, root-cause, comment and stop duties also become Build and
   Test stage duties in that later change. Reason: inside devflow they then hold even when lean is off, and outside devflow
   lean alone carries them.
7. **No new skill besides devflow-lean.** Every other Ponytail capability is rejected or an accepted loss, per row below.
- The narrow "skipped/unchecked and risk" duty of the earlier proposal (unrun checks only) is dropped by decision 3; its
  capability row is an accepted loss.

### Capability table (Ponytail 5.3.3 and 5.4.0)
| Capability | Disposition | Reason |
|---|---|---|
| "Lazy senior developer" persona | reject | Lean's rules carry the behavior; a persona costs tokens |
| Reply ends with skipped/unchecked work and risk | reject; accept loss | The narrow unrun-checks duty was dropped in v4 (decision 3); a stop-sentence exit may have cost the test duty |
| Scope list of callers, tests, fixtures, config, exports; finish the whole change | absorb | Completeness is missing and the main real-use gap |
| Check what the change could break for users | already in lean | The preserve list keeps data, security and interfaces |
| Option ladder, reuse, standard library, no dependency for a few lines | already in lean | Same order; naming skipped features is covered by the stop-and-mention duty |
| No wrapper, abstraction, type conversion or "for later" code; keep layers | already in lean | Wrappers, abstractions and conventions are covered; the rest costs tokens for small gain |
| Shortest working diff; a one-liner needing decoding is not short | already in lean | "Fewest lines when equally clear"; the plain-list rewrite must keep it |
| Comment only the why | absorb | Cheap, measured lines area unaffected |
| Bug fix: grep every caller, fix the root cause once in shared code | absorb | Prevents duplicate fixes in each caller |
| Moved code keeps validation; equal options take the edge-case-correct one; never-cut list | already in lean | Preserve list and "merge only equivalent paths" |
| Test rule (nontrivial logic gets one small test or assert self-check) | absorb, own wording | Withdrawn variants lost the test area; the test is named as not an extra (decision 3) |
| Shortcut marker comments and the debt skill | reject | Extra comments and a ledger no stage owns |
| Levels lite/full/ultra, persisted default mode, statusline badge | reject | Conflicts with "persist nothing" and on/off only; "challenge only genuine conflicts" covers the useful part |
| Trigger phrases in the description | reject | Lean is explicit-only and hook-delivered |
| Session persistence statement | already in entry | Resume, fork and compact preserve the choice |
| SessionStart rule injection on startup and clear | already in lean | Same events; resume injects nothing because context persists |
| Re-injection on compact | absorb | Decision 5; long sessions otherwise lose the body |
| SubagentStart injection | reject; accept loss | Outside devflow, subagents get no body. Inside it, implementers get the body from the brief; reviewers and explorers get none |
| UserPromptSubmit mode tracker | reject | Adds a per-prompt hook and trust surface; the model-followed on/off stays, a known reliability difference |
| Codebase map at start | accept loss | Never compared against lean; adds up to 2,000 characters every start; reuse relies on search |
| Band, board, ledger, webhook; other-host adapters and command files; 5.4.0 hook hardening and privacy defaults | reject | Telemetry and consent surface; devflow stores no flag and targets two hosts |
| ponytail-review (lean lens, boundary probing) | reject; accept loss | Test review already checks boundaries; the "Lean: -N lines" lens has no Codex equivalent |
| ponytail-audit | reject | Design audit runs only for trust or security designs |
| ponytail-gain and ponytail-help | reject | Display only; its numbers are not devflow evidence |
| ponytail-task-to-pr (5.4.0 only) | reject | Build, Test and Deploy gates are stricter, and it publishes to GitHub |

## Open questions
1. Open a Korean Issue for this change? It needs the owner's instruction.
2. What spending ceiling applies to the paid study in (A) (at most 100 model sessions)?
3. When are the release and installation, on which (C) and the final verdict depend?
4. Which way fits the entry under its 500-token cap? The new fallback link costs 5 tokens, and no existing wording of the
   entry can be shortened without editing a pinned safeguard. Recommended: raise the entry cap to 505 and change nothing
   else. The alternative is a 501 cap with a plain path instead of a link and `Resume/fork preserve.`, which edits three
   pinned entry sentences.

## Acceptance criteria
- AC1. `skills/devflow-lean/SKILL.md` exists with `disable-model-invocation: true`, and its `agents/openai.yaml` sets
  `allow_implicit_invocation: false`, checked for both hosts.
- AC2. `skills/devflow/references/lean.md` is removed and no reference remains in tests, `scripts/build-plugin-package.cjs`,
  `evals/serial-trigger.cjs` or the specs (a search finds none), except the one sentence of `docs/specs/packaging.md` that
  records what the released 0.21.0 runtime contained.
- AC3. Startup and clear emit the header, body and Off line in the current hook output shape. Compact emits the body again under a header
  that applies it only when the conversation does not show lean off. Resume, fork and child events emit nothing.
- AC4. A test freezes the SHA-256 of the startup injection and fails when any byte changes.
- AC5. The body keeps every current duty and each added duty of decision 3; a test fails when any one is removed or when
  the v3 test-rule or stop-sentence wording returns.
- AC6. The lean text holds no Git, approval or review rule and no precedence wording over other rules, and mandatory
  rules stay outside it.
- AC7. Implementers alone get the body, and only while lean is on; reviewers, off and unknown get none.
- AC8. The startup injection is at most 200 tokens; entry plus any one stage plus lean is at most 1,300; the
  all-descriptions cap holds; the token budget script and the skills contract carry the new caps.
- AC9. (A) the confirmatory study of the exact frozen startup bytes meets its pre-registered margins in all five areas,
  cited by the SHA-256 of the pre-registration (fixed before stage 1) and by the result record's hash, with the v3 NOT MET result
  reported alongside.
- AC10. (C) on both hosts: the delivered hash matches in fresh sessions, per the lean delivery procedure.
- AC11. `node --test tests/*.test.js` passes.
- AC12. The verdict record states (D): the 2 to 4 week period from the removal decision, the three tripwires, the owner's
  option to re-enable Ponytail and turn devflow lean off in each conversation, and Ponytail kept installed, disabled unless re-enabled.

## Scope, exclusions, dependencies and permissions
In: `skills/devflow-lean/`, removal of `skills/devflow/references/lean.md`, the lean lines of `skills/devflow/SKILL.md`
and `references/delegation.md`, `hooks/lean.cjs`, `hooks/lean.json`, the lean parts of the workflow, skills, packaging
and eval specs, `docs/development.md`, the lean sentences of `README.md` and `distribution/README.md`,
`scripts/build-plugin-package.cjs`, `evals/serial-trigger.cjs` and their tests.

Out: stage-skill and entry rewrites (a later change), optimizing the startup injection after the study passes (a later
change; any byte change needs its own measurement), the `hooks/hooks.json` launcher, version bump, tag, release, host
installation or re-trust, Ponytail uninstallation, Issue and PR creation.

Depends on owner approval of this intent, a READY trust and security audit of the hook change, independent review,
and the private apparatus with its independently reviewed pre-registration for (A). Spending, release, installation and Codex hook re-trust each need a separate
instruction from the owner.
