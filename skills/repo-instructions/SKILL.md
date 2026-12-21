---
name: repo-instructions
description: Writes or revises a repository's AGENTS.md and CLAUDE.md from a fixed skeleton of commands, rules and pointers that do not go stale. Use when creating, restructuring or trimming those files, excluding task prompts, skills and doing the work they describe.
---

# Repository instructions

Write or revise the repository's `AGENTS.md` and `CLAUDE.md` from the [AGENTS.md skeleton](assets/AGENTS.md) and the [CLAUDE.md skeleton](assets/CLAUDE.md). Write only the files the user asks for and leave the work they describe undone. Without a file writer, return the text in the reply and say that nothing was saved.

## Keep
- What an agent cannot learn by reading the repository: the checks that must pass, non-obvious conventions, traps, the documents that bind, and limits on actions.
- Commands exactly as they run, how to run one test, and which checks are slow or costly. No testing policy beyond that.
- A short reason for a rule whose purpose is not obvious, so that it can be removed safely later.

## Leave out
- Anything that goes stale: versions, counts, dates, work status, Issue or PR history, enumerated directory or file lists, and output examples.
- What the code, a manifest, the README, a linter or CI already shows or enforces, and rules the user's global instructions already give.
- Emphasis words, personas and generic advice such as "double-check your work".

## Placement
- Point to a document by its location rule or one directory, only when it binds or is hard to find. Never map the tree.
- Put a misleading location, such as a generated file or a false entry point, in Rules as a trap.
- When the instructions name paths, suggest a repository test or CI step that fails when a named path no longer exists.
- `AGENTS.md` is host-neutral. `CLAUDE.md` starts with `@AGENTS.md`; below it keep only lines about a Claude Code-only mechanism that settings cannot handle.
- Keep both files together at or under 60 lines; move detail into the documents the reading section points to.

## Revise
Keep every requirement, approval, boundary and failure rule of the old files unless the user drops it: move it into the skeleton, delete what the lists above leave out, and report what moved and what was removed.
