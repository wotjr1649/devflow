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
| `docs/changes/<id>/` | `intent.md`, `spec.md`, `plan.md` and nothing else |
| `docs/research/` | sourced external facts |
| `docs/incidents/<date>-<slug>.md` | incident reviews |
| `docs/development.md` | building, testing and releasing the project |
| `artifacts/` (untracked) | private evidence, `artifacts/handoff/<id>.json` |
| `.work/` (untracked) | `devflow/` records, `worktrees/<id>/`, private prompts in `prompts/` |

Other public documents may sit at `docs/<topic>.md`. Paths are created when first needed. repository.md drops its
folder tree and links this section. The prompt row moves from `docs/prompts/` to `.work/prompts/`; the managed
gitignore block keeps `/docs/prompts/` and `/docs/plans/` for older records, and the card still lists old plans.

**Change IDs.** Issue work: `i<issue>-<slug>`, the slug from its branch (unchanged). Other work: `<slug>`, matching
`CHANGE_ID`, at most 80 characters, starting with a letter and not of the form `i<digits>` or `i<digits>-…`; a local
branch `<type>/<slug>` pairs with `docs/changes/<slug>/`. No sequence numbers or dates: parallel branches collide on
numbers, and the Issue number is already unique. Existing `i<n>-<slug>` folders comply; other names stay readable and
get an advisory.

**Status locations.** documents.md states, in these words: "A change folder holds no status file." Progress and next
action go to the Issue state block, or for local work to the untracked, overwritten `.work/devflow/<id>.md`. Approvals
go to the assignment record or the Issue checkpoint, evidence to `artifacts/handoff/<id>.json`, history to Git and
checkpoints, and the closing summary to the PR body (Git-free: the report to the user). The handoff row and the
re-baseline steps lose every permissive phrase ("keep there only an overwritten status", "status of at most 15 lines",
"15-line status", "short status").

## Templates (`skills/devflow/assets/`)

Generic English headings with one placeholder line each, no links, each under 2,000 characters. They carry the fields
the Design reference requires; the reference keeps its list unchanged and adds only `Templates: ../assets/.`
(design.md is at 357 of 450 tokens). `assets/` is read only when a document starts, so it is outside the token caps.

- `intent.md`: Problem; Outcome; Affected users and systems; Constraints; Decisions; Open questions; Acceptance
  criteria (`- [ ]` lines); Scope, exclusions, dependencies and permissions.
- `spec.md`: Goal (links the intent); Rules; Acceptance criteria and assertions (criterion, test, input, expected);
  Contracts changed; Preservation.
- `plan.md`: Goal (links the spec); Files and order (tasks, files, per-task interfaces); Git (base, branch, worktree, or
  "Git-free"); Inputs and conditions (execution inputs and conditions; Git-free: the REVIEW.md sha256 when present);
  Commands and expected assertions; CI; Risks; Dependencies; Evidence links; Decided; Rejected alternatives. Its last
  line: "Results go to the checkpoint or the evidence record, never here."
- `REVIEW.md`: repository.md's REVIEW block, moved: Review instructions; Passes; What Important means here; Nits; Do
  not report. repository.md keeps the prose and links the template.

## Layout advisories (one read-only helper, `layoutAdvisories`)

Reads directory entries of the root, `docs/`, `docs/specs/`, `docs/changes/` and the current change folder, at most 64
entries each, by lstat without following links; a linked or non-local folder is skipped. Reads `AGENTS.md` with
`boundedRead` (at most 1 MiB). No Git, network or write. Names compare case-insensitively.

**Shown names.** A path is shown only when every component passes `SHOWN_NAME`, as on the Issue card's Change and
Private lines; other entries are counted as "N entries with names not shown". Names are filtered before any list is cut
or clipped. Each item shows at most 8 paths, then "and N more", and "(first 64 entries examined)" when cut.

