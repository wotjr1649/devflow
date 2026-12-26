---
name: write-readme
description: Writes or restructures a repository's README from a fixed skeleton, in each language the user names. Use when creating, rewriting or translating a README, excluding other documents and agent instruction files.
---

# Write README

Write for a newcomer: the first screen says in plain words what trouble the project removes, for whom, what it improves and how to start. Start from the [skeleton](assets/README.md), keep its order, and fill or delete every placeholder.

## Facts
Describe the latest release from code, benchmark records and current documents. Ask the user once for what they do not settle, such as audience or goal; with no one to ask, report the assumption. Give a measurement only with its conditions, date and source, and include any that contradicts a claim.

## Text
- Explain a term at first use and leave out internal names.
- Compare with what the reader uses today, not with an older version.
- Keep paragraphs to three sentences and table cells to one value. Show at most three results and four limits, safety and data first.
- Move everything else, such as history, options and troubleshooting, into linked documents under `docs/`. Change only its links, and report stale text.
- Add an image or badge only when its file or service exists.

## Languages
For a translation alone, write only the requested file in the source README's structure and update the language links; the source keeps its name and language.

Otherwise write `README.md` in English unless told otherwise, and `README.<code>.md` for each other language the user names or the current README uses. All have the same sections, commands and numbers. Write naturally, not word for word.

## Check
Verify links, anchors and commands, compare the languages, fix documents that point to a moved section, and recheck. Report code that does, what moved or was removed, and what could not be verified.
