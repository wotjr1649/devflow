# Repository contract

This spec owns the project files devflow recommends and devflow's own merge gate.

Contents: [Project files](#project-files) · [Project AGENTS.md format](#project-agentsmd-format) ·
[REVIEW.md format](#reviewmd-format) · [Pre-push and CI](#pre-push-and-ci) · [Merge gate](#merge-gate) ·
[Server protection of main](#server-protection-of-main)

## Project files

- An adopting project needs no configuration file. Contracts are in `docs/changes/<id>/` ([workflow](workflow.md#contract)),
  lasting rules in `docs/specs/`, and an optional list of risk paths in `docs/risk-paths.txt` ([format](checks.md#gate)). A
  project that wants CI to check the list copies the two scripts and runs the gate from its base.
- Private notes and worktrees go in ignored `/.work/`, private evidence in ignored `/artifacts/`. Confirm the ignore rules with
  `git check-ignore -v`; they do not cover tracked files.
- Text files use LF on every system (`* text=auto eol=lf`), because hook scripts and digests depend on it.

## Project AGENTS.md format

```markdown
# <project> - one sentence on what it is and what it is not

## Read what your task touches
<each task and the document that owns it>
Load the devflow skill before a change that touches a path in docs/risk-paths.txt, needs several pull requests or a contract the user asked for, and to approve, review, merge, deploy or diagnose an incident.
Check the branch (.git/HEAD) before editing, and never push to the default branch.

## Commands
- <the exact commands that must pass before finishing, how to run one test, how to run the
  product and see a change, slow or costly checks>

## Rules
- <traps and non-obvious conventions, each with its reason>
- <effects needing separate instruction; restricted targets; read-only paths>
- <language of committed documents; language of reports to the owner>
```

- The two sentences stay because Codex delivers no core until its hook is trusted.
- Keep AGENTS.md and CLAUDE.md together within 60 lines. CLAUDE.md is `@AGENTS.md` and only what holds for Claude Code alone.
  Leave out what goes stale (versions, counts, dates, status, file lists) and what the code or CI already shows. In a
  repository only the user works in, do not restate the user's global instructions; when
  that is unknown, keep the rule.
- A file being AGENTS.md creates no new authority.

## REVIEW.md format

Optional review rules, from the [template](../../skills/devflow/assets/REVIEW.md). The reviewer reads the base's copy, so a change
cannot rewrite the rules that judge it.

## Pre-push and CI

- `scripts/verify.sh` is the one gate command; the pre-push hook `.githooks/pre-push` and CI both run it.
- It runs `tests/*.test.js`, and adds `evals/tests/*.test.js` when `evals/`, `skills/devflow/scripts/devflow-check.cjs` or
  `tests/tmpdir.js` differs from the merge base with `origin/main` or Git cannot tell, and in every CI run on main. It prints
  which set it runs and why. A test that reads any other product file stays in `tests/`.
- The hook refuses a push of a commit other than `HEAD`, a dirty working tree, and files flagged assume-unchanged or
  skip-worktree. It runs with Git's local environment variables unset, because the checks create other repositories. A clone
  enables it with `git config core.hooksPath .githooks`.
- CI (`.github/workflows/test.yml`) runs for every pull request on Windows with Node 24 and 26, Linux 26 and macOS 26, on the
  merge result, and on Linux for every push to main. A job stops after 15 minutes. The Linux job also checks the token budget and Issue-closing keywords.

## Merge gate

- The required checks passed on the current head. A missing, cancelled or skipped check, or one from another source or commit,
  is no pass.
- One independent review covers the head. Later commits only fix its findings, or merge the default branch with the same
  diff. Nobody reviews them again, so the merge question names them.
- A CI job `change-approval` runs on every pull request into `main`. It runs the [gate](checks.md#gate) on the merge commit,
  with the base's copy of the two scripts and list and the body passed through the environment, and again after a body edit.
  A pull request that edits its workflow file can avoid it, so the review reports such an edit.
- The body holds the [evidence record](workflow.md#checks-and-review), with the reviewed commit and the head, `Refs #<n>` and,
  where the gate asks for one, `Change: <id>`. It and the commits hold no Issue-closing keyword.
- Every merge question shows the owner the changed listed paths, any workflow, manifest or instruction edit, the commits
  after the review, the findings still open and a contract that stays open after the merge.
- Merge commits only, to keep reviewed commits. Right before merging, read the base, head, rules and checks again and stop on a
  mismatch; merge with `gh pr merge <n> --merge --match-head-commit <sha>`, then confirm main and its CI. CI is not rerun
  automatically.
- When another open pull request must stay untouched, `git rev-list --count <candidate> --not <base>` and the same command with
  that pull request's head added last must print the same number, on freshly fetched commits. Otherwise hold the merge.

## Server protection of main

main has one active ruleset with no bypass actors: no deletion or force push, changes only through a pull request with
resolved conversations and a merge commit, zero required approvals, and strict passing of these checks from GitHub Actions
(integration id `15368`):

| Required check |
|---|
| `test (windows-latest, 24)` |
| `test (windows-latest, 26)` |
| `test (ubuntu-latest, 26)` |
| `change-approval` |

Changing it needs a separate user instruction. The macOS job is advisory: its result is recorded and holds nothing. If the server
protection differs from this, do not merge.
