# Skills contract

This spec owns how text agents read is written, the skill layout and the token budgets. The rules themselves are in
[workflow](workflow.md), the working rules in the [core](../../skills/devflow/core.md).

Contents: [Text agents read](#text-agents-read) · [Skill layout](#skill-layout) · [Who does what](#who-does-what) ·
[Skill descriptions](#skill-descriptions) ·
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
8. Committed text is English, except a translated `README.<code>.md` and its images. Issues, pull request bodies and reports follow the project's language rule.

## Skill layout

- `skills/devflow/core.md` is the always-on core and the single source of the session-start text
  ([delivery](workflow.md#session-start)). It has no frontmatter, link, backtick or command, and three headings:
  `## When to use devflow`, `## Safety` and `## Working rules`.
- `skills/devflow/SKILL.md` is the entry. It routes to a reference, finds the change if needed, and keeps the approval gate, the branch
  check and the rules for shared work. The first instruction identifies the delivered core and its
  [fallback](workflow.md#session-start). The description names service symptoms so that requests to narrow
  a cause can select the entry even without an incident label. It names the exclusions of the core.
  Wait for each result, starting with the core if needed. Use the directory of the loaded entry file
  verbatim as the absolute prefix of one linked path per call. Select only the references needed at the
  [current stage](workflow.md#stage-boundaries).
  A transition can call for a different reference.
  Merge decisions use Deploy even if the evidence concerns review. Reviewing the change itself uses Review.
- `references/contract.md` covers contracts and approval. Read `references/adopt.md` only for explicit adoption.
  Read both when adoption needs a contract. Risk-list rules stay in the entry.
- `references/review.md` covers the one review, its fixes and briefs. `references/deploy.md` covers merge, rollout,
  observation, rollback, incidents and follow-up. A reference links only its own template, if any.
- `assets/contract.md` and `assets/REVIEW.md` are templates. Each opens with one header comment, and every placeholder is one
  `<...>` phrase. `scripts/` holds the [helper and the gate](checks.md).
- Each independent skill works from its own folder and names neither devflow nor its peers. The core names
  `decision-interview`, `write-prompts`, `repo-instructions` and `write-docs` with their [occasion](#who-does-what).
  Skeletons live in `assets/`.
- Only the user invokes `repo-setup`. It fills gaps, honors applicable writing rules and consults `rules-and-hooks.md`
  only on repository evidence. Setup and [devflow adoption](repository.md#project-files) preserve existing rules.
  For either or both, show all new files and diffs and obtain one approval for changes via plan or required contract.
- Skill files are ASCII with LF endings and cite no plugin spec, so a session needs nothing outside the skills.

## Who does what

Except for `repo-setup`, use the matching skill when the user requests its work or the task produces it.
Always honor explicit invocations. A mention or background fact alone is insufficient. Typos and one-line code fixes need none.
Calculation, general explanations, extraction, translation, copyediting and titles alone need no `devflow`, even when the
facts describe a merge or an outage. This exempts the operational route only: edits to the risk list, contracts, approvals
and reviews still load it. Text work on a document in the table still uses the skill that owns it. A question can
still ask for an operational judgment, alone or with such work. Never match cases, identifiers or keywords. To judge,
diagnose or carry out a specific merge, rollout or recovery, or to assess a service symptom, follow the [deployment and incident route](workflow.md#deployment-and-incidents).

| Skill | Its work | Not its work |
|---|---|---|
| `devflow` | requested adoption, classifying edits to the risk list, contracts, approval, review, merge, rollout, monitoring and incident response, including contract and REVIEW.md templates | ordinary implementation, which follows the core |
| `write-prompts` | writing a brief or handoff for another session | carrying out one that was received; briefing a reviewer or implementer during devflow work, which follows `references/review.md` |
| `write-docs` | README, overview, decisions and specs, also a changed rule, value or command on one line | a contract, REVIEW.md, a brief, or a broken link |
| `repo-instructions` | AGENTS.md and CLAUDE.md, also one changed rule | a broken link |
| `decision-interview` | a requested interview; decisions of the user where one answer changes the next question | open questions that can all be asked at once, which follow the core; approval and permission |
| `repo-setup` | the first setup of a repository, only when the user starts it | adoption or later edits to one document |

A brief that the user asks for as a document uses `write-prompts` and also keeps the rules of `references/review.md`. An interview asks
in each round all that can be answered now, and a contract draft waits for all answers.

What the user chooses or approves, a merge included, is asked in the host's question tool if the session has one, else in the
reply. The core says so for every question and `references/contract.md` for approval. `decision-interview` asks a single requested
question the same way, but replies with one line when the user asks for one line.

## Skill descriptions

- Third person: what the skill does, then when to use it, in at most two sentences with concrete triggers. It names no other
  skill.
- Only users invoke `repo-setup`. For the rest Claude Code uses descriptions. Codex lists names by default and relies
  on the core or the user. For devflow, the [AGENTS.md sentences](repository.md#project-agentsmd-format)
  can also guide selection.
- After a description change, the [trigger eval](eval.md) can measure routing.

## Budgets

`tests/devflow-token-budget.cjs` counts files with LF endings and the delivered text separately using `o200k_base`, limits inclusive.

| Unit | Limit |
|---|---|
| core `skills/devflow/core.md` | 700 |
| `hooks/core.json` `additionalContext` | 700 |
| entry `skills/devflow/SKILL.md` | 500 |
| `references/contract.md` | 450 |
| `references/adopt.md` | 200 |
| each of `references/review.md`, `references/deploy.md` | 550 |
| core, entry and the four references together | 3,000 |
| descriptions of the skills a model can pick, together | 250 |
| project AGENTS.md | 390, no dated or versioned text |
| independent `skills/write-docs/SKILL.md` | 500 |
| `skills/write-docs/references/readme.md` | 400 |
| `skills/repo-setup/SKILL.md` | 2,000 |
| `skills/repo-setup/references/rules-and-hooks.md` | 900 |
| a spec, change document or independent `SKILL.md` | under 5,000 |

Over a limit: remove duplication or a rule a script already covers. The core keeps its first-edit step, Safety
lines and Working rules.
