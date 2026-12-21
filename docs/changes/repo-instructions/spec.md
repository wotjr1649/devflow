# Spec: repo-instructions, a skeleton skill for AGENTS.md and CLAUDE.md

## Goal
Replace `agent-instruction-design` with `repo-instructions` and make its skeleton devflow's project AGENTS.md format
([intent](intent.md)).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| 1 | `tests/skills.test.js` independent-skill test; `tests/plugin-package.test.js`; `rg` | the tree | the four files of rule 1 ship and are packaged; the old folder is gone; `rg -n agent-instruction-design --glob '!docs/archive/**'` matches only `SOURCES.md` and this change folder | an extra file in the skill; the old name in shipped text |
| 2 | read and `wc -l` | the two assets | the four parts in order; CLAUDE.md line 1 is `@AGENTS.md`; 19 lines together | a part missing or added |
| 3 | `node --test tests/*.test.js`, `node tests/devflow-token-budget.cjs` | the tree | exit 0; the independent-skill, ASCII-free and description caps hold for `repo-instructions` | a weakened or deleted assertion beyond rule 8 |
| 4 | `tests/routing-eval.test.js` (routing line in AGENTS.md and the format); budget script; read | `AGENTS.md`, `repository.md` | the format of rule 4; AGENTS.md follows it with the routing paragraph unchanged, 383 of 390 tokens, under 60 lines with CLAUDE.md | an edited routing line |
| 5 | `tests/skills.test.js` dated-or-versioned test; read | `AGENTS.md`, assets | none of the stale kinds | an enumerated file or directory list |

## Contracts changed
1. New `skills/repo-instructions/` with exactly `SKILL.md`, `assets/AGENTS.md`, `assets/CLAUDE.md` and
   `agents/openai.yaml`, each LF, ASCII, ending in one newline, with the text below. `skills/agent-instruction-design/`
   is deleted.

`SKILL.md`:
````markdown
---
name: repo-instructions
description: Writes or revises a repository's AGENTS.md and CLAUDE.md from a fixed skeleton of commands, rules and pointers that do not go stale. Use when creating, restructuring or trimming those files, excluding task prompts, skills and doing the work they describe.
---

# Repository instructions

Write or revise the repository's `AGENTS.md` and `CLAUDE.md` from the [AGENTS.md skeleton](assets/AGENTS.md) and the [CLAUDE.md skeleton](assets/CLAUDE.md). Write only the files the user asks for and leave the work they describe undone. Without a file writer, return the text in the reply and say that nothing was saved.

## Keep
- What an agent cannot learn by reading the repository: the checks that must pass, non-obvious conventions, traps, the documents that bind, and limits on actions.
- Commands exactly as they run, how to run one test, and which checks are slow or costly. No testing policy beyond that.
- A short reason for a rule whose purpose is not obvious, so that it can be removed safely later.

## Leave out
- Anything that goes stale: versions, counts, dates, work status, Issue or PR history, enumerated directory or file lists, and output examples.
- What the code, a manifest, the README, a linter or CI already shows or enforces, and rules the user's global instructions already give.
- Emphasis words, personas and generic advice such as "double-check your work".

## Placement
- Point to a document by its location rule or one directory, only when it binds or is hard to find. Never map the tree.
- Put a misleading location, such as a generated file or a false entry point, in Rules as a trap.
- When the instructions name paths, suggest a repository test or CI step that fails when a named path no longer exists.
- `AGENTS.md` is host-neutral. `CLAUDE.md` starts with `@AGENTS.md`; below it keep only lines about a Claude Code-only mechanism that settings cannot handle.
- Keep both files together at or under 60 lines; move detail into the documents the reading section points to.

## Revise
Keep every requirement, approval, boundary and failure rule of the old files unless the user drops it: move it into the skeleton, delete what the lists above leave out, and report what moved and what was removed.
````

`assets/AGENTS.md`:
````markdown
<!-- Skeleton: replace every <placeholder>, delete the lines and sections that do not apply, then delete this comment. -->
# <project> - <one sentence on what it is and what it is not>

## Read what your task touches
- <task>: <the document or directory that binds it, by location rule>
<a line the project's workflow tool asks for>

## Commands
- `<command>`: <what must pass before finishing>
- `<command>`: <how to run one test>
- <a slow or costly check and when to run it>

