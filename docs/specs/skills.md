# Skills contract

This spec owns how text agents read is written, the skill layout and the token budgets. The rules themselves are in
[workflow](workflow.md), the working rules in the [core](../../skills/devflow/core.md).

Contents: [Text agents read](#text-agents-read) · [Skill layout](#skill-layout) · [Skill descriptions](#skill-descriptions) ·
[Budgets](#budgets)

## Text agents read

Applies to AGENTS.md, SKILL.md, references and briefs. It follows
[Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices).

1. Add only what the model lacks. Leave out what it does by default, what the host shows, and what a script, a test or CI
   enforces, except a safety rule.
2. Write short full sentences, not keywords, and give the reason when it is not obvious.
3. Use no emphasis such as MUST or CRITICAL; it causes overtriggering and early stops.
4. Give one default with an escape, not a menu.
5. Point to a document with the situation that calls for it, never with an always-read list.
6. Mark what holds for one host only.
7. State rules in effect now. Measurements and history go to Git and the pull request.
8. Committed text is English. Issues, pull request bodies and reports follow the project's language rule.

## Skill layout

- `skills/devflow/core.md` is the always-on core and the single source of the session-start text
  ([delivery](workflow.md#session-start)). It has no frontmatter, link, backtick or command, and three headings:
  `## When to use devflow`, `## Safety` and `## Working rules`.
- `skills/devflow/SKILL.md` is the entry. It finds the change, routes to a reference, and keeps the approval gate, the branch
  check and the rules for shared work. It links the core for a host that delivered none.
- `references/contract.md` covers sizing, the contract and its approval; `references/review.md` the one review, its fixes and
  briefs; `references/deploy.md` merge, rollout, rollback and incidents. A reference links only its template.
- `assets/contract.md` and `assets/REVIEW.md` are templates. Each opens with one header comment, and every placeholder is one
  `<...>` phrase. `scripts/` holds the [helper and the gate](checks.md).
- `decision-interview`, `write-prompts`, `repo-instructions` and `write-docs` work without devflow and write only on the user's request.
  Their skeletons are in `assets/`. `write-docs` holds the documents that stay in a repository and describe it: README, overview,
  decisions and specs. A document that belongs to a procedure, such as a contract, REVIEW.md or a brief, stays with the skill of
  that procedure.
- `repo-setup` is the entry for setting up a repository: it adds the missing [project files](repository.md#project-files) and root
  files after one approval, of the plan or of a contract where the change needs one. Only the user invokes it, because it
  writes project files. It hands AGENTS.md and CLAUDE.md to `repo-instructions`, with the two
  [AGENTS.md sentences](repository.md#project-agentsmd-format) word for word, and README.md, the overview, the decisions and
  new specs to `write-docs`. Its reference
  `rules-and-hooks.md` is read only when the repository shows a need for a path rule or a hook.
- Skill files are ASCII with LF endings and cite no plugin spec, so a session needs nothing outside the skills.

## Skill descriptions

- Third person: what the skill does, then when to use it, in at most two sentences with concrete triggers. It names no other
  skill.
- Claude Code picks a skill by its description. Codex lists names only by default, so there the core, the
  [AGENTS.md sentences](repository.md#project-agentsmd-format) or the user select devflow.
- After a description change, the [trigger eval](eval.md) can measure routing.

## Budgets

`tests/devflow-token-budget.cjs` counts whole files with LF endings using `o200k_base`, limits inclusive.

| Unit | Limit |
|---|---|
| core `skills/devflow/core.md` | 700 |
| `hooks/core.json` `additionalContext` | 700 |
| entry `skills/devflow/SKILL.md` | 500 |
| `references/contract.md` | 450 |
| each of `references/review.md`, `references/deploy.md` | 550 |
| core, entry and the three references together | 2,600 |
| descriptions of the skills a model can pick, together | 250 |
| project AGENTS.md | 390, no dated or versioned text |
| independent `skills/write-docs/SKILL.md` | 500 |
| `skills/write-docs/references/readme.md` | 400 |
| `skills/repo-setup/SKILL.md` | 2,000 |
| `skills/repo-setup/references/rules-and-hooks.md` | 900 |
| a spec, change document or independent `SKILL.md` | under 5,000 |

Over a limit: remove duplication or a rule a script already covers. The core keeps its first-edit step, Safety
lines and Working rules.
