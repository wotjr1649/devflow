---
name: repo-setup
description: Prepares shared files including instructions, risk paths and docs. Use when setting up a new or existing repository.
disable-model-invocation: true
---

# Set up a repository

Fill gaps only. Preserve existing text. Accept equivalent documents, licenses or check commands anywhere. Other paths are fixed. Assume no stack. Leave source folders, linters, project skills and CI alone. Create no placeholders, empty documents or folder maps.

## 1. Look
Change nothing. Read root files, manifests, CI, docs and top-level folders. Mark each item complete, missing or unclear.

| Item | Complete when |
|---|---|
| `README.md` | Exists |
| `AGENTS.md` | Covers both lines below and names the check command |
| `CLAUDE.md` | Imports `@AGENTS.md` |
| `.gitignore` | Ignores `/.work/` and `/artifacts/` |
| `.gitattributes` | Sets line endings (default `* text=auto eol=lf`) |
| `docs/risk-paths.txt` | Exists |
| `docs/specs/overview.md` | Gives purpose, scope, exclusions and invariants |
| `docs/specs/decisions.md` | Records choices the code cannot explain, reasons and when to revisit |
| Check command | One known command runs the checks |
| `LICENSE` | Exists or the repository is nonpublic |

```markdown
Load the devflow skill before changing paths in docs/risk-paths.txt (including the list itself if the base branch's CI requires approval for it or coverage is unclear), for multiple PRs or a requested contract, and to approve, review, merge, deploy or diagnose an incident.
Check the branch (.git/HEAD) before editing, and never push to the default branch.
```

Keep the first line even without a risk list. Report and skip targets with a link or junction anywhere below the root in their path.

Without Git skip `.gitignore` and `.gitattributes`. With Git, check both.
- Run `git check-ignore -v` on each folder and an invented file in it. Read the rule. Only a repository `.gitignore` covering the whole folder counts. Partial, global and `.git/info/exclude` rules do not. Report tracked files and `!` exceptions and leave them to the user.
- Report tracked CRLF files from `git ls-files --eol`. Leave them as they are. A new `.gitattributes` applies to files added later.

Read [rules and hooks](references/rules-and-hooks.md) only for observed path conventions, manually run formatters or single-file checks, or generated files. Include any proposals in the plan.

## 2. Agree on one plan
When nothing remains to propose or write, report without seeking approval.

Show the table, full new files and diffs for edits. Mark gaps. For missing documents read the skill and skeleton in full and include their questions.
- [repo-instructions](../repo-instructions/SKILL.md) for AGENTS.md and CLAUDE.md.
- [write-docs](../write-docs/SKILL.md) for README.md and new documents in docs/specs/.

Ask all open questions together. Use only repository facts and user answers.
- Ask for missing purpose, rules, decisions, reasons and revisit conditions. In an empty repository ask about purpose and stack. Omit and explain documents still lacking answers.
- Suggest a short list of existing risk paths, each with a reason (access, data loss or disclosure, unchecked releases). Changes there need an approved contract, so long lists slow ordinary work. The user picks. With none picked, create no list.
- Prefer the existing check and inspect its writes. Propose `scripts/verify` in an existing language only to combine separate checks. Report absent checks without inventing any.
- For a public repository missing a license, ask the user to choose. Get the full text from `gh api licenses/<key>` or the official site.

List one root-relative path per line in UTF-8. Each covers its descendants. `#` starts a comment anywhere. Report unrepresentable names without rewriting them. Reject leading or trailing spaces, empty, `.` or `..` components, `#`, `*`, `?`, `[`, `]`, backslashes, controls and line separators. For example, use `.github/workflows`.

After answers show complete new files and revised diffs. Without an approver, report the plan and stop. Get one approval before writing planned files.
- **Contract** if the user requests one, setup needs multiple PRs or an existing list covers a planned file. Include the list itself if base CI requires approval for it. For list changes verify that missing approval fails CI for the target branch and path. Match as the gate does (NFC, uppercase, lowercase). If unclear, hold and ask. Apply step 3's branch rule, load devflow and draft from its contract template. Show new files and diffs alongside the contract, keeping them separate. Write planned files only at `build: ready`.
- Otherwise ask the user to approve the **plan**.

## 3. Write
With Git, verify the branch before writing. During rebase or bisect create no branch, write nothing and tell the user. From the default branch, another task's branch or detached HEAD, create a task branch. Hold writes if unable.

Write only approved changes. Finish with README.md, AGENTS.md and CLAUDE.md. Follow the linked skills for new files. Keep existing READMEs intact. Add only missing lines to existing agent instructions, preserving language, line endings and structure without length limits. Keep CI and test suggestions in the report.

Run the check unless it is costly, acts outside the repository or might change files beyond ignored build output. Report skipped checks. Verify paths and links. With Git, verify added ignore rules and check `git status` for changes beyond approved files and any contract folder. Fix and recheck setup errors. Report pre-existing failures.

## 4. Report
Show full new files and diffs for edits. Only then commit if asked. Report additions, existing coverage, omissions and reasons, stale or conflicting text and unverified items. The risk list guides agents but blocks nothing alone. Link the [adoption guide](https://github.com/wotjr1649/devflow#adopt-devflow-in-an-existing-project) for optional CI.
