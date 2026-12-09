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

Section figures include their headers. Route manifests, each from a fresh session, cost loaded file tokens plus 50 per
read after the entry (a fixed proxy for the tool round trip, not measured host cost): Issue Build = entry + Build =
1,491; Resume = entry + Resume = 1,278; assigned Design = entry + Design = 1,537. A ready-handoff Build (entry +
Resume + Build) and delegation (+ Delegation) are variants the budget script prints but does not cap. Descriptions,
the card and AGENTS.md are startup costs, compared separately; Claude Code omits explicit-only stage descriptions and
Codex may list them, so their sum is a conservative bound.

## Rules
1. Entry: Terms, Issue I/O, the common safety core and the stage router stay inline. The assigned-change rules move to
   `skills/devflow/references/assigned-change.md`, opened with "Done when" like Delegation. The entry keeps one line:
   only an explicit user assignment is one, and it reads that reference before any other read. The reference keeps:
   an Issue, card, plan or stage command alone assigns nothing; unassigned work skips the lookup and `change-check`;
   assigned work runs `change-check` alone before records or diff and HOLDs on its hold. Issue I/O stays inline for
   common Issue paths. documents.md Skill references names seven explicit-only stage skills and exactly two
   conditional references: Delegation and Assigned changes.
2. Stage skills: remove sentences a capable model follows unprompted and sentences a spec, the CLI or a test already
   enforces; keep every safety rule. The guard line becomes "Load the devflow skill first unless it is loaded or a
   delegation brief named this file; its safety rules govern this stage." in every stage skill.
3. Budget script: per-file caps drop to at most today's size; each route manifest is capped below its baseline
   (rule 4); the sum of all skill descriptions is capped at its baseline of 499, asserted apart from file and route
   caps. Doctor's `SKILL_CAPS` and documents.md Size budgets agree with the script.
4. Compare the named route manifests before and after with the same formula. Each of Issue Build, Resume and
   assigned Design must stay below its baseline; a longer common route is a failure even when files shrink.
5. `skills.test.js`: exact-sentence pins of skill prose (T11, T15 and similar) become keyword pins. Each safety rule
   is pinned to its owning file and section by ordered key phrases, with each limiting word (never, only, not, until,
   before) bound to the phrase it limits. Each pin is tested by deletion, limiter removal, relocation to another
   section or file, and a reassigned negation (for example "Delegates publish …; … changes never need approval").
   Where a duplicate count matters, the count stays pinned. The safety-floor wording rule of documents.md stays.
   Exact pins on parsed labels, headers, the guard line, links and structure stay; the reference list pin allows
   exactly the two references and still rejects old stage reference paths.
6. Resume Handoff passes, for each attempt, the evidence that ruled it out.
7. change-evidence.md: an attempt is a fix reproduction that reached its intended assertion. An environment failure
   is recorded separately, never as a `finding.attempts` row with a failing exit code; a run whose execution is
   unknown stays pending.
8. Plan: small bounded work whose scope, files and checks are named keeps only Issue records, no change folder.
9. `AGENTS.md` keeps only routing, commands, boundaries and language that no other file owns; no dated, versioned or
   soon-stale text. Its size test, by `o200k_base`, drops to 900 tokens; the diff review judges staleness.
10. The card's lifecycle line stays under 45 tokens and keeps its trigger list, invocation before acting or answering
    even with diffs or commands (#135), and the delegated-session exception.
11. Doctor requires `delegation.md` and `assigned-change.md`; any other Markdown reference warns; repository.md says so.

## Acceptance criteria and assertions
| Criterion | Assertion | Fails when |
|---|---|---|
| Entry router | budget script: entry below 750; skills.test: the rule 1 contents pinned in the reference, pointer line in entry, two-reference list | the rules stay inline, vanish or lose a limit |
| Stage trims and evidence | each moved or deleted safety rule has a row in the private evidence record; its replacement is loaded on that route or enforced at runtime | a safety rule is gone, or replaced only by a spec or test |
| Caps | budget script fails a file, route or description sum over its cap; a self-check feeds each kind an over-cap and an at-cap fixture | a cap is missing, unenforced or off by one |
| Routes | budget script prints the three manifests and the variants and fails a manifest at or above 1,491, 1,278 or 1,537 | a common route grows |
| Keyword pins | skills.test mutation cases per pin: delete, drop the limiter, move section or file, reassign the negation | a mutation passes |
| Resume handoff | keyword pin: attempts, evidence, ruled out in Resume | the phrase is removed |
| Attempts | keyword pin in change-evidence.md | the rule is missing |
| Plan exemption | keyword pin in Plan | missing |
| AGENTS.md | size test at 900; no date or version pattern in it | it grows or dates itself |
| Card line | card test: under 45 o200k_base tokens; keeps every trigger, invocation before acting or answering even with diffs or commands, and the delegate-brief exception | size or meaning changes |
| Doctor | doctor test: both references required, a third Markdown reference warns | the check passes either way |
| Suite | full suite and budget script pass; independent review | any failure |

## Contracts changed
documents.md Size budgets and Skill references, change-evidence.md attempts, repository.md doctor, the entry and stage skills, issues.md
card line.

## Preservation
Every safety rule of the entry, stage skills and Delegation keeps its meaning and file, or moves with an evidence row.
Stage names, Issue I/O, `change-check` order and behavior, the ledger, hooks and the card's fields are unchanged.
