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
  risk paths in `docs/risk-paths.txt`. For CI, copy both scripts, run the [gate](checks.md#gate) from the base
  and list the workflow file and both scripts as risk paths, since the gate does not protect itself.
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
Check this worktree's HEAD before editing, and never push to the default branch.
```

They stay because Codex delivers no core until its hook is trusted. A file being AGENTS.md creates no new authority.

## REVIEW.md format

Optional review rules, from the [template](../../skills/devflow/assets/REVIEW.md). The reviewer reads the base's copy, so a change
cannot rewrite the rules that judge it.

## Pre-push and CI

- Pre-push and CI run `scripts/verify.sh` in its own checkout regardless of `CDPATH`.
- It runs `tests/*.test.js`, and adds `evals/tests/*.test.js` when `evals/`, `skills/devflow/scripts/devflow-check.cjs` or
  `tests/tmpdir.js` differs from the merge base with `origin/main` or Git cannot tell, and in every CI run on main. It prints
  which set it runs and why. A test that reads any other product file stays in `tests/`.
- For updates, `.githooks/pre-push` requires `HEAD`, a successful clean status and a verified index without assume-unchanged
  or skip-worktree flags. It unsets local Git variables before verification because checks create other repositories.
  A clone enables it with `git config core.hooksPath .githooks`.
- CI (`.github/workflows/test.yml`) runs on Windows with Node 24 and 26 and on Ubuntu with Node 26 for pull requests and
  manual dispatch. Pull requests run on the merge result. Pushes to main run the Ubuntu job on the merged commit.
  Each test job stops after 15 minutes. The Ubuntu job also checks the token budget.

## Merge gate

Readiness, the merge question and the steps of a merge are those of [deploy](../../skills/devflow/references/deploy.md#merge). In
this repository also:

- A check from another source or commit is no pass.
- Right before merging, read the rules again too, and fetch before the count that protects another open pull request.
- Right before merging, Codex's automatic code review and security review are both completed for the head commit, as Codex's summary
  comment shows, and their findings are fixed or refuted. If one failed, or has not started or finished 15 minutes after the last
  push, say so and let the owner decide. Neither is a required check.
- A CI job `change-approval` runs on every pull request into `main`. It runs the [gate](checks.md#gate) on the merge commit,
  with the base's two scripts and list. It also uses the base's Issue-closing check on the PR commits, title and body.
  The title and body pass through the environment. Editing either reruns this job without the test matrix.
  A pull request that edits its workflow file can avoid it, so the review reports such an edit.
- The body also holds `Refs #<n>`. The title, body and commits hold no Issue-closing keyword.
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
