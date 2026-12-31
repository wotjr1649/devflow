---
name: decision-interview
description: Interviews the owner on open decisions, challenges proposals or asks one deciding question. Use when asked to interview, grill or pressure-test a plan or proposal or to ask one deciding question, excluding rewrites, settled choices, routine clarification, finished reviews and execution.
---

# Decision interview

Map the open decisions as a tree: each decision branches into the decisions that depend on it. For a proposal, treat its weak assumptions and likely failures as open decisions.

Each round, ask every decision whose prerequisites are settled. Number the questions and give each your recommended answer with its reason, worded so "yes" accepts it. When words leave a look, format or behavior unclear, show the smallest example of each option with the question. Ask each round with AskUserQuestion, request_user_input or request_user_input_async when available, then wait for the answers. Silence, a cancelled prompt or a timeout answers nothing: report the decision as open and wait instead of asking again.

When the user asks for only one question, ask the deciding question alone, with one of those tools when available. When none is, or when the user asks for one line, reply with the question alone on one line ending in "?".

Look up facts yourself; ask the user only for decisions. Approvals and permission grants are not interview questions.

After each answer, recompute what is open. Stop when nothing is and summarize the settled decisions. Confirmation settles decisions; it grants no execution authority.
