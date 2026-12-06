# Spec for Issue #334: project layout, status locations and the profile

Base: main at 2e106e6. The [plan](plan.md) maps these rules to tests and tasks.

## Project layout (documents.md, new section "Project layout")

| Path | Holds |
|---|---|
| `AGENTS.md` | facts, commands, boundaries, and a `## Language` section naming the language of committed documents |
| `CLAUDE.md` | `@AGENTS.md` import, where Claude Code is used |
| `README.md` | what the project is, install and use |
| `REVIEW.md` | final-review passes, when the project has review rules |
| `.devflow.json` | machine profile (`docs/specs/profile.md`) |
| `docs/design/` | `overview.md`, `current-decisions.md` |
| `docs/specs/<topic>.md` | lasting contracts, one flat file per topic |
| `docs/changes/<id>/` | `intent.md`, `spec.md`, `plan.md` and images they link |
| `docs/research/` | sourced external facts |
| `docs/incidents/<date>-<slug>.md` | incident reviews |
| `docs/development.md` | building, testing and releasing the project |
| `artifacts/` (untracked) | private evidence, `artifacts/handoff/<id>.json` |
| `.work/` (untracked) | `devflow/` records, `worktrees/<id>/`, private prompts in `prompts/` |

Other public documents may sit at `docs/<topic>.md`. Paths are created when first needed. repository.md drops its folder
tree and links this section. The prompt row moves from `docs/prompts/` to `.work/prompts/`; the managed gitignore block
keeps `/docs/prompts/` and `/docs/plans/` for older records, and the card still lists old plans. README's "Keep the
project's layout" and "Keep permanent contracts in the project's existing documentation", and repository.md's "Keep the
project's layout and add only the paths it needs", give way to a link to this section and: "Existing repositories may
move files to the layout when the owner chooses; doctor and change-check name the differences." repository.md's
existing-project ignore advice becomes `/.work/` and `/artifacts/`.

**Change IDs and branches.** documents.md's Naming states both forms. Issue work: branch `<type>/<issue>-<slug>` with
`docs/changes/i<issue>-<slug>/` (unchanged). Other work: branch `<type>/<slug>` with `docs/changes/<slug>/`; the slug
matches `CHANGE_ID`, has at most 80 characters, starts with a letter (so the Issue parser never reads it as a number)
and is not of the form `i<digits>` or `i<digits>-…`. The sentence on repositories that push straight to the default
branch is scoped to Issue work. No sequence numbers or dates: parallel branches collide on numbers, and the Issue number
is already unique. Existing `i<n>-<slug>` folders comply; other names stay readable and get an advisory.