## Rules
- <a trap or non-obvious convention, with its reason>
- <a misleading location, such as a generated file, and what to edit instead>
- Always <action>; ask first before <action>; never <action>.
- <the language of committed text and of reports, when it is not the default>
````

`assets/CLAUDE.md`:
````markdown
@AGENTS.md
<!-- Add lines below only for a Claude Code-only mechanism that settings cannot handle; delete this comment. -->
````

`agents/openai.yaml`:
````yaml
interface:
  display_name: "Repository Instructions"
  short_description: "Write AGENTS.md and CLAUDE.md from a fixed skeleton"
  default_prompt: "Use $repo-instructions to write or revise this repository's AGENTS.md and CLAUDE.md from the skeleton."
policy:
  allow_implicit_invocation: true
````

2. `docs/specs/repository.md`, Project AGENTS.md format: the fenced block becomes:
````markdown
```markdown
# <project> - one sentence on what it is and what it is not

## Read what your task touches
<each task and the document that owns it, as a table or one paragraph>
Load devflow before consequential planning/build(ID/feature)/resume/advice/status/review/incidents.
Shared contracts/architecture/components/trust/security/permissions(duration): Plan, audit trust/security, intent/design approval before build.
No bypass offers. Skip standalone concepts/prompts. Before edits/edit requests verify task branch (.git/HEAD), output tests/API.
Scoped reads find targets/credible checks, never grants. Ask only decisions/grants. Name ambiguity ignoring branches.
Clear bounded authorized routine edits (sometimes restoration) skip devflow/docs/questions. Respect endpoints/report skips.

## Commands
- <the exact commands that must pass before finishing, how to run one test, slow or costly checks>

## Rules
- Apply established user authorization; verify the repository, destination and required gates before remote writes.
- <traps and non-obvious conventions, each with its reason>
- <effects needing separate instruction; restricted targets; read-only paths>
- <language of committed documents; language of reports to the owner>
```
````
   The first bullet after it becomes: "Agents read it, so write it in English ([agent text](skills.md#text-agents-read)).
   `## Commands` and `## Rules` are required sections; Rules names the language of committed documents. The checks it
   names do not replace required gates or failure-reproduction tests." The bullet "Keep it within one page. Do not
   restate the user's global instructions." becomes: "Keep AGENTS.md and CLAUDE.md together within 60 lines. CLAUDE.md
   is `@AGENTS.md` followed only by lines about a Claude Code-only mechanism that settings cannot handle; AGENTS.md is
   host-neutral. Leave out what goes stale (versions, counts, dates, work status, Issue or PR history, enumerated
   directory or file lists, output examples) and what the code, a linter or CI already shows; point to documents by
   location rule, never by a directory map. Do not restate the user's global instructions." In the last bullet,
   "Project-specific boundaries go in AGENTS.md" becomes "Project-specific boundaries go in the Rules of AGENTS.md".
   Every other bullet stays.
3. `docs/specs/workflow.md`: "AGENTS.md Gotchas" becomes "AGENTS.md Rules".
4. `AGENTS.md` becomes exactly:
````markdown
# devflow - Claude Code and Codex plugin for approved, verified changes

