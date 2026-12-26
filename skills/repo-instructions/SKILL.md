---
name: repo-instructions
description: Writes or changes a repository's AGENTS.md and CLAUDE.md, from a fixed skeleton of commands, rules and pointers that do not go stale. Use when creating, changing or restructuring those files, excluding task prompts, skills and doing the work they describe.
---

# Repository instructions

## Change one rule
To add or change a rule in an existing file, change only the lines it needs, in the file's own language and place. When a rule already covers it, correct that one instead of adding a second. Leave the rest as it is, also where it differs from the skeleton, and name stale or conflicting text in the report.

## Write a new file or restructure one
For a missing file, or when the user asks to restructure or trim one, write `AGENTS.md` and `CLAUDE.md` in English, starting from the [AGENTS.md skeleton](assets/AGENTS.md) and the [CLAUDE.md skeleton](assets/CLAUDE.md): keep their headings verbatim, fill or delete every placeholder and follow their comments. Write only the files the user asks for, propose any other document that detail should move to, and leave the work they describe undone. Without a file writer, return the text in the reply and say that nothing was saved. When the instructions name paths, suggest a repository test or CI step that fails when a named path no longer exists. For a rule that must never break, also suggest a CI check, a hook or a deny rule; a safety rule keeps its sentence.

## Keep
- What an agent cannot learn by reading the repository: the checks that must pass, non-obvious conventions, traps, the documents that bind, and limits on actions.
- Commands exactly as they run, how to run one test, how to run the product and see a change, and which checks are slow or costly. No testing policy beyond that.
- A short reason for a rule whose purpose is not obvious, so that it can be removed safely later.

## Leave out
- Anything that goes stale: versions, counts, dates, work status, Issue or PR history, enumerated directory or file lists, and output examples.
- What the code, a manifest, the README, a linter or CI already shows or enforces, and, in a repository only the user works in, rules the user's global instructions already give; when unsure, keep them.
- Emphasis words, personas and generic advice such as "double-check your work".

## Restructure
Keep every requirement, approval, boundary and failure rule of the old files unless the user drops it: move it into the skeleton, delete what the lists above leave out, except a safety, approval or boundary rule, and report what moved and what was removed.
