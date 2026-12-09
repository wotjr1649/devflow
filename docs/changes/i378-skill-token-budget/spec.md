# Spec: cap devflow's fixed token cost (#378)

## Goal
Using devflow costs fewer always-present and per-request tokens than today on every common path, bounded by caps the
budget script enforces, with the same safety rules and stage roles.

## Baseline (2026-12-09, `o200k_base`, files with frontmatter)
| Unit | Tokens |
|---|---|
| entry `SKILL.md` (Terms 150, Issue I/O 81, Work and proof 291, Stages 283) | 920 |
| Delegation reference | 377 |
| stage skills: Plan, Design, Build, Test, Deploy, Maintain, Resume | 340, 567, 521, 392, 617, 218, 308 |
| stage guard line, in each stage skill | 39 |
| skill descriptions: devflow; three independent skills; seven stage skills | 102; 246; 151 |
| resume card lifecycle line (`SKILL_HINT`) | 72 |
| project `AGENTS.md` | 1,073 |

Paths (skill text a session loads): Issue Build = entry + Build = 1,441; Resume = entry + Resume = 1,228; assigned
change = entry + Design = 1,487.

## Rules
1. Entry: Terms, Issue I/O, the common safety core and the stage router stay inline. The assigned-change rules move to
   `skills/devflow/references/assigned-change.md`, opened with "Done when" like Delegation. The entry keeps one line:
   only an explicit user assignment is one, and it reads that reference before any other read. Issue I/O stays
   inline because Issue paths are the common case.
2. Stage skills: remove sentences a capable model follows unprompted and sentences a spec, the CLI or a test already
   enforces; keep every safety rule. The guard line becomes "Load the devflow skill first unless it is loaded or a
   delegation brief named this file; its safety rules govern this stage." in every stage skill.
3. Budget script: per-file caps drop to at most today's size; a new cap applies to each path total (rule 4) and to the
   sum of all skill descriptions; doctor's `SKILL_CAPS` and documents.md Size budgets agree with the script.
4. Path totals count the entry, each reference the path must read, the stage skill and 50 tokens per extra read for
   the tool round trip. Each of Issue Build, Resume and assigned change must stay below its baseline; a longer common
   path is a failure even when files shrink.
5. `skills.test.js`: exact-sentence pins of skill prose (T11, T15, the safety-floor test and similar) become keyword
   pins. A safety rule is a set of words that must share one sentence in its owning file. The pin fails when the rule
   is deleted, its negation or limiting word (never, only, not, until, before) is removed, or it moves to another file.
   Exact pins on parsed labels, headers, the guard line, links and structure stay.
6. Resume Handoff passes, for each attempt, the evidence that ruled it out.
7. change-evidence.md: an attempt is a fix reproduction that reached its intended assertion. An environment failure
   is recorded separately; a run whose execution is unknown stays pending.
8. Plan: small bounded work whose scope, files and checks are named keeps only Issue records, no change folder.
9. `AGENTS.md` keeps only routing, commands, boundaries and language that no other file owns; no dated, versioned or
   soon-stale text. Its size test drops to 900 tokens.
10. The card's lifecycle line keeps its trigger list and the delegated-session exception in about half the tokens.
11. Doctor accepts `references/assigned-change.md` and still warns about any other file in `references/`;
    repository.md says so.

## Acceptance criteria and assertions
| Criterion | Assertion | Fails when |
|---|---|---|
| Entry router | budget script: entry below 750; skills.test: assignment rules only in the reference, pointer line in entry | the rules stay inline or vanish |
| Stage trims and evidence | each moved or deleted safety rule has a row in the evidence table below, kept in sync by review | a safety rule is gone without a row |
| Caps | budget script fails a file, path or description sum over its cap; a self-check feeds it an oversized fixture | a cap is missing or not enforced |
| Paths | budget script prints the three path totals and fails any at or above baseline | a common path grows |
| Keyword pins | skills.test mutation cases: delete, drop the negation, move to another file; each fails | a mutation passes |
| Resume handoff | keyword pin: attempts, evidence, ruled out in Resume | the phrase is removed |
| Attempts | keyword pin in change-evidence.md | the rule is missing |
| Plan exemption | keyword pin in Plan | missing |
| AGENTS.md | size test at 900; no date or version pattern in it | it grows or dates itself |
| Card line | card test: line under 40 tokens, keeps the trigger words and the brief exception | the trigger list shrinks |
| Doctor | doctor test: the new reference is accepted, another file still warns | the check passes either way |
| Suite | full suite and budget script pass; independent review | any failure |

## Safety-rule evidence (filled during Build)
| Rule | Before (file) | After (file) or enforcing source |
|---|---|---|

## Contracts changed
documents.md Size budgets, change-evidence.md attempts, repository.md doctor, the entry and stage skills, issues.md
card line.

## Preservation
Every safety rule of the entry, stage skills and Delegation keeps its meaning and file, or moves with an evidence row.
Stage names, Issue I/O, `change-check` order and behavior, the ledger, hooks and the card's fields are unchanged.