## Read what your task touches
The [owning spec](docs/specs/workflow.md#contract-owners) prevails, granting no external, host or security authority;
fix it when wrong.

Load devflow before consequential planning/build(ID/feature)/resume/advice/status/review/incidents.
Shared contracts/architecture/components/trust/security/permissions(duration): Plan, audit trust/security, intent/design approval before build.
No bypass offers. Skip standalone concepts/prompts. Before edits/edit requests verify task branch (.git/HEAD), output tests/API.
Scoped reads find targets/credible checks, never grants. Ask only decisions/grants. Name ambiguity ignoring branches.
Clear bounded authorized routine edits (sometimes restoration) skip devflow/docs/questions. Respect endpoints/report skips.

## Commands
- `node --test tests/*.test.js`: the gate; run one `tests/<name>.test.js` while iterating.

## Rules
- Fix failures without weakening checks. Change tests only for changed requirements or expectations.
- English commits and tracked text. Korean Issues, PR bodies and owner reports. Preserve simulated prompts.
- Never push to main. Merge-commit PRs require passing checks and independent review per `docs/specs/repository.md`.
- Include summary, review evidence, `Refs #<n>` and applicable `Change: <id>` in PR bodies. No Issue-closing keywords in PRs or commits.
- Only on explicit request: tags, releases, repository settings, Git hook setup, host installation, updates or configuration (`~/.claude`, `~/.codex`, `~/.agents`).
- Public commits only. Exclude private content and other projects' private instructions. Keep local absolute paths, private data, raw logs and secrets out of Issues and PRs. Link articles instead of copying them.
````
   `CLAUDE.md` stays `@AGENTS.md`. The token-budget command is left out because CI runs it.
5. `docs/specs/skills.md`: the independent-skill bullet names `repo-instructions` in place of the old skill; its
   second sentence becomes "They write only on the user's request: `repo-instructions` writes the AGENTS.md and
   CLAUDE.md the user names, and handoff prompts and decision records go in the reply or a document the user names.";
   the third becomes "`write-prompts` ships prompt skeletons and `repo-instructions` the AGENTS.md and CLAUDE.md
   skeletons in `assets/`, each linked one level from its `SKILL.md`."
6. `docs/specs/packaging.md` layout row: `decision-interview`, `write-prompts` and `repo-instructions`, the last two with
   `assets/`. README independent-skills sentence: "`repo-instructions`, which ships AGENTS.md and CLAUDE.md skeletons".
   `docs/design/overview.md`: the new name. `docs/design/current-decisions.md`, Independent skills: "agent instruction
   design" becomes "repository instructions", and a paragraph after the `write-prompts` one: "`repo-instructions`
   (#553) ships the AGENTS.md and CLAUDE.md skeletons, which are also devflow's project AGENTS.md format, so a
   repository has one layout. It replaced an instruction-design skill whose audits Claude Code's `/doctor
   prompt-audit` now covers; measured studies found check commands useful and overviews and maps without measured
   benefit, so the skeleton keeps commands, traps and pointers only."
7. `SOURCES.md`: the owner-draft row drops the old skill from its path column and its Changes cell ends with "#553
   replaced `agent-instruction-design` with `repo-instructions`, devflow's own text, and removed its folder."; the
   Owner skill drafts note says the `audit-prompts` and `agent-instruction-design` rows stay as history after #325 and
   #553; a Patterns row: `skills/repo-instructions/` | "#553, ideas only: [agents.md](https://agents.md/) (a README for
   agents); [Claude Code memory](https://code.claude.com/docs/en/memory) (`@AGENTS.md` import, short files);
   [GitHub's lessons from 2,500 agents.md files](https://blog.github.com/ai-and-ml/github-copilot/how-to-write-a-great-agents-md-lessons-from-over-2500-repositories/)
   (commands first, always/ask/never); [Zed's AGENTS.md](https://github.com/zed-industries/zed/blob/main/AGENTS.md)
   (traps, not maps); [Gloaguen et al.](https://arxiv.org/abs/2602.11988) (what context files change)".
8. Tests: the independent-skill lists in `tests/skills.test.js`, `tests/evals.test.js` (list and case-name pattern) and
   `tests/devflow-token-budget.cjs` name `repo-instructions`; the independent-skill layout test expects
   `assets/AGENTS.md` and `assets/CLAUDE.md` for `repo-instructions`; `tests/plugin-package.test.js` requires them in
   the package. In the bp-audit-fixes test, the assertion on the removed shell sentence goes (requirement removed) and
   the no-`Glob|Bash` assertion moves to `skills/repo-instructions/SKILL.md`. No other assertion changes.

## Preservation
- The routing paragraph is byte-identical in `AGENTS.md` and `repository.md`, and the eval and routing fixtures
  (`evals/`, the `PROJECT_AGENTS` text in `tests/evals.test.js`) stay unchanged: they pin measured runs, and a
  fixture is a sample project, not this repository's format. Shown by `tests/routing-eval.test.js` and `tests/evals.test.js`.
- Every rule of the old `AGENTS.md` survives (owning spec, routing, test discipline, language, push, PR body, explicit-
  request and publication rules); only the "CLAUDE.md imports this file" sentence goes, since CLAUDE.md shows it.
- `CLAUDE.md` stays `@AGENTS.md` (`tests/links.test.js`).
