---
name: repo-setup
description: Sets up the root files every repository shares, such as README, agent instructions, Git files, risk paths and decisions. Use when starting a repository or filling the gaps of an existing one.
disable-model-invocation: true
---

# Set up a repository

Set up the root files that repositories share, without assuming a stack. Leave source folders, linters, project skills and CI alone.

Add only what is missing and keep existing text, so a second run proposes only what is still missing. A document, check command or license that already does an item's job under another name or place counts as that item; the other files have fixed paths. Create no empty document, placeholder or folder map: a file needs content found in the repository or given by the user.

## Skeleton

| Item | Complete when | Written by |
|---|---|---|
| `README.md` | it exists | [write-docs](../write-docs/SKILL.md) |
| `AGENTS.md`, `CLAUDE.md` | `AGENTS.md` says what the two lines below say and names the check command; `CLAUDE.md` imports `@AGENTS.md` | [repo-instructions](../repo-instructions/SKILL.md) |
| `.gitignore` | it ignores `/.work/` (private notes, worktrees) and `/artifacts/` (private evidence) | this skill |
| `.gitattributes` | it sets line endings, by default `* text=auto eol=lf` | this skill |
| `docs/risk-paths.txt` | it exists | this skill |
| `docs/specs/overview.md` | purpose, scope, what is out of scope and rules that must hold are written down | write-docs |
| `docs/specs/decisions.md` | choices the code does not explain are written down, each with its reason and when to revisit it | write-docs |
| Check command | one known command runs the checks | this skill |
| `LICENSE` | it exists, or the repository is not public | the user picks |

```markdown
Load the devflow skill before a change that touches a path in docs/risk-paths.txt, needs several pull requests or a contract the user asked for, and to approve, review, merge, deploy or diagnose an incident.
Check the branch (.git/HEAD) before editing, and never push to the default branch.
```

The first line stays even when no risk list is written. Any other new document in `docs/specs/` also follows write-docs.

Read [rules and hooks](references/rules-and-hooks.md) only when step 1 shows a convention for some paths, a formatter or one-file check run by hand, or generated files; its proposals join the plan. Otherwise leave both out.

## 1. Look
Change nothing. Read the root files, manifests, CI configuration, existing documents and top-level folders, and mark each item complete, missing or unclear.

- A folder counts as ignored when a rule in a `.gitignore` covers everything in it: check `git check-ignore -v` with the folder (`.work/`) and with an invented file name in it, and read the rule. A rule for some files is not enough, and one from `.git/info/exclude` or a global file protects only this clone. Report a `!` exception, or files Git tracks there, and leave both to the user.
- A new `.gitattributes` applies to files added later. Report tracked files that `git ls-files --eol` shows with CRLF and leave them as they are.
- Without Git, skip the two Git files. If any part of a target's path below the root is a link or junction, report it and do not write there.

## 2. Agree on one plan
Whenever there is nothing to propose or nothing left to write, go to the report without asking for approval.

Show the table with each item's state, then what you would write: each new file in full, with a gap marked where an answer is needed, and changes to existing files as a diff. For a missing document, read the skill that writes it and its skeleton in full now, so that its open questions are asked here too. Ask everything at once:

- **Purpose, rules and decisions**, only where the repository does not say; for a decision also its reason and when to revisit it. Leave a document out of the plan while an answer it needs to be complete is missing, and say so. In an empty repository ask what it is for and which stack it will use.
- **Risk paths.** A change to a listed path waits for a contract the user approves, so a long list slows ordinary work. Suggest the few existing paths where a mistake widens access, exposes or loses data, or ships unchecked, each with a reason: permissions, migrations, deployment, CI. The user picks; with none picked, write no file. One path from the root per line in UTF-8, as `.github/workflows`, without `./` or `/` in front or `/` at the end; it covers everything below it. `#` starts a comment anywhere in a line. A path with `#`, `*`, `?`, `[`, `]`, a backslash, a control or line separator character, a space at either end, or an empty, `.` or `..` part cannot be listed; say so instead of listing a changed name.
- **Check command.** Prefer the command the repository has, and read what it writes. Propose a `scripts/verify` script, in a script language already used there, only when the checks are spread over several commands. With no checks, say so and invent none.
- **License**, only for a public repository without one. Take the full text from `gh api licenses/<key>` or the license's own site, never from memory.

The answers complete the plan. Show the finished new files, such as `overview.md` or a license, in full and any changed diff; a summary is not enough. Then get one approval, of one of two kinds, and write none of the planned files before it. With no one to ask, report the plan and stop.

- **A contract**, when the user asks for one, the setup needs several pull requests, an existing list covers a file in the plan, or the plan adds or changes the list and CI runs `devflow-gate.cjs`, which always protects it. Make the task branch as step 3 says, load the devflow skill and write the contract from its template: goal, results, decisions and risks, not the diffs. Show the planned files and diffs beside it. The other files are written at `build: ready`.
- **The plan itself**, in every other case.

## 3. Write
With Git, while a rebase or bisect runs make no branch, write nothing and tell the user. Otherwise verify the branch first: from the default branch, another task's branch or a detached HEAD, make a task branch, and hold the writing if you cannot.

Write what was approved, `README.md`, `AGENTS.md` and `CLAUDE.md` last, so that they can point to the rest. A new one follows its linked skill. In an existing `AGENTS.md` or `CLAUDE.md` add only the missing lines, in its language and line endings; the linked skill's limits and restructuring do not apply. Leave an existing `README.md` as it is. Mention the linked skills' suggestions for CI or tests in the report only.

Then run the check command, unless it is costly, acts outside the repository, or changes or may change files other than ignored build output; report it as not run then. Check that every listed path and link exists. With Git, also check that each added rule ignores its folder and that `git status` shows no new change but the approved files and any contract folder. Fix what this setup broke and check again; report a failure that was there before.

## 4. Report
Show the diff of changed files and the full text of new ones, which `git diff` leaves out. Commit only after that, and only if asked. Say what was added, what was already there and what was left, and why. Name stale or conflicting text you saw but did not change, and what could not be checked. Say that the risk list guides agents and blocks nothing by itself, and link [the adoption guide](https://github.com/wotjr1649/devflow#adopt-devflow-in-an-existing-project) for the optional CI check.
