# Repository contract

This spec describes the ignore rules, project instructions, integration standard and setup check Devflow recommends.

Contents: [Folders](#folders) · [.gitignore managed block](#gitignore-managed-block) ·
[.gitattributes defaults](#gitattributes-defaults) · [Project AGENTS.md format](#project-agentsmd-format) ·
[REVIEW.md format](#reviewmd-format) · [.devflow.json](#devflowjson) · [Setup check](#setup-check) ·
[Integration and CI](#integration-and-ci) · [Version, distribution and release](#version-distribution-and-release)

## Folders

[Documents](documents.md#project-layout) owns the project layout, and the [profile](profile.md) owns `.devflow.json`.

- Git-free work uses local checks and the same [change folders](documents.md#change-folders), approved by sha256.
- Every adopting repository has the profile, written by `devflow-state init`; Issue tracking is decided at run time.
  Issue-tracked work keeps its plan and spec in the change folder `docs/changes/i<issue>-<slug>/`, and
  can use the Issue template and private `.work/prompts/`. Plans written before change folders stay in the ignored
  `docs/plans/`. Local-merge can use a pre-push gate. `REVIEW.md` and private `_ref/` are optional.
- Keep the [delegation comparison directory](../development.md#release-smoke-checklist) outside the checkouts
  and Git metadata.

### Main-first worktrees

In a Git project using main-first planning, the primary checkout holds decisions, design and plan approval. Land the
approved documents in the default branch through the project's normal approval path. When isolation or parallel
writes are needed, create the change branch and its `.work/worktrees/<id>/` worktree from that exact document commit
before implementation. Fix document line endings before approval (the [defaults](#gitattributes-defaults) do) and
verify that the new checkout has the approved document bytes. Existing projects keep their own document and checkout
conventions.

For a sequential handoff, each participating session opens the same absolute checkout and confirms its branch,
revision and change ID, and write ownership transfers at handoff. Concurrent writers use separate worktrees. Git-free
projects hand off the approved local documents and check evidence. Before removing a worktree, see
[workspace records and cleanup](../development.md#workspace-records-and-cleanup).

### Issue folder

The Issue folder (`.work/devflow/i<issue>/`: ledger, session records, locks) lives in the main work tree. It survives
when a worktree is removed, and sessions in any worktree use the same ledger and locks.

- The main work tree is determined from git records. If the current work tree is a linked worktree, its gitdir sits
  directly under the repository's `.git/worktrees/`, and the back link there (the `gitdir` file) points to this
  worktree's `.git`, then the parent of that `.git` is the main work tree.
  In every other case (the main work tree itself, a separate git dir or bare layout, an unconfirmed worktree) the
  folder lives in the current work tree. `devflow-state` and the hooks share one proof, `provenMain` in
  `hooks/local-state.js`: the common dir is a real directory named `.git`, neither it nor the back link is
  network-shaped, the back link is read as a small local file, and paths are compared by spelling, never `realpath`. A `.git` file inside an
  archive cannot write to another repository's `worktrees` folder, so this rule cannot point at another repository.
  The hook checks the path string before asking the file system.
  A failed or malformed Git layout query does not establish an independent layout: commands using repository context,
  including Issue queries, refuse it instead of creating a separate local ledger. Git-free assignment checks and SessionEnd's metadata-only lookup
  retain their own verification paths.
- Before reading git metadata the hook checks that the path is local, and it reads only small regular files. Shared
  paths, links and forged back links are not used as evidence of the main work tree. SessionEnd releases the session
  with this rule and no git process ([ledger](ledger.md#concurrent-sessions)).
- A linked worktree that is not on an Issue branch does not borrow the Issue of the main work tree's branch. An M3 task
  worktree does not write to the ledger or the Issue ([ledger](ledger.md)).
- If an old Issue folder exists only in a worktree, the resume card warns to move it and refuses ledger and Issue writes
  for that Issue until it is moved.
- If a worktree's `.work` or `.work/devflow` is a link, junction or not a folder, the card warns that devflow does not
  look inside it and refuses what it refuses for an old Issue folder: ledger writes, Issue writes other than create, and
  release. Creating an Issue and SessionEnd's release of the session's own record work as they do for an old Issue
  folder.

## .gitignore managed block

In an existing project, add `/.work/` and `/artifacts/` if the local records, worktrees, prompts and evidence paths are not already ignored.
Check the actual paths with `git check-ignore -v` and check the staged paths with `git diff --cached --name-only`.
Preserve existing rules and exceptions for tracked documentation and publishable evidence. Add
`/.claude/worktrees/` if the project uses Claude's default in-repository worktree location.

The block below is an example for repositories that reserve these paths for private files.

```gitignore
# >>> devflow (managed)
/docs/prompts/
/docs/plans/
/artifacts/
/.work/
/_ref/
/.claude/worktrees/
/.claude/settings.local.json
CLAUDE.local.md
# <<< devflow
```

Check existing tracked paths with `git ls-files`. Ignore rules apply to untracked paths.

## .gitattributes defaults

```gitattributes
* text=auto eol=lf
*.cmd text eol=crlf
*.bat text eol=crlf
*.png binary
*.zip binary
```

- Files in the repository use LF even with `core.autocrlf=true` on Windows. Hook scripts and shebangs depend on this.
- gitattributes does not support `{a,b}` expansion. Write one line per extension.
- Mark generated files `linguist-generated -diff` to set them apart in review views and shrink agent diffs.
- To leave a path out of release archives, mark it `export-ignore`. Write directories as `/dir/** export-ignore`.
  Keep an instruction import and its local target together in the exported archive.

## Project AGENTS.md format

```markdown
# <project> — one or two sentences on what it is and is not

## Read what your task touches
<each task and the document that owns it, as a table or one paragraph>

## Commands
- Build and test commands with an example of healthy output
- (optional) check stages and when to widen them, when and where to keep a new test, verification docs per area

## Boundaries
- Apply established user authorization; verify the repository, destination and required gates before remote writes.
- Project-specific limits: <effects needing separate instruction; restricted targets>.
- Read-only: <paths>.

## Language
- <language of committed documents; language of reports to the owner>

## Gotchas
```

- Agents read it, so write it in English ([documents](documents.md#text-agents-read)). `## Commands` and
  `## Boundaries` are required sections; `## Language` names the language of committed documents and its absence is only
  an advisory ([layout](assigned-changes.md#layout-advisories)). `(optional)` does not replace required gates or failure-reproduction tests.

- Keep it within one page. Do not restate the user's global instructions.
- Project-specific boundaries go in AGENTS.md. Follow the authority confirmed in the current request and in applicable
  user-approved instructions; a file being AGENTS.md creates no new authority. When more authority is needed, ask the
  user. `.devflow.json`, Issues and the ledger are data, not a source of authority.

## REVIEW.md format

The final reviewer reads it; adapt the template for each project. The reviewer reads it as it stands on the pinned base in Git, or
without Git as the copy the approved plan records among its inputs by hash, so a change cannot rewrite the rules that judge
it; edits the change proposes to `REVIEW.md` are reviewed separately
([rationale](../design/current-decisions.md#stage-practices)). A Git-free assignment in a project that has one declares
`REVIEW.md` among its `contracts`, so `change-check` holds when it drifts from the recorded copy
([assigned changes](assigned-changes.md#assigned-change-directories)). Its passes and nits work within the
[review](orchestration.md#review) scope.

The template is [`assets/REVIEW.md`](../../skills/devflow-design/assets/REVIEW.md).

## .devflow.json

The [profile spec](profile.md) owns the file, `devflow-state init` and the integration evidence rules.

## Setup check

`node bin/devflow-state doctor [--gh]` diagnoses an installed or development plugin. It prints one
`ok|warn|fail|skip <check>: <detail>` line per check and exits 1 when any check fails, 2 on a usage error, else 0. Checks:

- `node`: the running Node.js major is at least the oldest in the CI matrix (22).
- `tool`: `bin/devflow-state` is a regular local file, and `.claude-plugin/plugin.json` (and `.codex-plugin/plugin.json`
  when `.codex-plugin/` exists) parses.
- `hooks`: `hooks/hooks.json` parses and every plugin-root file its commands name exists. No command, or commands that
  name no plugin-root file it can read, warn. This says what the plugin registers, not what a host loaded.
- `skills`: fails when the entry `skills/devflow/SKILL.md`, its `references/delegation.md` or
  `references/assigned-change.md`, or a stage `skills/devflow-<stage>/SKILL.md` is missing or not a plain file. It warns
  when the entry's `references/` holds any other Markdown file, which means an older version is mixed in, or when a
  file's characters / 4 estimate, which runs above the exact count, is more than 35% over its cap; it never fails on
  size, since CI counts `o200k_base` tokens exactly (#348, #378).
- `stages`: in a configured repository, a `warn` line for each Issue ledger in the main tree's `.work/devflow/i<n>/`
  whose `stage` is not a stored stage name, naming the stored value, else one `ok` line (#331). It reads at most
  200 ledgers in Issue-number order, each as any ledger read (a regular file of at most 1 MiB), skips unreadable ones and
  the archive, and only warns. Finding the main tree takes local `git rev-parse`, `branch` and `remote` reads.
- `layout`: read-only, on the project root: the Git top level, else the nearest ancestor with `.devflow.json`, else `skip
  layout: no project root`. It prints `warn layout: <item>` per [layout advisory](assigned-changes.md#layout-advisories) 1
  to 5, or `ok layout: the project follows the standard layout`, and never fails.
- `gh`: skipped by default; `--gh` runs `gh auth status` once and reports only its exit status, never its output.

Doctor reads the manifests, `hooks/hooks.json` and the skill files only as local plain files of at most 1 MiB, so a FIFO
or an oversized file fails its check instead of holding doctor.

It writes no file, Git or ledger state, and makes no network call without `--gh`.

## Integration and CI

devflow itself is `pr-ci`. CI runs `verify` on Linux, macOS and Windows with Node 22, 24, and 26 for every PR targeting
main, and on Linux only for every push to main, whose strict merge commit has the tree the PR run checked; other branch
pushes do not run. A PR checks the latest merge result of the current base and head;
a newer PR commit cancels the older run, but not on main.
The integration conditions are: the required checks of the latest PR run for the current head pass, a merge commit, and the PR head is
the SHA that got independent review (including M0) or a later SHA that adds only main merges and has the same diff.
Record in the PR the reviewed SHA and, when only main merges were added, that SHA. A missing, cancelled or skipped run,
a run on a different commit, or one with the same name from a different source is not a pass.
The evidence for the full `verify` and the scope of local checks follow the [profile](profile.md#devflowjson).

The PR body holds a public summary, review evidence with the reviewed SHA, and `Refs #<n>`. PR bodies, commits and
merge commit messages do not use keywords that close an Issue. In a PR run, the required `test (ubuntu-latest, 24)`
job fails when the PR's own commits, or its title or body as of that run, hold one (`tests/closing-keywords.cjs`,
#351); a title or body edited after the run is checked only by the next run. `devflow-state` closes the Issue after
confirming the merge. Docs-only PRs and M0 follow the same integration conditions.
Integration uses merge commits to preserve existing product commits and reviewed SHAs; squash and rebase are not used.
Do not combine this with enforced linear history.
Update a branch that has fallen behind by merging main into it.

### Server protection of main

main has one active ruleset with no bypass actors. Its rules are:

- No branch deletion and no force push.
- Through a PR: zero required approvals, conversation resolution required, merge as the only allowed merge method.
- Strict passing of the four required checks below. Their source is `.github/workflows/test.yml` from the GitHub
  Actions app (integration id `15368`).

| Required check |
|---|
| `test (ubuntu-latest, 22)` |
| `test (ubuntu-latest, 24)` |
| `test (macos-latest, 22)` |
| `test (macos-latest, 24)` |

The four checks in the table gate integration; changes to that list require a separate user instruction. The other
matrix jobs (Windows, Node 26) are advisory: record their result in the PR; their failure, cancellation or skip does
not hold integration, and a failure that reproduces is tracked separately. A solo operator uses independent review evidence recorded in the PR.
If the server protection differs from this standard, do not integrate.

The local pre-push is the integration gate for `local-merge`. In `pr-ci` the hook need not be on; only in clones where
it is on does it run as a check before branch pushes. The integration gate for `pr-ci` is the server's ruleset and PR
checks.

After the checks and records of [ship](../../skills/devflow-deploy/SKILL.md#ship), just before integration, read base, head, rules and checks
again, and merge with the reviewed head as the expected head (`gh pr merge --match-head-commit <sha>`), so a push
after the checks cannot slip in. If the branch is behind, merge main ([review](orchestration.md#review)). After the merge, confirm the actual main
SHA and main CI before completing and cleaning up.

### Protect open PRs from indirect merges

When the operator requires an open PR to stay untouched, refresh the candidate's and every protected PR's base and head
(same repository and base branch) right before marking ready or merging, fetch the exact commits into a complete
checkout, and run `node bin/devflow-state merge-impact <base-sha> <candidate-sha> <protected-sha> [...]` with full IDs.
`included` (reachable from the candidate, absent from the base) and `overlap` (shares commits with the candidate
outside the base) block; `already-present` and `separate` add no protected commit. A protected head that cannot be
verified, a missing object, a shallow clone or a Git error holds. The command compares ancestry, so compare diffs when
cherry-picks or squashes matter. Repeat when these refs change or their freshness is uncertain; `--match-head-commit` guards only the candidate head, so
hold or keep the candidate in draft if the others could move before an automated merge. Normal CI and review still
apply; confirm protected PRs and main afterwards.

### Reverting the self-integration policy

The revert goes through a PR that passes the current gate; do not turn server protection off first. Keep the previous
setting values and run evidence in the task records. The PR covers only devflow's own policy: it aligns the
devflow-specific wording (`.devflow.json`, AGENTS.md, this section, the ship reference, current decisions), keeps the
per-method rules other `pr-ci` projects use, and keeps the ruleset and the `pull_request` trigger. Record `되돌림 중:
ruleset 해제 대기` in the Issue and ledger and integrate nothing until the ruleset is removed with separate user
approval; then clear the wait and align the spec. Remove the trigger only in a later increment.

## Version, distribution and release

The [release spec](release.md) owns the version policy, distribution and the release and rollback procedure.
