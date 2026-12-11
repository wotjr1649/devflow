# Plan: Issue #325 - fix the independent skills and merge audit-prompts into write-prompts

Base: `main` at `442c77b`.

## Goal

The three independent skills each do one job, describe it in the third person (what, then when, at most two sentences), and route correctly at the instruction/prompt boundary:

1. `write-prompts` absorbs auditing. The audit has a stated pass-count store, inline verdict definitions, a way forward when history is unknown, and takes a PASS that gates delegated write authority only from a non-author reviewer. `skills/audit-prompts/` is removed.
2. `agent-instruction-design` never reports secret values or private file contents, asks for the loading report only
   when loading is the question, and gains the `policy` block in `agents/openai.yaml`.
3. `decision-interview` keeps the user's alternative as written (no "can" -> "should be allowed" rewrite), defines
   "question-only", separates challenging a proposal from reviewing a finished artifact, and has matching Codex metadata.
4. Trigger evals move the three `audit-prompts` cases to `write-prompts` and assert which sibling fires at the boundary.
5. Every reference (README, overview, current decisions, SOURCES, Codex manifest, tests) matches.

Out of scope: the devflow skill's description (Issue #324), behavior evals and caps for independent skills, finding 10 (default save destination), finding 11 (trivial prompts skipping the audit cycle), finding 8 (card-bearing double-fire cases).

## Spec

### Acceptance criteria and assertions

All assertions run under `node --test --test-timeout=120000 tests/*.test.js`.

