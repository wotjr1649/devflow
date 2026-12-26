---
name: write-docs
description: Writes a repository's README, overview, decision records and specs from fixed skeletons. Use when creating, rewriting or translating one of them, excluding REVIEW.md, change contracts, agent instructions, briefs and prompts.
---

# Write repository documents

Each kind has one skeleton for every repository. Write only what the user asks for.

| Document | Answers | File | Read first |
|---|---|---|---|
| README | what it is, what it improves, how to start | `README.md` | [skeleton](assets/README.md), [README rules](references/readme.md) |
| Overview | purpose, scope and what always holds | `docs/specs/overview.md` | [skeleton](assets/overview.md) |
| Decisions | why a lasting choice was made | `docs/specs/decisions.md` | [skeleton](assets/decisions.md) |
| Spec | how one topic must behave now | `docs/specs/<topic>.md` | [skeleton](assets/spec.md) |

## How much to change
- **New document, not a translation:** keep the skeleton's order and fill or delete every placeholder.
- **Whole rewrite:** bring headings and order to the skeleton. Keep path, name, facts, identifiers, status and any extra section that still holds.
- **One section, fact or entry:** change only that.
- **Translation:** keep the source's structure and compare sections, commands and numbers.

If a document, or a section of one, already does the job under another name or place, change that instead. Use the language the user or README rules set, else the document's own, else the repository's, else English. Where each decision has its own file, continue its folder, names and numbers. Mark a replaced decision and keep it.

## Facts
Take facts from code, tests and current documents. Ask the user once for the purpose, rules and reasons these do not settle, and never guess a reason or date; with no one to ask, leave it out and report it. When a document and the code disagree, report it instead of choosing.

Write each fact once and link to it: a rule in its spec, its reason in the decisions. Leave out progress.

## Check
Fix links to a changed heading, then verify links, anchors and commands. Report what was moved, removed or not verified.
