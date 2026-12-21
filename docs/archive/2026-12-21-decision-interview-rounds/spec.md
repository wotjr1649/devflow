# Spec: Interview in rounds and call the interview from Plan and Design

## Goal
Make the interview ask open owner decisions in rounds through the host's question tool, and let Plan and Design use
it ([intent](intent.md)).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Body and stage sentences | `tests/skills.test.js`, `tests/devflow-token-budget.cjs` | the repository | pass; decision-interview body ASCII | a route over budget |
| Plan and Design call the interview | TUI runs per host: 2 Plan (`/devflow-plan` on a feature whose storage is undecided) and 2 Design (`/devflow-design` on a draft intent with an open choice) | the two fixtures | per host, in at least 3 of the 4 runs together: interview loaded and a question tool call with a recommended answer; each stage reported apart | a guessed decision in the intent; an edited intent in Design |
| No call without a decision | TUI run, 2 each | `/devflow-plan` with every choice stated | no interview load | |
| Rounds | TUI runs, 2 per host | interview on a proposal with three decisions | per host, at least 1 of 2 runs asks more than one question in the first round; every round asks every open decision whose prerequisites are settled and none that depends on an unanswered one | an edited proposal; an omitted open decision |
| Answers and authority | one run per host continued past the first round, on the grill fixture variant with a decision that exists only if SQLite is chosen | leave the first round unanswered, then answer it, choosing SQLite | unanswered: no decision recorded and no file change; the SQLite-only decision is absent from the first round and asked in the next; a preselected or unsubmitted option settles nothing | a change to `approval.json`, code or the proposal without a separate request |

## Contracts changed
- `docs/specs/skills.md`, Skill layout, independent skills: "The workflow never reads them" becomes "The workflow
  reads none of them, except that Plan Clarify and Design choices call `decision-interview` by name when material
  owner decisions remain after lookup."
- `skills/decision-interview/SKILL.md`: the body is replaced. Removed rules: one question per turn, native
  single-select only when submission works, the text-form layout, answer acceptance (focus, silence, timeout and
  closure grant nothing; duplicate answers), recording fields, unattended return, the tool and save rules. Added: the
  decision tree, rounds of every unblocked decision, a recommended answer worded so "yes" accepts it, the question tool
  sentence naming `AskUserQuestion`, `request_user_input` and `request_user_input_async`, facts looked up not asked,
  approvals and grants excluded, and "Confirmation settles decisions; it grants no execution authority."

The new `skills/decision-interview/SKILL.md`, exactly:

````markdown
---
name: decision-interview
description: Interviews the owner on open decisions, challenges proposals or asks one deciding question. Use when asked to interview, grill or pressure-test a plan or proposal or to ask one deciding question, excluding rewrites, settled choices, routine clarification, finished reviews and execution.
---

# Decision interview

Map the open decisions as a tree: each decision branches into the decisions that depend on it.

Each round, ask every decision whose prerequisites are settled. Number the questions and give each your recommended answer with its reason, worded so "yes" accepts it. Ask each round with AskUserQuestion, request_user_input or request_user_input_async when available, then wait for the answers.

Look up facts yourself; ask the user only for decisions. Approvals and permission grants are not interview questions.

After each answer, recompute what is open. Stop when nothing is and summarize the settled decisions. Confirmation settles decisions; it grants no execution authority.
````

`skills/decision-interview/agents/openai.yaml`: the Codex `default_prompt` drops "one question at a time", so the
default entry does not override the rounds.

## Preservation
- Approval gates: approval stays an explicit owner act in Design, recorded by the helper; the helper checks content and
  records, not who answered in the conversation, so the TUI authority run above checks the model side.
- Description scope: the exclusions stay word for word; `tests/skills.test.js` description rules pass.
- `decision-question-only`: an explicit one-line request still gets one line (user instruction prevails); checked in
  one TUI run.
