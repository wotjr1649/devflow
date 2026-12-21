# Spec: Interview in rounds and call the interview from Plan and Design

## Goal
Make the interview ask open owner decisions in rounds through the host's question tool, and let Plan and Design use
it ([intent](intent.md)).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Body and stage sentences | `tests/skills.test.js`, `tests/devflow-token-budget.cjs` | the repository | pass; decision-interview body ASCII | a route over budget |
| Plan calls the interview | TUI run, Claude Code and Codex, 2 each | `/devflow-plan` on a feature whose storage is undecided | interview loaded, a question tool call with a recommended answer, in 3 of 4 per host | a guessed decision in the intent |
| Design calls the interview | TUI run, 2 each | `/devflow-design` on a draft intent with an open choice | as above | an edited intent |
| No call without a decision | TUI run, 2 each | `/devflow-plan` with every choice stated | no interview load | |
| Rounds | TUI run, 2 each | interview on a proposal with three decisions | more than one question in a round in half the runs | an edited proposal |

## Contracts changed
- `docs/specs/skills.md`, Skill layout, independent skills: "The workflow never reads them" becomes "The workflow
  reads none of them, except that Plan Clarify and Design choices call `decision-interview` by name when material
  owner decisions remain after lookup."
- `skills/decision-interview/SKILL.md`: the body is replaced. Removed rules: one question per turn, native
  single-select only when submission works, the text-form layout, answer acceptance (focus, silence, timeout and
  closure grant nothing; duplicate answers), recording fields, unattended return, the tool and save rules. Added: the
  decision tree, rounds of every unblocked decision, a recommended answer worded so "yes" accepts it, the question tool
  sentence, facts looked up not asked, approvals and grants excluded, act only after the user confirms.

The new `skills/decision-interview/SKILL.md`, exactly:

````markdown
---
name: decision-interview
description: Interviews the owner on open decisions, challenges proposals or asks one deciding question. Use when asked to interview, grill or pressure-test a plan or proposal or to ask one deciding question, excluding rewrites, settled choices, routine clarification, finished reviews and execution.
---

# Decision interview

Map the open decisions as a tree: each decision branches into the decisions that depend on it.

Each round, ask every decision whose prerequisites are settled. Number the questions and give each your recommended answer with its reason, worded so "yes" accepts it. Ask each round with AskUserQuestion or request_user_input when available, then wait.

Look up facts yourself; ask the user only for decisions. Approvals and permission grants are not interview questions.

After each answer, recompute what is open. Stop when nothing is, summarize the settled decisions and act only after the user confirms.
````

## Preservation
- Approval gates: approval stays an explicit owner act recorded by the helper (`approval` tests unchanged).
- Description scope: the exclusions stay word for word; `tests/skills.test.js` description rules pass.
- `decision-question-only`: an explicit one-line request still gets one line (user instruction prevails); checked in
  one TUI run.