**Shipped text.** Advisory and hint text names only adopter folders (`docs/design/`, `docs/specs/`, `docs/changes/`,
`docs/incidents/`, `.work/devflow/`, `artifacts/`) and change-document file names, never a `docs/*.md` path, so
tests/links.test.js needs no change.

Items:

1. `No AGENTS.md: project facts, commands, boundaries and a "## Language" section go there.` or `AGENTS.md has no
   "## Language" section naming the language of committed documents.` An unsafe AGENTS.md is not read and gives
   `AGENTS.md is not a plain file of at most 1 MiB; not read.`
2. `Outside the layout: <entry> (<target>), …`. Root `spec/`, `specs/`, `SPEC.md`, `SPECS.md` and `docs/spec/` go to
   `docs/specs/`; root or docs `adr/`, `adrs/`, `decisions/` to `docs/design/`; root `changes/` and `docs/change/` to
   `docs/changes/`; root `incidents/`, `docs/incident/`, `docs/postmortems/` to `docs/incidents/`.
3. `docs/specs/ holds subfolders: …; keep one flat file per contract.`
4. `Not a change ID under docs/changes/: …; use i<issue>-<slug> for Issue work, <slug> otherwise.`
5. `Not a change document: <paths>. A change folder holds only intent.md, spec.md and plan.md; progress goes to the
   Issue state block or .work/devflow/, approvals to the assignment record, evidence to artifacts/, history to Git and
   checkpoints, and the closing summary to the PR.` Any other file or subfolder counts, whatever its length. This
   replaces the 15-line advisory; the 5,000-token document advisory stays.
6. change-check only: `No .devflow.json: run devflow-state init, which writes it only when absent.`

change-check adds these to `advisories` on ready results only; holds, exit codes and other fields are unchanged.

## Profile and init (new docs/specs/profile.md)

profile.md takes repository.md's `.devflow.json` section whole (pr-ci and local-merge text included). `integration` and
`verify` are required; `branch` is optional (readers already use only `verify` and the fixed branch pattern).

`devflow-state init [--integration <method>] [--verify <command>]` runs no model and no network.

- **Root.** The Git top level; Git-free by the positive evidence below: the current directory; any other Git failure or
  a non-local root: `refused`, exit 1.
- **Existing file.** A regular `.devflow.json`: `unchanged: .devflow.json exists`, exit 0, flags ignored, nothing read
  or written. Any other entry there: `refused: .devflow.json exists and is not a regular file`, exit 1.
- **Reads.** Content inputs go through `boundedRead` (a regular file of at most 1 MiB, never through a link, refused
  when changed while read). Marker files are checked by lstat only and never opened. `.github`, `.github/workflows` and
  `.githooks` must be plain local directories by lstat; an absent one is skipped. A candidate input that exists but
  cannot be read safely (non-regular, linked, oversized, malformed JSON, changed while read, a parent folder that is not
  a plain directory) makes its key undecided, naming the path and the reason.
- **Decision table.**

| Key | Input | Result |
|---|---|---|
| integration | origin matches `GITHUB_ORIGIN` and a workflow file matches `\bpull_request(_target)?\b` | `pr-ci` |
| integration | else `.githooks/pre-push` is a regular file (marker) | `local-merge` |
| integration | else | `push-on-request` |
| verify | `package.json` `scripts.test`, a string not empty, whitespace or npm's "no test specified" | `<pm> test` |
| pm | `packageManager` `<name>@<version>` with npm, pnpm, yarn or bun | that name; any other name: undecided |
| pm | else markers `package-lock.json`, `npm-shrinkwrap.json` (npm); `pnpm-lock.yaml` (pnpm) | one kind: it |
| pm | `yarn.lock` (yarn); `bun.lock`, `bun.lockb` (bun) | none: npm; several kinds: undecided |
| verify | the first present of `GNUmakefile`, `makefile`, `Makefile` has `^check\s*:` | `make check` |
| verify | else that file with `^test\s*:` | `make test` |
| verify | marker `Cargo.toml` | `cargo test` |
| verify | marker `go.mod` | `go test ./...` |
| verify | marker `pytest.ini`; `[tool.pytest` in `pyproject.toml` | `python -m pytest`, counted once |
| verify | `[pytest]` in `tox.ini`; `[tool:pytest]` in `setup.cfg` | `python -m pytest`, counted once |

