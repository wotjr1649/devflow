---
name: write-docs
description: Writes or restructures a repository's README, overview, decision records and specs from fixed skeletons. Use when creating, rewriting or translating one of them, excluding change contracts, agent instruction files and prompts.
---

# Write repository documents

Each kind has one skeleton, so that it reads the same in every repository. Write only what the user asks for.

| Document | Answers | Default file | Read first |
|---|---|---|---|
| README | what it is, what it improves, how to start | `README.md` | [skeleton](assets/README.md), [README rules](references/readme.md) |
| Overview | purpose, scope and what always holds | `docs/specs/overview.md` | [skeleton](assets/overview.md) |
| Decisions | why a lasting choice was made | `docs/specs/decisions.md` | [skeleton](assets/decisions.md) |
| Spec | how one topic must behave now | `docs/specs/<topic>.md` | [skeleton](assets/spec.md) |

Keep the skeleton's order and fill or delete every placeholder. Except for a README, write in the language of the repository's other documents, or English without any.

## Existing documents
If a document already does the job under another name or place, such as a scope section or a folder of decision records, change that one where it is and create no second.

- Asked to rewrite it, bring its headings and order to the skeleton. Keep its path, name, facts and any extra section that still holds.
- Asked for one fact or entry, change only that.
- Where each decision has its own file, add the next number in the form of the latest one. Keep an old decision and mark what replaced it.

## Facts
Take facts from code, tests and current documents. Ask the user once for the purpose, rules and reasons these do not settle, and never guess a reason from code; with no one to ask, leave it out and report the gap. When a document and the code disagree, report it instead of choosing.

Write each fact once and link to it: a rule in its spec, its reason in the decisions. Leave out progress.

## Check
Verify links, anchors and commands, and fix links to a changed heading. Report what moved or was removed, and what could not be verified.
