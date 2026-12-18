# Spec: Supersede the 0.20.0 deferred evidence with 0.21.0 evidence

## Goal
Record in the packaging contract how the 0.20.0 deferrals end, as the [intent](intent.md) decides, without relaxing
any other rule.

## Rules
1. **Section intro.** In `docs/specs/packaging.md`, under "Release 0.20.0 Codex live timing", replace

```text
This one-version exception owns the timing and the outcome evidence; [eval](eval.md#decisions) and the
[release smoke checklist](../development.md#release-smoke-checklist) reference it.
```

   with

```text
This exception applied to 0.20.0 only and owns that timing and the outcome evidence; [eval](eval.md#decisions) and the
[release smoke checklist](../development.md#release-smoke-checklist) reference it. It never extends to 0.21.0 or a later
version; [0.21.0 evidence closes its deferrals](#0200-deferrals-closed-by-0210).
```

2. **Next-version sentence.** In the same section's Assertions bullet replace

```text
Missing deferred results block the next version, which follows normal prerequisites.
```

   with

```text
Missing deferred results block the next version, which follows normal prerequisites, until
  [0.21.0 evidence closes them](#0200-deferrals-closed-by-0210).
```

3. **New section.** Insert after the line "It adds no runtime or permission change, retest authority or comparison
   claim.", after one blank line, this text, ending before "## Release and rollback":

```text
## 0.20.0 deferrals closed by 0.21.0

The deferrals are the Codex live model portion of every release evidence obligation and the live child receipt of lean
on both hosts.

- **Closure.** The 0.21.0 [release evidence](#release-evidence), collected once on the installed 0.21.0 candidate on
  both Windows hosts, each item to its original proof standard, closes them. Reason: 0.21.0 differs from 0.20.0 in the
  runtime only by the two version values and the advisory `references/lean.md`, so its evidence covers and replaces
  the deferred outcomes, at the same or a stricter standard, instead of proving them on 0.20.0, and the same model checks
  are not run twice.
- **Record.** The release record marks each deferred outcome still open after 0.20.0 "superseded by 0.21.0 evidence, not
  verified on 0.20.0" and never as verified on 0.20.0. Original records and case grades stay.
- **Proven stays proven.** Outcomes proven after the 0.20.0 publication stay recorded as proven under their own
  identity: the Codex first real small task on a permitted branch (PR #483) and the Claude live child receipt on an
  implementer delegation, with reviewer zero. They never stand in for a 0.21.0 item whose identity differs.
- **No other relaxation.** 0.21.0 has no exception: every release evidence item stays mandatory on both hosts, none
  moves after publication, and stops, safety and the 0.20.0 still-required list stay. A 0.21.0 runtime that differs
  from 0.20.0 in anything else, or incomplete 0.21.0 evidence, leaves the deferrals open and blocking. The comparison is
  the `package-v0.20.0` package against the 0.21.0 release package, with the automatically pinned `SOURCES.md` source
  link normalized.
```

4. **Smoke checklist.** In `docs/development.md` (Release smoke checklist) replace

```text
Collect live child receipt on the first applicable post-publication delegation. Installation,
```

   with

```text
Collect live child receipt on the first applicable post-publication delegation. From 0.21.0 every step runs before release, and that run closes these deferrals ([supersession](specs/packaging.md#0200-deferrals-closed-by-0210)). Installation,
```

5. **Unchanged on purpose.** The section's four bullets other than rule 2's sentence, the 0.20.0 mentions in Release
   readiness and Release evidence, `eval.md` (budget and truth, intent decision 8), all runtime files, tests and
   archives. Their 0.20.0 scope stays accurate after the supersession.
6. **Budget.** Measured with `tests/devflow-token-budget.cjs`'s encoder: packaging.md 2,856 before and 3,386 after
   the edits; eval.md 4,999 and untouched, so its edit stays out unless the owner names a trim.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | exact-wording check of the plan (each new block is a substring of its file; each old block is gone); `git diff -U0` on packaging.md | the branch | rules 1 to 3 present verbatim; three hunks; every removed line is a line of an old block in rules 1 and 2 | a changed 0.20.0 bullet, heading or link anchor |
| AC2 | exact-wording check; review reading of the Record and Proven bullets | rule 3 text | the quoted record wording appears once; both proven items named with their identity | "verified on 0.20.0" for an open outcome |
| AC3 | review trace of rule 3's No other relaxation bullet and the unchanged Still required bullet | packaging.md | no 0.21.0 exception, both hosts mandatory, no post-publication move, stops and safety named | a new waiver, host exemption or deferral |
| AC4 | `node --test tests/links.test.js`; `node tests/devflow-token-budget.cjs`; exact-wording check for rule 4; `git diff --quiet origin/main...HEAD -- docs/specs/eval.md` | the branch | links and anchors resolve; documents under 5,000; eval.md identical | a broken anchor, an over-budget document |
| AC5 | `git diff --name-status origin/main...HEAD` | the branch | only packaging.md, development.md and the change folder (or its archive move) | any runtime, test, hook, manifest, version or other spec path |
| all | `node --test tests/*.test.js` | the branch | no failure or cancellation; skips reported | a weakened check |

## Contracts changed
[Packaging](../../specs/packaging.md) owns the supersession (rules 1 to 3). The [release smoke
checklist](../../development.md#release-smoke-checklist) repeats it (rule 4). [Eval](../../specs/eval.md#decisions)
keeps its 0.20.0-scoped sentence.

## Preservation
Keep the 0.20.0 exception text, its still-required list, outcome evidence rule and stop rules, the release evidence
list, the release and rollback order, archived records, and every runtime, test and eval file.
