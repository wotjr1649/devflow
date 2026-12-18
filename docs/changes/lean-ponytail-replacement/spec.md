# Spec: devflow-lean skill and lean delivery

## Goal
Move lean to the explicit-only skill `devflow-lean` and deliver its text, with a visible hash, at startup, clear and compact, as the [intent](intent.md) sets out. Once approved, the startup bytes are frozen.

## Rules
1. **Body.** The lean body is exactly these eight LF-separated lines (174 tokens), with no trailing newline when hashed:
```text
Explicit user requirements win; challenge only genuine conflicts.
- Skip speculative features, options, wrappers, abstractions and dependencies.
- Take the first that fully works: project code, standard library or platform, installed dependencies, one clear line, minimal readable code. Fewest lines when equally clear.
- Prefer deletion; merge only equivalent paths.
- Update every affected caller, test, fixture, config and export. Fix root causes once in shared code.
- New nontrivial logic (branch, loop, parser, money, security) leaves one small test or assert self-check; trivial changes need none.
- Comment only the why.
- Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility and data.
- When the request is done and checked, stop; mention other improvements instead of making them, and name unrun checks.
```
2. **Skill file.** `skills/devflow-lean/SKILL.md` is the frontmatter lines `name: devflow-lean`, `description: Guides lean coding. Use when explicitly invoked.` and `disable-model-invocation: true` between two `---` lines, one blank line, the body and one LF (202 tokens). It has no other frontmatter key and no link. The folder holds only `SKILL.md` and `agents/openai.yaml`:
```yaml
interface:
  display_name: "Devflow Lean"
  short_description: "Apply devflow lean coding advice"
policy:
  allow_implicit_invocation: false
```
3. **Reading the body.** The hook reads the skill file through its existing asset check (the real path equals the expected path and the file is regular). The first line must be `---`; the next line equal to `---` closes the frontmatter; the body is the text after it, trimmed. A missing delimiter, an empty body or any CR gives no output. Reason: a half-written or CRLF file must not deliver text whose hash nobody measured.
4. **Hash.** hash8 is the first 8 lowercase hex characters of SHA-256 over the UTF-8 body, computed by the hook at run time with `node:crypto`. Recommended over a stored value: the number shown is always that of the bytes the host receives, and no second value can drift from the file. The freeze test (rule 8) pins the result.
5. **Injection.** Startup and clear output `devflow-lean on (<hash8>).`, the body and ``Off: the user says `devflow lean off`.`` (last line), joined by LF with no trailing newline (197 tokens with `aa5f400f`; at most 200 for any hash8). Compact outputs `devflow-lean on (<hash8>) unless the user turned it off before compaction.`, LF and the body, with no Off line (196 tokens; at most 198 for any hash8). Compact replaces the 29-token recovery reminder and carries Proposed (a) of the intent. The output keeps its shape `{hookSpecificOutput:{hookEventName:'SessionStart',additionalContext}}`. `hooks/lean.json` keeps the wrapper strings as the keys `startup`, `end` and `compact` with `{hash}` for hash8; a missing or non-string key gives no output.
6. **Unchanged protections.** Event name `SessionStart`; a non-empty string `session_id`; no agent, subagent or parent marker; source `startup`, `clear` or `compact` only (resume, fork and unknown give nothing); an absolute host root equal to the plugin root; no `NODE_OPTIONS`; input at most 64 KiB; every failure silent; no write, no state. `hooks/hooks.json` is untouched. The file exports `context(event)` and runs `main` only as the process entry, so evals and the budget script build the injection with this code instead of a copy.
7. **Hosts.** Both hosts send `SessionStart` with source `compact`: Claude Code in its hooks reference (source values) and Codex in its hooks reference and in the `rust-v0.179.0` source (`SessionStartSource::Compact`, queued by the session after compaction). AC3 is tested with synthetic input. (C) also observes compact in a fresh session on each host when a compaction can be triggered; otherwise it records "compact not observed" and the synthetic test stands.
8. **Freeze.** `tests/lean-session.test.js` runs the hook for startup, clear and compact and compares the SHA-256 of each output text with constants held in that file. Clear must equal startup. A comment says a constant changes only with a new (A) measurement of the new bytes.
9. **Caps.** o200k_base, whole text, LF, inclusive: startup injection 200 and compact injection 200, each checked with the hash removed plus 8 tokens, so every hash8 passes (192 + 8, 190 + 8); `devflow-lean/SKILL.md` 205; `references/lean.md` gone. Entry plus any one stage plus the startup injection stays at most 1,300 (largest: entry 500 + Build 500 + 197 = 1,197), and entry plus a stage plus `devflow-lean/SKILL.md` too (1,202). All descriptions together: 251 + 10 = 261 of 499; the implicit cap stays 250 because the skill is explicit-only.
10. **Entry.** The fallback link becomes `[read](../devflow-lean/SKILL.md)`, 5 tokens more, which puts the entry at 505 of 500. *Proposed:* trim only the lean lines: `Reuse trusted SessionStart/read matching revision/source. If on and missing [read](../devflow-lean/SKILL.md).` (drops "devflow" and "Same boundaries."; 500 of 500). Missing guidance keeping baseline stays in the conversation mode contract. The owner may pick another 5-token saving in those two lines.
11. **Delegation.** Implementers alone, while lean is on, get the current lean body verbatim once, replacements included: the text below the frontmatter of `devflow-lean/SKILL.md`, with no header, Off line, mode switch or authority. Reviewers, off and unknown get none. Build picks the wording; `references/delegation.md` stays at most 400 tokens (392 now) and keeps the pinned phrase "current lean body verbatim once".
12. **Retirement.** `skills/devflow/references/lean.md` is deleted; `references/` holds `delegation.md`, `diagnosis.md` and `recovery.md`. The wrapper words "Devflow lean.md loaded" disappear. Package build and its test require `skills/devflow-lean/SKILL.md` and `skills/devflow-lean/agents/openai.yaml` in place of the old path.
13. **No claim.** Tracked text states no cost, superiority or replacement claim about Ponytail; `workflow.md`'s "cannot ... change external Ponytail" stays.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | `tests/skills.test.js` "devflow-lean is an explicit-only skill" | the skill file and `agents/openai.yaml` | frontmatter keys exactly name, description, `disable-model-invocation: true`; yaml `allow_implicit_invocation: false` and the stage yaml shape; skill set holds `devflow-lean`; folder is `SKILL.md` plus `agents`; description is two sentences, what then "Use when explicitly invoked." | another key, model invocation, extra file |
| AC2 | `tests/skills.test.js` "no reference to the retired lean reference" | tracked files outside `docs/archive` and `docs/changes` | none holds `references/lean.md` or "lean.md loaded"; the file is absent; `references/` lists three files; package tests refuse a source without the new files | a leftover link, required-file entry or spec line |
| AC3 | `tests/lean-session.test.js` shape tests | synthetic startup, clear, compact, resume, fork, other and child inputs | startup and clear equal header, body, Off line built from the skill file; compact equals conditional header and body; others, child markers and 64 KiB input give empty output | a second body, an Off line on compact, output for resume or fork, any write |
| AC4 | `tests/lean-session.test.js` freeze | hook output for startup, clear, compact | SHA-256 equals the pinned constants; hash8 equals the first 8 hex of SHA-256 of the file's body | any one-byte change passing |
| AC5 | `tests/skills.test.js` lean pins | body with one duty replaced at a time | each pin fails: explicit requirements win, no speculative extras, first working option, deletion and equivalent merge, caller-test-fixture-config-export completeness, root cause once in shared code, nontrivial-logic test rule with "trivial changes need none", comment only the why, preserve list, stop when done and checked, mention improvements, name unrun checks | a removed or weakened duty passing |
| AC6 | `tests/skills.test.js` policy exclusion | body, with the rule's example list removed | no Git branch, approval, authority, review or skipped-check wording; no link; no frontmatter in the body | policy text in lean |
| AC7 | `tests/skills.test.js` delegation pins and `tests/lean-session.test.js` | brief text and hook | implementers only, while on, body only; the hook gives no child output | reviewer or off delivery, a header or Off line in a brief |
| AC8 | `tests/devflow-token-budget.cjs` | built injections and files | caps of rule 9 hold, self-checked at their boundary; entry 500 | a cap raised silently, a lean file left uncapped |
| AC9 | (A) rerun, private; no repository test | exact startup bytes in the lean arm | pooled non-inferiority in five areas, cited in the PR body by record hash; the startup SHA-256 of the record equals the frozen constant | a changed byte after the rerun |
| AC10 | (C) per [lean delivery](../../development.md#lean-delivery) | fresh startup and clear on both hosts | the hash8 shown equals the file's; exactly one body | a duplicate delivery or an unobserved host called verified |
| AC11 | `node --test tests/*.test.js` and `scripts/verify.sh` | the branch | all pass | a weakened check |

## Contracts changed
- [workflow](../../specs/workflow.md#conversation-mode): compact delivers the body under the conditional header instead of a recovery reminder; the guidance link names `devflow-lean/SKILL.md`; implementers still get the body once; switching, authority and "persist nothing" stay.
- [skills](../../specs/skills.md): layout bullet for `devflow-lean` replaces the lean reference bullet; link rule names the lean skill as the entry's optional link; budget rows of rule 9.
- [packaging](../../specs/packaging.md): layout rows, the startup-assets sentence and the 0.21.0 closure wording that names `references/lean.md`.
- [development](../../development.md#lean-delivery): compact adds the body, not a reminder; observation also checks hash8; the lean guidance name.
- `README.md` and `distribution/README.md`: the compaction sentence.
- Code and tests: `hooks/lean.cjs`, `hooks/lean.json`, `skills/devflow/SKILL.md`, `skills/devflow/references/delegation.md`, `scripts/build-plugin-package.cjs`, `evals/serial-trigger.cjs` (builds its expected context with `context()`; any throw counts as unverified), `tests/skills.test.js`, `tests/lean-session.test.js`, `tests/plugin-package.test.js`, `tests/serial-trigger.test.js`, `tests/devflow-token-budget.cjs`.

## Preservation
- Fresh-root startup and clear delivery, one body, the launcher in `hooks/hooks.json` and every guard of rule 6: the existing silence tests stay and gain compact cases.
- Lean stays advice the user can switch off; stage skills and the other entry text do not change: the budget and skills tests show it.
- The compact text never resets an off choice: the conditional header is pinned and the entry's choice rules keep their pins.
