# Intent: Add a small-test rule to lean coding guidance

## Problem
Lean (0.20.0) guides minimal complete code but says nothing about testing new logic. In a private paired comparison
against the Ponytail full-level text, lean without a test rule lost the new-assertion-test area 0-13 and wrote 9.1%
more production lines. Developers using Claude Code or Codex with lean on are affected.

## Outcome
`skills/devflow/references/lean.md` carries the owner-approved text below, which adds one rule: new nontrivial logic
gets one small test or assert self-check. The delivery mechanism is unchanged byte for byte, so each trusted fresh root still gets the body once, and the lean
token ceiling and every other budget still hold.

## Affected users and systems
Claude Code and Codex users on Windows; the shared lean reference, its startup delivery and implementer briefs; the
skills budget contract and the tests that pin the text and the caps.

## Constraints
- The delivery mechanism, hook definitions, manifests and version stay unchanged.
- Lean stays advice. Mandatory safety, branch, approval, review and verification rules stay in their existing phases.
- All other token caps stay, including the 1,300 combined route cap.
- No model-paid call, plugin installation, host trial, publication or release in this change.

## Decisions
1. **Replace the body of lean.md with the exact owner text** (spec rule 1). Reason: the comparison measured this exact
   candidate, so any wording change would make the evidence describe a different text.
2. **Raise the lean.md cap from 100 to 120 tokens** (o200k_base, whole file, LF) in the skills contract and the budget
   script. Reason: the approved text is exactly 120 tokens, so the old cap rejects it; only this cap moves. The
   combined cap still holds (spec rule 3).
3. **Version 0.20.1 holds only this change.** Other candidates stay separate. Reason: one reviewable runtime change
   per patch keeps release evidence attributable. The bump, tag and release stay separate, user-instructed steps.
4. **Ponytail is not a dependency.** The owner removes it after merge; that is out of scope. Reason: the comparison
   supports non-inferiority of this text, not a plugin-removal claim.
5. *Proposed:* leave `hooks/lean.json` (startup and recovery wrappers) and both READMEs unchanged. Reason: the wrapper
   says nothing about content, and "Lean favors reuse and focused edits" stays true.
6. Keep the original exclusion regex in the lean test unchanged. Test it against the lean text with only the rule's
   parenthetical example list removed, so only that phrase is allowed (spec rule 5). Reason: a narrowed regex would
   weaken the check for every future edit.
7. Limit AC3 to offline checks and move host observation of startup delivery to the 0.20.1 release evidence. Reason:
   observing a host needs a plugin installation in an isolated profile, which this change does not authorize; the
   delivery files stay byte-identical, so offline tests cover what this change can alter.
8. Issue, push and PR follow approval and are done by the parent under this authorization.

Evidence behind decision 1 (a private local study, identified only by its lock hashes: risk32 lock e4208d93..., risk32v2
lock c159ec49...; never a release gate): a pre-registered paired
comparison of this candidate with the Ponytail full-level text, 4 coding tasks on 2 hosts (Claude Sonnet 5.5, Codex
gpt-6.1-sol) over 2 rounds, 32 calls, graded by a blind Opus judge. It met the prespecified non-inferiority rule in
all five areas: hidden checks 0-0 (ceiling), new-assertion test 3-0 (lean 16/16 against 13/16), tokens 0.920,
production lines 0.979, strict format 16/16. Limits: 16 pairs, task overlap with the rule's examples in both arms,
saturated hidden checks, an unverified Codex model; it shows non-inferiority, not superiority.

## Open questions
Release-time questions only the owner can answer. They do not block approving, building or merging this change; each
gates the later 0.20.1 release.
1. **Codex live evidence timing.** The [0.20.0 Codex live timing](../../specs/packaging.md#release-0200-codex-live-timing)
   exception is for 0.20.0 only, and it says missing deferred results block the next version. Tag `package-v0.20.0`
   exists, so 0.20.1 is that next version. Recommended: collect the deferred 0.20.0 Codex live results and live child
   receipt before the 0.20.1 release. The alternative is a separate owner-approved exception recorded in packaging.
2. **Behavior eval at release.** The [release row](../../specs/eval.md#when-to-run) runs a Sonnet behavior eval when
   runtime files changed gate meaning, and otherwise needs valid evidence for every changed runtime file. Lean is advice,
   not a gate, but the private local study tested neither this revision's package nor the identity that row requires.
   Recommended: treat it as descriptive, have the release review say why no gate changed, and list model compliance as
   open in the release notes. The alternative is a separately approved paid behavior run with its own ceiling.

## Acceptance criteria
- AC1. `skills/devflow/references/lean.md` equals the owner text exactly: one line plus one LF.
- AC2. lean.md is at most 120 tokens; the skills spec and budget script both say 120; every other cap is unchanged and
  every cap, including entry plus any stage plus lean at 1,300, passes.
- AC3. Offline: the delivery files are byte-identical to the base, the handler output for a fresh root holds the new body
  once, and resume, fork, child and compact input deliver no new body. Host observation moves to the 0.20.1 release
  evidence.
- AC4. Lean still holds no Git policy, approval or review rules and no gate; tests reject the removal of its protections
  and of the new test rule.
- AC5. Only the lean text, its two caps, the spec wording it needs and its tests change: no hook, manifest, version,
  package or release change.

## Scope, exclusions, dependencies and permissions
In: lean.md, the skills contract budget row and lean description, the budget script and the lean tests in
tests/skills.test.js. Out: hooks, manifests, version bump, tag, release, catalogs, plugin installation and host trials, Ponytail removal,
other 0.20.1 candidates, new eval runs and spending. Depends on owner approval and independent review. Release effects need a
separate instruction and the answers to the open questions.
