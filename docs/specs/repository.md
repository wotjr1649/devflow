# Repository contract

This spec owns the project files devflow recommends and devflow's own merge gate.

Contents: [Project files](#project-files) · [Project AGENTS.md format](#project-agentsmd-format) ·
[REVIEW.md format](#reviewmd-format) · [Pre-push and CI](#pre-push-and-ci) · [Merge gate](#merge-gate) ·
[Server protection of main](#server-protection-of-main)

## Project files

- On explicit adoption, `devflow` proposes [two sentences](#project-agentsmd-format), Git ignores and user-selected
  risk paths. Preserve existing rules. Skip Git files without Git. No config file is needed.
  Report current-session core delivery, the documented project check and its source, risk-list presence, and whether the
  approval check is required on the target branch. Use read-only evidence. Distinguish a confirmed requirement, confirmed
  absence and unavailable evidence. A copied job, advisory job or job for another branch alone establishes no requirement.
  Report when there is no Git.
- Keep [contracts](workflow.md#contract) in `docs/changes/<id>/`, lasting rules in `docs/specs/` and optional
  risk paths in `docs/risk-paths.txt`. For CI, copy both scripts and run the [gate](checks.md#gate) from the base.
- In the root `.gitignore`, use `/.work/` for private notes and worktrees and `/artifacts/` for evidence.
  From the repository root run `git check-ignore -v --no-index .work/ .work/x artifacts/ artifacts/x`.
  Exit 0 can mean a partial match, 1 means no matches and 128 means an error. Check all four sources and patterns.
  Only positive rules in the committed `.gitignore` prove shared coverage. Report local edits, `!` exceptions
  and tracked files (`git ls-files`) without changing them.
- Text files use LF on every system (`* text=auto eol=lf`), because hook scripts and digests depend on it.

## Project AGENTS.md format

The format is the skeleton of `repo-instructions` for [AGENTS.md](../../skills/repo-instructions/assets/AGENTS.md) and
[CLAUDE.md](../../skills/repo-instructions/assets/CLAUDE.md), with these two sentences under "Read what your task touches":

```markdown
Load the devflow skill before changing docs/risk-paths.txt or a path it lists, for multiple PRs or a requested contract, and to approve, review, merge, deploy or diagnose an incident.
Check the branch (.git/HEAD) before editing, and never push to the default branch.
```

They stay because Codex delivers no core until its hook is trusted. A file being AGENTS.md creates no new authority.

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
- CI (`.github/workflows/test.yml`) runs on Windows with Node 24 and 26 and on Ubuntu with Node 26 for pull requests and
  manual dispatch. Pull requests run on the merge result. Pushes to main run the Ubuntu job on the merged commit.
  A job stops after 15 minutes. The Ubuntu job also checks the token budget and, for pull requests, Issue-closing keywords.

## Merge gate

Readiness, the merge question and the steps of a merge are those of [deploy](../../skills/devflow/references/deploy.md#merge). In
this repository also:

- A check from another source or commit is no pass.
- Right before merging, read the rules again too, and fetch before the count that protects another open pull request.
- A CI job `change-approval` runs on every pull request into `main`. It runs the [gate](checks.md#gate) on the merge commit,
  with the base's copy of the two scripts and list and the body passed through the environment, and again after a body edit.
  A pull request that edits its workflow file can avoid it, so the review reports such an edit.
- The body also holds `Refs #<n>`. It and the commits hold no Issue-closing keyword.
- Merge commits only, to keep reviewed commits. CI is not rerun automatically.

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

Changing it needs a separate user instruction. If server protection differs from this, do not merge.
