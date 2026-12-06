# Profile contract

This spec owns the machine profile `.devflow.json`, `devflow-state init`, how the SessionStart card decides Issue
tracking at run time, and the hint that points to `init`. [Documents](documents.md#project-layout) owns the layout,
[repository](repository.md) the ignore rules and integration standard, and [hooks](hooks.md) the hook contract.

Contents: [.devflow.json](#devflowjson) · [init](#init) ·
[Run-time tracking and the local card](#run-time-tracking-and-the-local-card) · [SessionStart hint](#sessionstart-hint)

## .devflow.json

It holds only machine values and no authority. The resume card, unattended continuation and session-release hooks work
only in a repository that has this file.

```json
{
  "integration": "pr-ci",
  "branch": "{type}/{issue}-{slug}",
  "verify": "<one-line full check command>"
}
```

- `integration` (required): one of `pr-ci`, `local-merge`, `push-on-request`. It sets the integration method.
- `branch` (optional): records the project's branch naming convention for people and agents. The CLI uses a fixed Issue lookup
  pattern: `<type>/<issue>-<slug>` (for example `feat/42-export`). Changing the profile value does not change that
  parser. Use the fixed pattern for Issue cards and writes.
- `verify` (required): the one-line full check command that is the integration gate. Ship and pre-push run it locally in
  `local-merge`, CI runs it in `pr-ci`, and ship runs it locally in `push-on-request`.

Other keys are ignored. There is no test lock. Review looks at test changes
([why](../design/current-decisions.md#instructions-and-protections)). How hooks read input, decide the session-release path and where
they fall short follows [hooks](hooks.md).

In a `local-merge` repository the tracked `.githooks/pre-push` runs `verify` on a clean HEAD push and blocks the push if
it fails. A tracked file flagged assume-unchanged or skip-worktree also blocks it, since status hides its changes from
the clean check; so does a sparse checkout, whose files outside the cone carry skip-worktree. Deletion-only pushes skip
it, and `verify` runs without the repository-selecting environment Git passed. This gate replaces the check record at
integration. Turning it on (`git config core.hooksPath .githooks`, per clone) happens on the owner's instruction; in a
clone with the hook off, write a check line in the integration commit. devflow's own standard follows [Integration and
CI](repository.md#integration-and-ci).

In a `pr-ci` repository the evidence for the full `verify` that is the integration gate is CI that actually checked the
same revision. The project's `verify` step must succeed on HEAD for a branch push and on the latest merge result for a
PR; how to confirm this follows the [integration](../../skills/devflow/references/deploy.md#ship) part of the devflow Deploy reference. Locally, run only checks that exercise the
change and the behavior it affects (tests of the touched paths and their callers). When there is no basis for narrowing
the scope (changes to shared code, configuration or test tooling), run the full `verify` locally then and there. When CI
does not run `verify` or its result cannot be confirmed, run the full `verify` locally and wait for required CI
separately. CI success does not replace per-criterion run evidence or independent review.

## init

`devflow-state init [--integration <method>] [--verify <command>]` runs no model and no network. Every path it prints is
relative to the current directory.

- **Root.** The Git top level. Git-free by the positive evidence below: the current directory only. An ancestor
  `.devflow.json` entry (found by `devflowRoot`) falls under the existing-entry rule. Otherwise init writes in the
  current directory; when that directory has no `.work/devflow` but an ancestor has a plain one, it adds `note:
  <rel>/.work/devflow/ holds devflow records; this profile applies to this folder`, with `<rel>` the up-path (`..`,
  `../..`). Any other Git failure or a non-local root: `refused`, exit 1.
- **Existing file.** A `.devflow.json` entry at the root or, Git-free, at an ancestor: a regular file gives `unchanged:
  <path> exists`, exit 0, flags ignored, nothing read or written; any other type (directory, link, FIFO) gives `refused:
  <path> exists and is not a regular file`, exit 1.
- **Reads.** Content inputs go through `boundedRead`: type, identity and size are checked before reading, and the bytes
  are capped at 1 MiB; links are not followed. Marker files are checked by lstat only and never opened. `.github`,
  `.github/workflows` and `.githooks` must be plain local directories by lstat; an absent one is skipped. A candidate
  input that exists but cannot be read safely (non-regular, linked, oversized, malformed JSON, a parent folder that is
  not a plain directory) makes its key undecided, naming the path and the reason. A same-user change racing init can
  still yield a value from mixed content; same-user races are outside the threat model, as for delegation-check, so init
  prints each value's source, asks for review before commit and runs nothing it detects.
- **Printed names.** A printed path (a workflow source, an undecided input) passes `SHOWN_NAME` per component; otherwise
  it reads "an input with a name not shown".
- **Decision table.**

| Key | Input | Result |
|---|---|---|
| integration | origin matches `GITHUB_ORIGIN` and a workflow file is PR evidence (below) | `pr-ci` |
| integration | else a workflow file has an unsupported `on:` value | undecided |
| integration | else `.githooks/pre-push` is a regular file (marker) | `local-merge` |
| integration | else | `push-on-request` |
| verify | `package.json` `scripts.test`, non-blank and not npm's "no test specified" | `<pm> run test` |
| pm | key `packageManager` present: a string matching `^(npm|pnpm|yarn|bun)@[0-9][^\s]*$` | that name |
| pm | key present with any other value | undecided |
| pm | key absent: markers `package-lock.json`, `npm-shrinkwrap.json` (npm); `pnpm-lock.yaml` (pnpm) | one kind: it |
| pm | `yarn.lock` (yarn); `bun.lock`, `bun.lockb` (bun) | none: npm; several kinds: undecided |
| verify | the first present of `GNUmakefile`, `makefile`, `Makefile` has `^check\s*:(?!:?:?=)` | `make check` |
| verify | else that file has `^test\s*:(?!:?:?=)` (both multiline) | `make test` |
| verify | marker `Cargo.toml` | `cargo test` |
| verify | marker `go.mod` | `go test ./...` |
| verify | marker `pytest.ini`, `.pytest.ini`, `pytest.toml` or `.pytest.toml` | pytest, counted once |
| verify | `pyproject.toml` line exactly `[tool.pytest]` or `[tool.pytest.ini_options]` | pytest, counted once |
| verify | `tox.ini` line `[pytest]`; `setup.cfg` line `[tool:pytest]` | pytest, counted once |
| pytest | marker `uv.lock`; marker `poetry.lock`; both | `uv run pytest`; `poetry run pytest`; undecided |
| pytest | neither lockfile | `python -m pytest` |

`<pm> run test` runs the script for all four managers (`bun test` would start Bun's built-in runner instead). The make
patterns skip GNU make assignments (`:=`, `::=`, `:::=`).

**Workflow events.** Only event names directly under the top-level `on:` key count; nested configuration never does. A
workflow file is read as lines after removing comment lines (first non-space character `#`) and trailing comments (a
space, then `#` to the end of the line). The key line is `on:`, `"on":` or `'on':` at column 0; a file without one is no
evidence.

- **Inline value.** A plain or quoted scalar is one event. A flow sequence closed on the same line with no nested
  brackets (`[a, "b"]`) gives its items, trimmed and unquoted. Any other inline value (a flow mapping `{…}`, an unclosed
  or nested `[`, an anchor, alias or tag) is unsupported.
- **Block value.** With an empty inline value, the first non-blank line after `on:` sets the event indentation, which
  must be more than column 0; none, or a first line at column 0 (an indentless `- push` list), makes the value
  unsupported. Lines at exactly that indentation are events: `- <event>` or `<event>:`, the event optionally quoted.
  Deeper lines are ignored. The block ends at the next non-blank line at column 0; a line indented less than the event
  indentation but more than 0 makes the value unsupported.
- **Decision.** A file is PR evidence when one of its events equals `pull_request`. Over all files: any PR evidence
  gives `pr-ci`; else any unsupported `on:` value makes integration undecided (`<a workflow file> has an on: value init
  cannot read; rerun with --integration`); else the table falls through to `local-merge` and `push-on-request`.

Workflows are read only when the origin matches. init opens `.github/workflows` with opendir and reads at most 256
entries; a 257th makes integration undecided (`more than 256 entries in .github/workflows; rerun with --integration`).
Otherwise it sorts the names and considers only entries ending in `.yml` or `.yaml`; other entries are ignored. Such an
entry whose name fails `SHOWN_NAME` is not opened and makes integration undecided, reported as "an input with a name not
shown"; every other one must be a regular file and is read.

`packageManager` is present when the key exists; its value is not trimmed, and any other value (wrong type, empty,
`pnpm@`, `pnpm@not-a-version`, ` pnpm@9`, another manager) gives `packageManager is not <name>@<version> for npm, pnpm,
yarn or bun`.

Candidates are deduplicated by command; exactly one distinct command decides. None or several: `undecided verify:
<candidates or reasons>; rerun with --verify "<command>"`. A flag overrides its key and skips that key's detection reads
(`--integration` also skips the origin query). `--integration` takes the three methods; `--verify` one line of at most
500 characters without control characters; anything else is the usage error, exit 2.

- **Write.** Any undecided key: `nothing written`, exit 1. Otherwise `{"integration","verify"}` (2-space JSON, LF)
  through `writeNewFile` (`wx`), so a racing file is never overwritten. Output: `wrote <path>`, one line per value with
  its source, the gitignore line below, and last `next: ask the user to review these values before committing
  .devflow.json; for pr-ci, CI must run verify.` No other file is written.
- **Gitignore.** In Git, one `git check-ignore` (without `-q`, its working directory the root) on
  `.work/devflow/change.json`, `.work/prompts/p.md`, `.work/worktrees/w` and `artifacts/a`; the paths it does not print
  give `warn gitignore: <paths> not ignored; add /.work/ and /artifacts/ (the devflow managed block)`. An exit other
  than 0 or 1 gives `warn gitignore: not checked`. Git-free: no gitignore line.
- **Subprocesses.** At most `git rev-parse --show-toplevel`, `git remote get-url origin` and `git check-ignore`; no gh.

## Run-time tracking and the local card

Run-time tracking changes only what the SessionStart card shows, and the hint. Issue commands, the ledger, Stop
continuation and pause keep their current rules, including binding by branch with or without a GitHub origin.

The Issue card (issues.md) applies, unchanged, with `.devflow.json`, Git, a GitHub origin and a `<type>/<n>-<slug>`
branch. Today's no-origin and no-Issue-number cards run `repoContext` (its git queries), add the legacy-ledger warning
when a linked worktree holds an old ledger for the branch Issue, and stop with the reason; they call no gh and read no
ledger content or session records. The local card keeps exactly that and, outside a task worktree, adds before the skill
hint: `Change: docs/changes/<id>/: …` (from the assignment record, else from a branch slug that is a local change ID
with a plain local folder; at most 64 entries read with opendir plus one to learn whether more exist, "(first 64 entries
examined)" when cut; names as on the Issue card), and `Assignment: <the hook's startup or recheck cue>` when an
assignment exists. It shows no layout line. `Tool:` stays last. The task-worktree card is unchanged.

**Git-free.** Only on positive evidence, the rule change-check uses: `git rev-parse --show-toplevel` at the profile root
fails with "not a git repository", or git is not installed and `noGitRepositoryOnDisk` finds no repository marker. The
card is then the first line `[devflow] ? · (no Git) · HEAD ?`, `No Git repository; no Issue state shown.`, the lines
above and `Tool:`. Any other Git failure (EPERM, timeout, broken metadata, an unexplained exit) keeps today's failure
line with no Tool. The root is the nearest ancestor with `.devflow.json`, stopping at Git; `devflowRoot` moves from the
hook to `hooks/local-state.js` so the `card` command and init find it the same way.

## SessionStart hint

Only on SessionStart `startup` and only when no `.devflow.json` is found (stopping at Git). The base is the nearest Git
boundary from the canonical session directory, or without one the nearest ancestor with a `.work` entry. One helper in
`hooks/local-state.js` checks `.work` and then `.work/devflow` one component at a time with lstat: each must be a plain
local directory (not a symlink, junction or other reparse point, so its realpath equals its spelled path; not on a
network path). The first unsafe or absent component ends the lookup, and nothing below it is accessed.
`assignmentLocation` uses the same helper before it reads `change.json`: an unsafe `.work` makes that folder yield no
assignment (as its later checks conclude today), and the walk continues to outer folders as today. The hint, the
assignment lookup and the legacy-ledger check (`legacyOf`, by lstat) touch nothing below the link, which gets an old
Issue folder's refusals and exceptions ([repository](repository.md)); Stop's autonomy pre-check checks `.work` first,
and the other ledger lookups keep their current rules. change-check's results are otherwise unchanged.
Otherwise the hook prints one line, after the assignment cue when there is one: `[devflow] This folder has devflow records (.work/devflow/) but no
.devflow.json. If the user wants devflow here, node "<bin>" init writes only .devflow.json; ask before running it.`
Git-free, when the base is not the session directory, the line ends `; run it from <rel>` with the up-path form. A path
`toolCommand` cannot quote reads `devflow-state init from the installed plugin` in its place. The hint path writes
nothing, starts no process and reads no file content.
