---
name: write-docs
description: Writes repository READMEs, overviews, decision records and specs from fixed skeletons. Use when creating, editing or translating them, excluding REVIEW.md, change contracts, agent instructions, briefs and prompts.
---

# Write repository documents

Use one skeleton per kind across repositories. Write only what the task needs.

| Document | Answers | File | Read first |
|---|---|---|---|
| README | purpose, benefit, first use | `README.md` | [skeleton](assets/README.md), [README rules](references/readme.md) |
| Overview | purpose, scope, invariants | `docs/specs/overview.md` | [skeleton](assets/overview.md) |
| Decisions | why a lasting choice was made | `docs/specs/decisions.md` | [skeleton](assets/decisions.md) |
| Spec | required behavior today | `docs/specs/<topic>.md` | [skeleton](assets/spec.md) |

## How much to change
- For a new document, unless translating, follow the skeleton in order and fill or delete every placeholder.
- For a full rewrite, use the skeleton's headings and order. Keep path, name, facts, identifiers, status and valid extra sections.
- For a partial edit, change only the requested section, fact or entry. Check each changed fact wherever repeated in the document, including title, summary, tables and conclusion. Report discrepancies outside scope.
- For a translation, keep the source's structure and compare sections, commands and numbers.

Reuse equivalent documents or sections wherever found. Follow the user or README language rules, else the document's language, then the repository's, then English. For separate decision files keep the folder, naming and numbering. Mark and keep superseded decisions.

## Facts
Use code, tests and current documents. Ask once about unresolved purpose, rules and reasons. Never guess reasons or dates. If nobody can answer, omit and report gaps. Report conflicts between code and docs without picking a side.

State facts once and link to them. Put rules in specs and reasons in decisions. Omit progress.

## Check
Fix links to changed headings. Verify links, anchors and commands. Report what moved, was removed or went unchecked.