**Status locations.** documents.md states, in these words: "devflow records progress and status in no committed file; a
change folder holds no status file." Progress and next action go to the Issue state block, or for local work to the
untracked, overwritten `.work/devflow/<id>.md`. Approvals go to the assignment record or the Issue checkpoint, evidence
to `artifacts/handoff/<id>.json`, history to Git and checkpoints, and the closing summary to the PR body (Git-free: the
report to the user). The handoff row drops "existing project record" as a location. The handoff row and the re-baseline
steps lose every permissive phrase ("keep there only an overwritten status", "status of at most 15 lines", "15-line
status", "short status").

## Templates (`skills/devflow/assets/`)

Generic English headings with one placeholder line each, no links, each under 2,000 characters. They carry the fields
the Design reference requires; the reference keeps its list unchanged and adds only `Templates: ../assets/.` (design.md
is at 357 of 450 tokens). `assets/` is read only when a document starts, so it is outside the token caps.

- `intent.md`: Problem; Outcome; Affected users and systems; Constraints; Decisions; Open questions; Acceptance criteria
  (`- [ ]` lines); Scope, exclusions, dependencies and permissions.
- `spec.md`: Goal (links the intent); Rules; Acceptance criteria and assertions (criterion, test, input, expected);
  Contracts changed; Preservation.
- `plan.md`: Goal (links the spec); Files and order (tasks, files, per-task interfaces); Git (base, branch, worktree, or
  "Git-free"); Inputs and conditions (execution inputs and conditions; Git-free: the REVIEW.md sha256 when present);
  Commands and expected assertions; CI; Risks; Dependencies; Evidence links; Decided; Rejected alternatives. Its last
  line: "Results go to the checkpoint or the evidence record, never here."
- `REVIEW.md`: repository.md's REVIEW block, moved: Review instructions; Passes; What Important means here; Nits; Do not
  report. repository.md keeps the prose and links the template.

## Layout advisories (one read-only helper, `layoutAdvisories`)

Reads directory entries of the root, `docs/`, `docs/specs/`, `docs/changes/` and the current change folder with opendir,
at most 64 entries each plus one read to learn whether more exist, judged by lstat without following links; a linked or
non-local folder is skipped. Reads `AGENTS.md` with `boundedRead` (at most 1 MiB). No Git, network or write. Names
compare case-insensitively. change-check uses it on ready results, adding the items to `advisories` (holds, exit codes
and other fields unchanged), and doctor uses it for its `layout` check. The SessionStart card does not.

**Shown names.** A path is shown only when every component passes `SHOWN_NAME`, as on the Issue card's Change and
Private lines; other entries are counted as "N entries with names not shown". Names are filtered before any list is cut
or clipped. Each item shows at most 8 paths, then "and N more", and "(first 64 entries examined)" when cut.

**Shipped text.** Advisory, doctor and hint text names only adopter folders (`docs/design/`, `docs/specs/`,
`docs/changes/`, `docs/incidents/`, `.work/devflow/`, `artifacts/`) and change-document file names, never a `docs/*.md`
path, so tests/links.test.js needs no change. Text a model reads states facts and leaves the decision to the user.

Items:

1. `No AGENTS.md: project facts, commands, boundaries and a "## Language" section go there.` or `AGENTS.md has no "##
   Language" section naming the language of committed documents.` An unsafe AGENTS.md is not read and gives `AGENTS.md
   is not a plain file of at most 1 MiB; not read.`
2. `Outside the layout: <entry> (<target>), …`, for entries under `docs/` and two root files only: `docs/spec/`, root
   `SPEC.md` and `SPECS.md` go to `docs/specs/`; `docs/adr/`, `docs/adrs/`, `docs/decisions/` to `docs/design/`;
   `docs/change/` to `docs/changes/`; `docs/incident/`, `docs/postmortems/` to `docs/incidents/`. Root folders are not
   checked.
3. `docs/specs/ holds subfolders: …; keep one flat file per contract.`
4. `Not a change ID under docs/changes/: …; use i<issue>-<slug> for Issue work, <slug> otherwise.`
5. `Other text files in docs/changes/<id>/: <paths>. Its documents are intent.md, spec.md and plan.md; progress goes to
   the Issue state block or .work/devflow/, approvals to the assignment record, evidence to artifacts/, history to Git
   and checkpoints, and the closing summary to the PR.` It names every other `.md`, `.markdown` or `.txt` file at the
   top of the change folder, whatever its length; images, other files and subfolders are not named. This replaces the
   15-line advisory; the 5,000-token document advisory stays.
6. change-check only: `No .devflow.json; the user can create it with devflow-state init, which writes it only when
   absent.`

**Doctor.** A read-only `layout` check runs on the project root doctor is started in: the Git top level, else the
nearest ancestor with `.devflow.json`, else `skip layout: no project root`. The current change is the assignment's, else
the folder the branch names (`i<n>-<slug>` or `<slug>`). It prints `warn layout: <item>` per item 1 to 5, or `ok layout:
the project follows the standard layout`, and never fails.

## Profile and init (new docs/specs/profile.md)

profile.md takes repository.md's `.devflow.json` section whole (pr-ci and local-merge text included). `integration` and
`verify` are required; `branch` is optional (readers already use only `verify` and the fixed branch pattern).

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
assignment (as its later checks conclude today), the walk continues to outer folders as today, and nothing below the
link is touched anywhere in the hook. change-check's results are otherwise unchanged. Otherwise the hook prints one
line, after the assignment cue when there is one: `[devflow] This folder has devflow records (.work/devflow/) but no
.devflow.json. If the user wants devflow here, node "<bin>" init writes only .devflow.json; ask before running it.`
Git-free, when the base is not the session directory, the line ends `; run it from <rel>` with the up-path form. A path
`toolCommand` cannot quote reads `devflow-state init from the installed plugin` in its place. The hint path writes
nothing, starts no process and reads no file content.

## Hook writes

Hooks write no repository content and never the profile. Their existing runtime writes (the `CLAUDE_ENV_FILE` append,
ledger continuation and pause updates, session records) are unchanged.
