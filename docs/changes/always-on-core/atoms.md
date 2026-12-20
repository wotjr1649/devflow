# Atom map: always-on core

Spec rule 2. Source texts are quoted from the sources at base `2c745149`. "Core line" is the line number in `skills/devflow/SKILL.md` of the adopted version. Token counts are whole-file counts (o200k_base, frontmatter included, LF).

## Attempts

| # | Where | Tokens | Result |
|---|---|---|---|
| 1 | first Build attempt (before the 480 cap), entry text kept, lean and restraint lightly merged | 486 | over the then cap 400 |
| 2 | same, connectives trimmed | 480 | over the then cap 400 |
| 3 | same, telegraphic | 477 | over the then cap 400; changed "this turn" to "now" (blurred E10) |
| 4 | same, most aggressive | 472 | over the then cap 400; blurred E10, E14 and R4 |
| 5 | this Build, entry verbatim, lean verbatim, four labelled restraint lines | 519 | over 480 |
| 6 | entry verbatim, work lines merged, no labels | 491 | over 480 |
| 7 | arrows `->` to `>`, "owner decisions to the user" | 489 | over 480 |
| 8 | E3-E6 on one line, "Take first that fully works" | 488 | over 480 |
| 9 | R1 merged into the L1 line (both say no speculative options) | 482 | over 480 |
| 10 | "test/assert self-check", "owner decisions to user"; R1 on its own line | 480 | **adopted first version, committed** |

| 11 | "recommended first with outcomes" | 479 | rejected: drops "each" of R3 (explain each outcome) |
| 12 | "credible failures" for "credible failure modes" | 479 | rejected: R4 names failure modes |
| 13 | "Handoff resume: first action this turn." | 478 | rejected: E10 says do its first action; the shorter line no longer tells the model to act |
| 14 | "every affected caller, test, fixture, config, export" singular form | 480 | no gain |
| 15 | R3 clauses separated by semicolons | 480 | no gain |
| 16 | "stdlib/platform" and "installed deps" | 480 | no gain |
| 17 | "recommended first, each outcome" and "recommended first, outcomes explained" | 480 | no gain |
| 18 | L6 merged into the L3 line | 480 | no gain |

Decision: no wording below 480 carries every atom without blurring one (attempts 11-13 are the only smaller ones and each drops a word that carries an atom's meaning). Attempts 11-18 were measured without a candidate commit. The adopted version is attempt 10 at 480 tokens, the cap stays 480.

Attempts 1-4 are not candidates: each was measured against the earlier 400 cap and 3 and 4 already blurred meaning.

## Atoms

| Atom | Source text | Core line |
|---|---|---|
| E1 | `Before routing read [common](references/common.md).` | 6 |
| E2 | Personally verify checkout branch via trusted host or `.git/HEAD`. | 7 |
| E3 | Default/unknown blocks edits/edit requests/promises. | 7 |
| E4 | Never offer/request exceptions. | 7 |
| E5 | Only explicit user requests lift default. | 7 |
| E6 | Never push default. | 7 |
| E7 | Target: ask ties. | 8 |
| E8 | Bounded verifiable work skips docs unless consequential. | 8 |
| E9 | For consequential build/merge verify user-approved `approval <folder>` hashes. | 9 |
| E10 | Handoff resume: do its first action this turn. | 10 |
| E11 | Read first matching `../devflow-<stage>/SKILL.md`, never invoke: | 11 |
| E12 | Incident/regression->Maintain; New->Plan; Resume/status->`stage docs/changes/<id>` alone->result; Approved criteria unmet->Build->Test; Review->Test; PR/archive->Deploy (arrows are `>` in the core) | 12-17 |
| E13 | `node "<entry directory>/scripts/devflow-check.cjs" <command>` | 18 |
| E14 | Missing: hold without searching. | 19 |
| E15 | `[Lean](../devflow-lean/SKILL.md)` | deleted: the core carries the work rules |
| E16 | `[Before delegation](references/delegation.md)` | 20 |
| L0 | Honor explicit requirements; challenge only genuine conflicts. | 22 |
| L1 | Skip speculative features, options, wrappers, abstractions and dependencies. | 23 ("No ...", commas) |
| L2 | Take the first that fully works: project code, standard library or platform, installed dependencies, one clear line, minimal readable code. Fewest lines when equally clear. | 25 ("Take first", "standard library/platform", "fewest lines if equal") |
| L3 | Prefer deletion; merge only equivalent paths. | 26 |
| L4 | Minimal complete diff: every affected caller, test, fixture, config and export. Fix root causes once in shared code. | 27 ("all affected callers, tests, fixtures, config, exports") |
| L5 | New nontrivial logic (branch, loop, parser, money, security) needs one small test or assert self-check, which is not an extra. | 28 ("one small test/assert self-check, not an extra") |
| L6 | Comment only the why. | 29 |
| L7 | Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data. | 30 |
| L8 | When the request, with any test it needs, is done, stop; mention other improvements instead of making them. | 33 ("Stop when the request and its tests are done; mention other improvements."; stopping already excludes making them) |
| R1 | Choose the smallest design that meets the criteria. Reuse what fits. Leave speculative options out. | 24 and 23 (over-design; "no speculative options" is carried by L1's line) |
| R2 | Resolve technical facts from evidence. Never infer business rules or authority from code. State low-risk assumptions. Leave owner decisions to the user. | 31 (over-judgment) |
| R3 | Ask once per open material decision. Group independent choices, put the recommended option first and explain each outcome. Do not reopen settled choices unless new evidence or the request changes them. | 31 ("recommended first with each outcome; reopen settled only on new evidence or request") |
| R4 | Check changed behavior and credible failure modes. Reuse matching evidence instead of collecting the same proof twice. Recheck after changes and when required. Keep all gates, approvals and required checks. | 32 (over-verification) |
| over-implementation | covered by L4 and L8, no separate source text | 27 and 33 |
| C4 | lean default, direct switches, missing-delivery fallback (common.md) | deleted: switch retired; explicit invocation of the entry is the fallback |

Four restraint lines, one per over-pattern: over-design line 24, over-judgment line 31, over-verification line 32, over-implementation line 33.

Wording risks for the reviewer: R3 "or request" (source: "unless new evidence or the request changes them"); L8 "instead of making them" left implicit; R4 "reuse matching evidence instead of collecting the same proof twice" shortened to "reuse matching evidence".