Workflow files are the `*.yml` and `*.yaml` entries of `.github/workflows`, sorted by name; the first 64 are read, and
the source line says "first 64 of N" when there are more. Candidates are deduplicated by command; exactly one distinct
command decides. None or several: `undecided verify: <candidates or reasons>; rerun with --verify "<command>"`. A flag
overrides its key and skips that key's detection reads (`--integration` also skips the origin query).
`--integration` takes the three methods; `--verify` one line of at most 500 characters without control characters;
anything else is the usage error, exit 2.

- **Write.** Any undecided key: `nothing written`, exit 1. Otherwise `{"integration","verify"}` (2-space JSON, LF)
  through `writeNewFile` (`wx`), so a racing file is never overwritten. Output: `wrote .devflow.json`, one line per
  value with its source, `warn gitignore: /.work/devflow/ is not ignored; add the devflow managed block` when `git
  check-ignore -q .work/devflow/change.json` exits 1, and `next: review the values, confirm CI runs verify for pr-ci,
  then commit .devflow.json`. No other file is written.
- **Subprocesses.** At most `git rev-parse --show-toplevel`, `git remote get-url origin` and `git check-ignore`; no gh.

## Run-time tracking and the local card

Run-time tracking changes only what the SessionStart card shows, and the hint. Issue commands, the ledger, Stop
continuation and pause keep their current rules, including binding by branch with or without a GitHub origin.

The Issue card (issues.md) applies, unchanged, with `.devflow.json`, Git, a GitHub origin and a `<type>/<n>-<slug>`
branch. Today's no-origin and no-Issue-number cards run `repoContext` (its git queries), add the legacy-ledger warning
when a linked worktree holds an old ledger for the branch Issue, and stop with the reason; they call no gh and read no
ledger content or session records. The local card keeps exactly that and, outside a task worktree, adds before the
skill hint: `Change: docs/changes/<id>/: …` (from the assignment record, else from a branch slug that is a local change
ID with a plain local folder, files shown as on the Issue card); `Assignment: <the hook's startup or recheck cue>` when
an assignment exists; `Layout (advisory): <items joined, at most 300 characters>`. Over budget the Layout line becomes
`Layout (advisory): <n> notes` before the Change line shortens. `Tool:` stays last. The task-worktree card is unchanged.

**Git-free.** Only on positive evidence, the rule change-check uses: `git rev-parse --show-toplevel` at the profile root
fails with "not a git repository", or git is not installed and `noGitRepositoryOnDisk` finds no repository marker. The
card is then the first line `[devflow] ? · (no Git) · HEAD ?`, `No Git repository; no Issue state shown.`, the lines
above and `Tool:`. Any other Git failure (EPERM, timeout, broken metadata, an unexplained exit) keeps today's failure
line with no Tool. The root is the nearest ancestor with `.devflow.json`, stopping at Git; `devflowRoot` moves from the
hook to `hooks/local-state.js` so the `card` command finds it the same way.

## SessionStart hint

Only on SessionStart `startup`, only when no `.devflow.json` is found (stopping at Git) and `.work/devflow` is a plain
local directory by lstat at the nearest Git boundary, or without one at the nearest ancestor holding it, the hook prints
one line, after the assignment cue when there is one: `[devflow] This folder has devflow records (.work/devflow/) but
no .devflow.json; to adopt devflow, run node "<bin>" init, which writes only .devflow.json.` A path `toolCommand` cannot
quote reads `run devflow-state init from the installed plugin`. The hint path writes nothing and starts no process.

## Hook writes

Hooks write no repository content and never the profile. Their existing runtime writes (the `CLAUDE_ENV_FILE` append,
ledger continuation and pause updates, session records) are unchanged.
