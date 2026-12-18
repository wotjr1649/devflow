# Intent: Close the 0.20.0 deferred evidence with 0.20.1 evidence

## Problem
The [0.20.0 Codex live timing](../../specs/packaging.md#release-0200-codex-live-timing) exception moved the Codex live
model portion of every release evidence obligation, and the live child receipt of lean, to after the 0.20.0
publication. It also says missing deferred results block the next version. Tag `package-v0.20.0` exists, so 0.20.1 is
that version. 0.20.1 differs from 0.20.0 in the runtime only by the two manifest version values and the advisory
`skills/devflow/references/lean.md` (small-test rule). Collecting the same live model checks once on 0.20.0 and again
on 0.20.1 costs time and spending and adds no information, and no document says how the deferrals end. Release
maintainers and both hosts' evidence reviewers are affected.

## Outcome
The packaging contract states that the 0.20.1 release evidence, collected once on the installed 0.20.1 candidate on both
Windows hosts, closes the 0.20.0 deferrals. Each open 0.20.0 outcome is recorded as superseded, never as verified on
0.20.0. Outcomes already proven after the 0.20.0 publication stay recorded as proven. Nothing else is relaxed.

## Affected users and systems
Release maintainers, release reviewers, and the packaging contract with the documents that repeat the 0.20.0 rule:
the release smoke checklist in `docs/development.md` and the decisions in `docs/specs/eval.md`.

## Constraints
- 0.20.0 history stays intact: its section, case grades, records and the scoped FULL PASS wording are not rewritten.
- No exception for 0.20.1. Every release evidence item stays mandatory on both hosts and nothing moves after
  publication. Stop rules, safety, spending boundaries and the permission rules stay.
- No runtime, hook, manifest, version, test or eval-case change, and no model run, installation, release or Issue
  action in this change. Specs stay under 5,000 tokens each (`tests/devflow-token-budget.cjs`).

## Decisions
1. **The 0.20.0 deferrals are closed by the 0.20.1 release evidence** (owner). It is the evidence collected once on the
   installed 0.20.1 candidate on both Windows hosts, each item to its original proof standard. Reason: the only runtime
   difference from 0.20.0 to 0.20.1 is `references/lean.md` (advisory), so 0.20.1 evidence proves the same functionality
   at the same or a stricter standard and avoids running the same model checks twice.
2. **Open 0.20.0 outcomes are recorded as "superseded by 0.20.1 evidence, not verified on 0.20.0"** in the release
   record (owner). Reason: 0.20.0 was never verified for them, and the record must not imply otherwise.
3. **Proven items stay proven** (owner): the Codex first real small task on a permitted branch (PR #483) and the Claude
   live child receipt on an implementer delegation, with reviewer zero. Reason: they were observed and need no
   replacement.
4. **No other relaxation** (owner): no exception for 0.20.1, every release evidence item mandatory on both hosts,
   nothing post-publication, stops and safety unchanged. This replaces the earlier recommendation of the
   lean-test-rule intent (collect the 0.20.0 results before 0.20.1, or approve a separate 0.20.1 exception).
5. *Proposed:* closure holds only while 0.20.1 differs from 0.20.0 in nothing else in the runtime and its evidence is
   complete; otherwise the deferrals stay open and block. Reason: the owner's reason is exactly that runtime
   difference, so a wider diff voids it.
6. *Proposed:* proven items never count toward 0.20.1 items whose identity differs (the lean body changed). 0.20.1
   collects its own Claude live child receipt. Reason: [evidence reuse](../../specs/eval.md#when-to-run) needs a
   matching identity.
7. *Proposed:* leave `docs/specs/eval.md` unchanged. Reason: it is at 4,999 of 5,000 tokens, every wording I measured
   adds 5 to 13 tokens, and its "for 0.20.0 only, deferred live results stay unverified" stays true. The packaging
   section and the release record carry the supersession.

## Open questions
1. Confirm proposed decision 6: 0.20.1 collects Claude live child receipt again (the answer changes the evidence
   count, not the contract wording).
2. Confirm proposed decision 7, or name text to trim from `eval.md` so it can carry one pointer sentence.

## Acceptance criteria
- AC1. `docs/specs/packaging.md` states the closure, its reason and the 0.20.1 evidence as the closing evidence, in the
  exact wording of the spec, and the 0.20.0 section and the other `0.20.0` references keep their meaning.
- AC2. The record wording is "superseded by 0.20.1 evidence, not verified on 0.20.0", and proven items stay proven
  under their own identity.
- AC3. No relaxation: the text grants no 0.20.1 exception, keeps every item mandatory on both hosts, moves nothing
  after publication and keeps stops and safety.
- AC4. `docs/development.md` says 0.20.1 runs the deferred steps before release and closes the deferrals; `eval.md` is
  unchanged; links and budgets pass.
- AC5. The diff touches only the two documents above and this change folder; at merge the folder is archived.

## Scope, exclusions, dependencies and permissions
In: `docs/specs/packaging.md`, `docs/development.md` and this change's documents. Out: runtime, tests, eval cases,
`eval.md` (proposed), the 0.20.1 version PR, release evidence collection, tag, release, catalogs and installation.
Depends on owner approval of intent and design and an independent review of the diff. The change must merge before the
0.20.1 release decision, so readiness is judged under the new wording.