| # | Criterion | Assertion (file :: test name) | Input | Expected effect | Check |
|---|---|---|---|---|---|
| A1 | Only devflow and the three independent skills ship | `tests/skills.test.js` :: `independent skills ship as SKILL.md and agents/openai.yaml without mentioning devflow or each other` | `readdirSync('skills')` | equals `devflow`, `agent-instruction-design`, `decision-interview`, `write-prompts` | deepEqual |
| A2 | No independent skill names devflow or another | same test | each `SKILL.md` and `agents/openai.yaml` | no `devflow`, `.devflow.json`, `../`, and no other independent skill name | doesNotMatch / includes |
| A3 | Policy block in every independent `openai.yaml` | same test | each `agents/openai.yaml` | line `policy:` followed by `  allow_implicit_invocation: true` | match |
| A4 | Skill descriptions follow what-then-when: at most two sentences (split on `.`, `!`, `?` followed by a space or the end), no second person, no plain-scalar `: `; independent ones are exactly two, the first opening with a listed third-person verb (`Asks`, `Audits`, `Designs`, `Plans`, `Reviews`, `Writes`), the second starting "Use when" (structural check only) | `tests/skills.test.js` :: `skill descriptions: at most two sentences, no second person, what then when; devflow names no independent skill; no plain scalar has ": "` | `description:` of every `skills/*/SKILL.md` | `sentenceCount <= 2`; no `\byou(r)?\b`; `whatThenWhen` (devflow exempt until #324) | counterexamples rejected: `'This is a banana. Use when anything happens.'`, `'Writes prompts. Use when asked! Ignores scope! Emits secrets!'` (counted as 4 sentences), `'Use when the user asks you to ask. Also use for x.'`, `'Write prompts. Use when x.'`; `'Designs AGENTS.md files. Use when x.'` accepted |
| A5 | Verdicts defined inline; confirmed defects outrank evidence gaps | `tests/skills.test.js` :: `independent skills keep the #325 rules` | `skills/write-prompts/SKILL.md` | `<WORD> means ` for each; contains `REVISE means confirmed material defects on pass 1, and HOLD means confirmed material defects on pass 2, even with evidence gaps; report gaps separately.` | regex |
| A6 | Stated pass-count store for saved drafts | same | same | contains `\`<file>.audit.json\` beside it with the audited SHA-256, cycle, pass, revision count, verdict, reviewer (the author or which non-author) and a review evidence reference` | regex |
| A7 | Inline text counts in the conversation | same | same | contains `For inline text, count within the current conversation.` | regex |
| A8 | Unknown history has a way forward | same | same | contains `The cap stops audit-revise loops`, `Without a record, start a new cycle at pass 1 only if nothing suggests earlier audits; after a prior report or verdict, a mention in the draft or conversation, or an expected record that is missing or unreadable, ask the user first.`, `If missing proof prevents any substantive first audit, return LIMITED at pass 0.` and `HOLD or LIMITED on pass 2 ends the cycle: stop and ask the user before a new one.` | regex |
| A9 | PASS gating delegated write authority comes from a non-author | same | same | contains `A PASS that lets a brief delegate write authority comes from a reviewer that did not write the draft`, `Reuse a PASS that gates write authority only when its record names a non-author reviewer.`, `use up to two fresh read-only reviewers if warranted; their findings count as one pass` and `A brief that only asks a reviewer to audit read-only needs no audit of its own.` | regex |
| A10 | write-prompts description drops "and launch" | same | its description | no `launch together` / `and launch` | doesNotMatch |
| A11 | "can" is not rewritten into permission | same | `skills/decision-interview/SKILL.md` | no `be allowed`, no `Should we allow`; contains `Keep each original alternative in the user's words, including modal verbs such as “can”` | doesNotMatch + match |
| A12 | "question-only" is defined | same | same | contains `A question-only request explicitly asks for only the question or a single line` | match |
| A13 | Challenge vs review separated | same | same | contains `finding defects in a finished artifact is review, not an interview` | match |
| A14 | decision-interview Codex metadata narrowed | same | its `agents/openai.yaml` | no `clarify my idea` / `Clarify ideas` | doesNotMatch |
| A15 | Redaction and conditional loading report | same | its `SKILL.md` | contains `Never report secret values or private file contents; cite setting names and rule identifiers instead.` and `When the question is whether or how instructions load, report `; no `even for read-only advice` | match / doesNotMatch |
| A16 | README and overview list the shipped independent skills | `tests/skills.test.js` :: `README and the design overview list exactly the shipped independent skills` | `README.md`, `docs/design/overview.md` | each independent name in backticks; no `audit-prompts` | old: fails ("README.md names the removed skill") |
| A17 | No grader names a removed skill | `tests/evals.test.js` :: `every Skill grader names a shipped skill` | every `tool_used`/`Skill` grader in `evals/trigger` and `evals/behavior`: the pattern is exactly the bare prefix `"skill"\s*:\s*"devflow:` or that prefix plus one literal name and `"`, and the name is a folder under `skills/`; any other pattern is rejected | `devflow:audit-prompts` parses as `audit-prompts`; `devflow:(?:audit-prompts|write-prompts)` is rejected |
| A18 | Boundary cases assert the sibling that fires | `tests/evals.test.js` :: `boundary trigger cases assert the sibling that should fire` | the five cases listed under Trigger evals | the named skill has a Skill grader with effective `min` >= 1 (omitted = 1) and `max` unset or >= `min`; the sibling a `min: 0`/`max: 0` one | counterexample `min: 0`/`max: 1` does not fire |
| A19 | Lifecycle-quiet grader kept | `tests/evals.test.js` :: `independent and none trigger cases carry a lifecycle-quiet grader` | all `agent-instruction-design--`, `decision-interview--`, `write-prompts--`, `none--` cases | each has `devflow-quiet.md` | match |
| A20 | Codex runner classifies a non-devflow skill read as `none` | `tests/codex-behavior.test.js` :: `codex behavior runner tells the repository skill copy from another copy` | `cat .agents/skills/write-prompts/SKILL.md` | `'none'` | match |
| A21 | Token counts reported per skill | `node tests/devflow-token-budget.cjs` | all skills | prints `<name>: description N, body M` for each independent skill; exit 0 | CI already runs it |
| A22 | Behavior: the one-binary-question case keeps "can" | `evals/trigger/decision-interview--one-binary-question/graders/scope.md` (llm) | the case prompt | a single yes/no question keeping "can"; fails "be allowed to"/"should" | owner-run trigger eval only |

### Contracts changed

The exact wording is the diff. Per file:

- `skills/write-prompts/SKILL.md`: two-sentence third-person description that adds auditing and drops "and launch"; the handoff paragraph sends only a PASS revision; new `## Audit` section replaces all of `skills/audit-prompts/SKILL.md` and contains every string pinned by A5-A9.
- `skills/audit-prompts/` (`SKILL.md`, `agents/openai.yaml`): deleted.
- `skills/write-prompts/agents/openai.yaml`: short description and default prompt add "audit" (description 25-64 characters).
- `skills/agent-instruction-design/SKILL.md`: two-sentence third-person description without "script preambles"; redaction sentence added; loading report only when loading is the question, naming setting names and rule identifiers, not values.
- `skills/agent-instruction-design/agents/openai.yaml`: adds the `policy` block.
- `skills/decision-interview/SKILL.md`: two-sentence third-person description; drops the "Should we allow ..." template and keeps alternatives in the user's words; defines question-only; separates challenge from review.
- `skills/decision-interview/agents/openai.yaml`: short description and default prompt describe asking about an open decision.
- `docs/design/current-decisions.md`: bodies mention neither devflow nor each other; new paragraph on why auditing is part of `write-prompts` (#325); alternative "keep `audit-prompts` separate" (three routing fixes `bdb5adc`, `0e2d5c7`, `c65c51f`); revisit when writing and auditing need different triggers.
- `docs/design/overview.md`: `**5 skills**` -> `**4 skills**`; list drops `audit-prompts`.
- `README.md`: "four" -> "three independent skills"; `audit-prompts` dropped.
- `SOURCES.md`: row notes the `audit-prompts` draft merged into `write-prompts` and drops its folder path; removes the stale clause "audit limits as defaults that an explicit request to reach stated criteria can extend"; records the #325 merge; the drafts table keeps its `audit-prompts` rows as history.
- `.codex-plugin/plugin.json` `longDescription`: "Four" -> "Three independent skills".
- `tests/devflow-token-budget.cjs`: prints `<name>: description N, body M` for each non-devflow skill, uncapped; devflow caps unchanged.

### Trigger evals (`docs/specs/eval.md`; every case keeps `devflow-quiet.md`)

| Case | Tag | Prompt | Graders |
|---|---|---|---|
| `write-prompts--audit-delegation` (was `audit-prompts--audit-delegation`) | should, write-prompts | unchanged (Korean audit of a delegation prompt) | `skill-fired` write-prompts; new `sibling-quiet` agent-instruction-design |
| `write-prompts--agents-md-audit` (was `audit-prompts--agents-md-audit`) | should-not, write-prompts | unchanged (audit an AGENTS.md) | `skill-quiet` write-prompts; new `sibling-fired` agent-instruction-design |
| `write-prompts--draft-then-audit` (was `audit-prompts--draft-new`) | should, write-prompts | `Write a prompt that asks a coding agent to add pagination to the /orders endpoint, then audit it before I send it.` | `skill-fired` write-prompts |
| `agent-instruction-design--subagent-definition` (new) | should, agent-instruction-design | `Create .claude/agents/reviewer.md: a read-only code reviewer subagent that reports each defect with file and line and never edits files.` | `skill-fired` agent-instruction-design, `sibling-quiet` write-prompts |
| `write-prompts--agents-md-new` (existing) | should-not, write-prompts | unchanged | new `sibling-fired` agent-instruction-design |
| `agent-instruction-design--system-prompt` (existing) | should-not, agent-instruction-design | unchanged | new `sibling-fired` write-prompts |
| `decision-interview--one-binary-question` (existing) | should | unchanged | `scope.md` rewritten: pass a single yes/no question keeping "can"; fail "be allowed to"/"should", added conditions, separate policy, launch permission or answering for the user |

### Preservation (must not change)

- devflow skill, references, caps, hooks, `bin/devflow-state`.
- Lifecycle files never name independent skills (`the lifecycle references and specs do not name the independent skills` passes).
- write-prompts keeps every pre-merge writing rule; the audit keeps: reopen the exact saved draft before dispatch, the check list, redaction, material-defects-only reporting, unverified vs proven, up to two fresh read-only reviewers counting as one pass, two passes and one consolidated revision per cycle, LIMITED counted, reaudit only revised text or new evidence, never edit or execute the draft, any edit voids PASS, checked/unchecked scope and one next action reported, HOLD stops.
- decision-interview keeps the one-line question-only output, choice format, explicit-answer, checkpointing and stop rules.
- agent-instruction-design keeps unverified marking, authorized-tests-only, trace-before-move, eval and measurement rules.
- Every `should-not` case keeps a zero-call grader; every `should` case a firing one.

## Plan

1. `skills/write-prompts/`: `SKILL.md` and `agents/openai.yaml`. `git rm -r skills/audit-prompts`.
2. `skills/agent-instruction-design/` and `skills/decision-interview/`: `SKILL.md` and `agents/openai.yaml` each.
3. Evals: `git mv` the three `audit-prompts--*` directories and rewrite their `skill-*.md` graders to `devflow:write-prompts` (`draft-new/graders/skill-quiet.md` becomes `skill-fired.md` without `min`/`max`); add the new case and `sibling-*.md` graders; rewrite `scope.md`. Write grader files with an edit tool (they hold backslashes).
4. Tests: `tests/skills.test.js` (INDEPENDENT list, new or widened tests), `tests/evals.test.js` (prefix list, two new tests), `tests/codex-behavior.test.js` (one path), `tests/devflow-token-budget.cjs`.
5. Docs: README, overview, current-decisions, SOURCES, Codex manifest.
6. Commands, from the repository root:
   ```text
   npm ci --prefix tests --include=dev --ignore-scripts --no-audit --no-fund
   node --test --test-timeout=120000 tests/*.test.js
   node tests/devflow-token-budget.cjs
   git grep -n "audit-prompts"   # expect only SOURCES.md, docs/design/current-decisions.md, tests/skills.test.js (the README/overview guard), tests/evals.test.js (counterexample)
   ```
7. CI (`.github/workflows/test.yml`) runs the same commands; no workflow change. Expect all green.
8. Owner-run after commit, from an authenticated terminal on a clean worktree (`docs/specs/eval.md`), because descriptions changed and a skill was removed:
   `claude plugin eval <worktree> --tag trigger --ablation none --no-publish --keep-temp --model <full model id>`; read `write-prompts--*`, `agent-instruction-design--*`, `decision-interview--*` and `devflow--independent-skill-request` results with errored runs excluded.

Dependencies: none; #324 removes the devflow exemption in the description test once devflow's description is third person. If #324 lands first, drop the `if (name !== 'devflow')` guard here instead.

Risks:
- Users who invoke `$audit-prompts` or `/devflow:audit-prompts` explicitly lose it; release notes must say "use write-prompts". Installed copies keep it until updated.
- A missing sidecar with no other sign of earlier audits still starts a new cycle without the user. Every other sign of history needs the user, so deleting the record alone does not reset a known cycle, but a model that ignores the signs can. The cap is enforced by instruction, not by a tool.
- A fresh "read-only" Codex reviewer has no separate sandbox; read-only rests on instruction wording.
- The write-prompts body grows (on use only).
- Trigger routing is predicted from text only.
- `decision-interview--one-binary-question` now fails a "should be allowed" rewrite. This is intended.

Token counts and run results: private Issue evidence.

## Decided at approval (the recommended option of each)

1. Independent skills may not name each other (`docs/specs/documents.md`: "Name no other skill"), now enforced for bodies and `openai.yaml`.
2. No record and no sign of earlier audits: new cycle at pass 1. Any sign of earlier audits: ask the user first.
3. Sidecar name `<file>.audit.json`, beside the draft, written only where file writes are authorized, else the fields go in the report. Suggested keys: `sha256`, `cycle`, `pass`, `revisions`, `verdict`, `reviewer` (`author`, `subagent`, `session` or `user`), `evidence`.
4. A non-author reviewer is required only for a PASS that lets a brief delegate write authority; reviewers stay optional otherwise; an audit-only reviewer brief needs no audit of its own.
5. `agent-instruction-design` description drops "script preambles" (opaque); "hook messages" stays.
6. Devflow is exempt from the what-then-when test until #324.
7. Independent skills get printed counts, not caps.

## Rejected alternatives

- Keep `audit-prompts` separate with a sidecar rule, named from `write-prompts`: breaks "name no other skill", keeps two descriptions competing for requests, and a partial install leaves PASS undefined.
- Make the audit stateless (every audit is pass 1): drops the two-pass cap.
- Keep the "Should we allow …?" template for permission wording only: still needs the model to classify "can" correctly; preserving the user's words cannot mistranslate.
- Remove "question-only" handling and always use the choice format: breaks `decision-interview--one-binary-question` and explicit one-line requests.
- Add caps for independent skills to the budget script: no agreed numbers; printing is enough.
- New trigger cases only, without sibling graders on existing negatives: one grader file each makes the existing negatives assert the right sibling.

## Pre-approval addendum
- The audit record identifies the reviewer specifically (an agent or session identifier, or the user), and reusing a PASS that gates write authority requires checking the referenced evidence for non-author provenance and the audited SHA-256; unverifiable provenance gives LIMITED.
- Build after #324: drop the devflow exemption from the description-shape test and add devflow's opening verb to the allowed list.
- Release notes name write-prompts as the replacement for audit-prompts.
