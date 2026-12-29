---
name: repo-setup
description: Prepares shared repository files and checks for missing instructions and documentation. Use when setting up a new or existing repository.
disable-model-invocation: true
---

# Set up a repository

Fill gaps only. Preserve existing text. Accept equivalent documentation, licenses and checks anywhere. Keep root instructions and Git files at their expected paths. Assume no stack. Leave source folders, linters, project skills and CI alone. Create no placeholders, empty documents or folder maps.

## 1. Look
Change nothing. Read applicable instructions, root files, manifests, CI, docs and top-level folders. Mark each item complete, missing or unclear.

| Item | Complete when |
|---|---|
| `README.md` | Exists |
| `AGENTS.md` | Gives known check commands and project rules |
| `CLAUDE.md` | Imports `@AGENTS.md` |
| `.gitignore` | Covers known local files and build output |
| `.gitattributes` | Sets line endings (default `* text=auto eol=lf`) |
| `docs/specs/overview.md` | Gives purpose, scope, exclusions and invariants |
| `docs/specs/decisions.md` | Records choices the code cannot explain, reasons and when to revisit |
| Check command | One known command runs the checks |
| `LICENSE` | Exists or the repository is nonpublic |

Report and skip targets with a link or junction anywhere below the root in their path. Without Git skip Git files and operations. With Git, inspect both ignore and line-ending rules.
- Propose ignores only for observed needs. Check each path and a sample child of each directory with `git check-ignore -v --no-index`. Count only a repository `.gitignore` covering the whole target. Report tracked files (`git ls-files`) and `!` exceptions and leave them to the user.
- Report tracked CRLF files from `git ls-files --eol`. Leave them unchanged.

Read [rules and hooks](references/rules-and-hooks.md) only for observed path conventions, manually run formatters or single-file checks, or generated files. Include proposals in the plan.

## 2. Agree on one plan
If nothing needs doing, report without asking for approval. Otherwise show the table, full new files and diffs for edits. Mark gaps. Follow applicable writing rules and templates. Use only repository facts and user answers.

Ask all open questions together.
- Ask for missing purpose, rules, decisions, reasons and revisit conditions. In an empty repository ask about purpose and stack. Omit and explain documents still lacking answers.
- Prefer the existing check and inspect its writes. Propose `scripts/verify` in an existing language only to combine separate checks. Report absent checks without inventing any.
- For a public repository missing a license, ask the user to choose. Get the full text from `gh api licenses/<key>` or the official site.

After answers show the final files and diffs, including any other requested setup. Check the entire plan against project and session rules. Before writing, get one user approval through any required approval process or otherwise for the plan. Hold writes if a required check or approval is unclear or unavailable.

## 3. Write
With Git, verify the branch before each write. During rebase or bisect create no branch, write nothing and tell the user. From the default branch, another task's branch or detached HEAD, create a task branch. Hold writes if unable.

Write only approved changes. Finish with README.md, AGENTS.md and CLAUDE.md. Keep existing READMEs intact. Add only missing lines to existing agent instructions, preserving language, line endings and structure without length limits. Keep CI and test suggestions in the report.

Run the check unless it is costly, acts outside the repository or might change files beyond ignored build output. Report skipped checks. Verify paths and links. With Git, verify added ignores and check `git status` for unexpected changes. Fix and recheck setup errors. Report pre-existing failures.

## 4. Report
Show full new files and diffs for edits. Only then commit if asked. Report additions, existing coverage, omissions and reasons, stale or conflicting text and unverified items.
