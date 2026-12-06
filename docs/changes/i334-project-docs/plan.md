# Issue #334: a standard project layout, no committed status, and a profile in every adopting repository

Base: main at 2e106e6 (0.11.0 plus #323 to #326 and #331).

## Goal

Give adopting repositories one layout and one change-ID rule, owned by documents.md, with intent, spec, plan and
REVIEW templates in the skill and advisory checks. Remove the committed status file. Make `.devflow.json` the file of
every adopting repository: a deterministic `devflow-state init` writes it, Issue tracking is decided at run time, and
hooks write no repository file. devflow's own repository uses the standard names.

## Spec

### Project layout (documents.md, new section "Project layout")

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

**Status locations.** No committed status file. Progress and next action: the Issue state block, or for local work the
untracked, overwritten `.work/devflow/<id>.md`. Approvals: the assignment record or the Issue checkpoint. Evidence:
`artifacts/handoff/<id>.json`. History: Git and checkpoints. Closing summary: the PR body (Git-free: the report to the
user). documents.md's handoff row and assigned-changes.md's re-baseline steps say this; no sentence keeps the 15-line
status.

**Templates.** `skills/devflow/assets/{intent,spec,plan,REVIEW}.md`, generic English headings with one placeholder line
each, no links, each under 2,000 characters. intent.md has the Issue template's seven sections in English; spec.md and
plan.md follow this plan's sections; REVIEW.md is repository.md's REVIEW block, moved there. `assets/` is read only
when a document starts, so it is outside the token caps. The Design reference names `../assets/` in place of its
inline list of document contents, so it shrinks.

### Layout advisories (one read-only helper, `layoutAdvisories`)

Reads directory entries of the root, `docs/`, `docs/specs/`, `docs/changes/` and the current change folder, at most
64 entries each, by lstat without following links; a linked or non-local folder is skipped. Reads `AGENTS.md` as a
regular file of at most 1 MiB. No Git, network or write. Names compare case-insensitively. Each item lists at most 8
paths, then "and N more", and adds "(first 64 entries examined)" when cut. Items:

1. `No AGENTS.md: …` or `AGENTS.md has no "## Language" section naming the language of committed documents.`
2. `Outside the layout: <path> (<target>), …`. Root `spec/`, `specs/`, `SPEC.md`, `SPECS.md` and `docs/spec/` go to
   `docs/specs/`; root or docs `adr/`, `adrs/`, `decisions/` to `docs/design/current-decisions.md`; root `changes/`
   and `docs/change/` to `docs/changes/`; root `incidents/`, `docs/incident/`, `docs/postmortems/` to `docs/incidents/`.
3. `docs/specs/ holds subfolders: …; keep one flat <topic>.md per contract.`
4. `Not a change ID under docs/changes/: …; use i<issue>-<slug> for Issue work, <slug> otherwise.`
5. `Not a change document: <paths>. A change folder holds only intent.md, spec.md and plan.md; progress goes to the
   Issue state block or .work/devflow/<id>.md, approvals to the assignment record, evidence to artifacts/, history to
   Git and checkpoints, and the closing summary to the PR.` Any other file or subfolder counts, whatever its length.
   This replaces the 15-line advisory; the 5,000-token document advisory stays.
6. change-check only: `No .devflow.json: run devflow-state init, which writes it only when absent.`

change-check adds these to `advisories` on ready results only; holds, exit codes and other fields are unchanged.

### Profile, init and run-time tracking (new docs/specs/profile.md)

profile.md takes repository.md's `.devflow.json` section whole (pr-ci and local-merge text included) and adds:

- **Keys.** `integration` and `verify` are required; `branch` is optional. Readers already read only `verify`
  (pre-push, CI) and the fixed branch pattern.
- **init.** `devflow-state init [--integration <method>] [--verify <command>]`, no model, offline. Root: the Git top
  level; Git-free (`not a git repository`, or no git and no repository marker, as change-check decides): the current
  directory; any other Git failure or a non-local root: `refused`, exit 1.
  - An existing `.devflow.json` (any type): `unchanged: .devflow.json exists`, exit 0, flags ignored, no write; a
    non-regular entry adds `refused` and exits 1.
  - integration: `pr-ci` when origin matches `GITHUB_ORIGIN` and a `.github/workflows/*.y{a,}ml` file (first 64,
    regular, at most 1 MiB) matches `\bpull_request(_target)?\b`; else `local-merge` when `.githooks/pre-push` is a
    regular file; else `push-on-request`.
  - verify candidates from root files: `package.json` with a `scripts.test` that is not npm's "no test specified" gives
    `<pm> test` (pm from `packageManager`, else the single lockfile kind, else npm; several kinds: undecided);
    a Makefile with `check:` gives `make check`, else with `test:` `make test`; `Cargo.toml` `cargo test`; `go.mod`
    `go test ./...`; `pytest.ini`, `[tool.pytest` in `pyproject.toml` or `[pytest]`/`[tool:pytest]` in `tox.ini` or
    `setup.cfg` `python -m pytest`. Exactly one candidate decides; none or several: `undecided verify: …` listing
    them and `rerun with --verify "<command>"`, `nothing written`, exit 1.
  - Flags override detection; `--integration` takes the three methods, `--verify` one line of at most 500 characters
    without control characters; anything else is the usage error, exit 2.
  - Writes `{"integration","verify"}` (2-space JSON, LF) with `writeNewFile` (`wx`), so a racing file is never
    overwritten. Prints `wrote .devflow.json`, one line per value with its source, `warn gitignore: /.work/devflow/
    is not ignored; add the devflow managed block` when `git check-ignore -q .work/devflow/change.json` exits 1, and
    `next: review the values, confirm CI runs verify for pr-ci, then commit .devflow.json`. Writes no other file.
  - Subprocesses: only `git rev-parse --show-toplevel`, `git remote get-url origin`, `git check-ignore`; no gh.
- **Run-time tracking.** The Issue card (issues.md) applies, unchanged, when the root has `.devflow.json`, Git, a GitHub
  origin and a `<type>/<n>-<slug>` branch outside a task worktree. Otherwise the card is local, with no gh call and no
  ledger read: the first line (Git-free: `[devflow] ? · (no Git) · HEAD ?`); the existing reason line
  (`No GitHub origin`, `Branch name has no Issue number (…)`, new `No Git repository`) ending `; no Issue state
  shown.`; `Change: docs/changes/<id>/: …` from the assignment record, else from a local branch slug whose folder is a
  plain local folder; `Assignment: <the hook's startup or recheck cue>` when an assignment exists; `Layout (advisory):
  <items joined, at most 300 characters>`; the skill hint; `Tool:` last. The task-worktree card is unchanged. Over
  budget, the Layout line becomes `Layout (advisory): <n> notes` before the Change line shortens. Issue commands keep
  their current refusals; Stop and pause find no Issue ledger and start no Git (#259).
- `devflowRoot` moves from the hook to `hooks/local-state.js` so the `card` command finds a Git-free root the same way.

### SessionStart hint

Only on SessionStart `startup`, only when no `.devflow.json` is found (stopping at Git) and `.work/devflow` is a real
local directory at the nearest Git boundary, or without one at the nearest ancestor holding it, the hook prints one
line, after the assignment cue when there is one: `[devflow] This folder has devflow records (.work/devflow/) but no
.devflow.json; to adopt devflow, run node "<bin>" init, which writes only .devflow.json.` An unquotable path reads
`run devflow-state init from the installed plugin`. No subprocess, no write; other events and sources print no hint.

### Acceptance criteria and their assertions

Each item: test file and name; input; expected.

- **1a** skills.test.js `documents.md alone defines the project layout and README follows it (#334)`. documents.md,
  repository.md, README. The layout table lists every path above; repository.md has no `docs/` tree; README's adoption
  section links `documents.md#project-layout` and names `init`.
- **1b** same file, `devflow ships intent, spec, plan and REVIEW templates in assets/ (#334)`. `skills/devflow`.
  Entries `SKILL.md`, `assets`, `references` (the existing two-entry assertion changes); assets are exactly the
  four, each under 2,000 characters, opening with `# ` and linking nothing; intent.md has the seven sections;
  design.md names `../assets/`; repository.md links `assets/REVIEW.md`.
- **1c** plugin-package.test.js, the existing package list. The built package includes `skills/devflow/assets/plan.md`.
- **2a** devflow-change-check.test.js `a ready result advises on layout deviations without changing holds (#334)`.
  A fixture without `## Language`, with `docs/adr/`, `docs/specs/api/`, `docs/changes/001-x/`, `docs/changes/i3/`
  and no profile; then 70 change entries, a 2 MiB AGENTS.md and a linked `docs/specs`. Ready, exit 0, items 1 to 4
  and 6; the cut says 64 entries; the large file is not read; the link is skipped; the same fixture without approvals
  holds with the output it gave before.
- **2b** same file, the #311 test narrowed. `status.md` of 3 lines and `notes/`; `Spec.md` on case-insensitive
  systems. Item 5 names both whatever their length; `Spec.md` is the spec there; no "15 lines" text remains.
- **2c** devflow-state.test.js `the layout helper reports nothing for devflow's own checkout (#334)`. The repository
  root. `[]`.
- **3** skills.test.js `no rule allows or requires a committed status file (#334)`. Specs, design, skill, README,
  AGENTS.md. No "status file", "15-line status" or "short status"; the handoff row names `.work/devflow/<id>.md`, the
  assignment record and the PR.
- **4a** devflow-state.test.js `init writes detected values only when .devflow.json is absent (#334)`. Inputs and
  results: pnpm lockfile, test script, GitHub origin and PR workflow give `pr-ci` and `pnpm test` with sources; an
  existing profile, with flags, stays byte-identical, exit 0; package.json plus Cargo.toml exits 1 with no file, then
  `--verify` writes; a pre-push hook alone gives `local-merge`; nothing gives `push-on-request` and undecided verify;
  npm's default script is no candidate; bad flags exit 2; a profile directory exits 1 without a write; a Git-free
  folder is written in cwd; an unignored `.work` adds the warn line and leaves `.gitignore` unchanged. Recorded calls
  are only the three git commands.
- **4b** same file, `the card decides Issue tracking at run time and a local card makes no Issue lookup (#334)`.
  `feat/7-x` with origin; `feat/search-v2` with `docs/changes/search-v2/`; the same with an assignment; `feat/7-x`
  without origin; 64 layout notes. The Issue card as before; local cards make no gh call, show Change, Assignment and
  Layout lines with Tool last, and stay under 1,000 tokens with the Layout line counted down.
- **4c** devflow-hook.test.js `configured Git-free startup shows a local card with the Tool line (#334)`, replacing
  `configured non-Git startup supplies no Tool and holds tracked actions`. Root and `sub`; a nested `.git` without a
  profile. `No Git repository` with Tool last; nested: `''` and no calls.
- **4d** same file, `SessionStart hints init only where .work/devflow exists and writes no file (#334)`. No profile,
  with `.work/devflow` as a directory, a file or a link; with an assignment; every source and event. The hint only on
  `startup` with a real directory, after the cue, with no `Tool:` line; the directory listing unchanged; no
  subprocess.
- **5** CI `test` matrix and the PR review record. Exit 0 on every job; the review names the head SHA with no open
  finding.

### Contracts changed

- documents.md: the Project layout section, change IDs, templates note in Skill references, the handoff and prompt rows,
  Naming's change-folder line.
- profile.md (new): the moved `.devflow.json` section, init, run-time tracking, the local card, the hint.
- repository.md: the tree and the `.devflow.json` section become links; the REVIEW block moves to the template;
  the AGENTS.md format gains `## Language`.
- issues.md: the card's first bullet links the local card; the `sub-issue` "API sources" sentence moves to the
  authority entry of current-decisions.md, so the file does not grow.
- assigned-changes.md: re-baseline steps and the advisory paragraph lose the status; outgrown means extra files.
- hooks.md: the SessionStart row adds the hint and that hooks write no repository file.
- current-decisions.md: new topic "Project layout and profile"; Change documents' advisory paragraph; links.
- overview.md, host-facts.md (the Setup hook fires only with `--init`, `--init-only` or `--maintenance`, with its
  source), AGENTS.md, README, Design reference.

### Preservation (must not change)

- The Issue card, Issue commands, ledger, Stop, pause and SessionEnd behave as before.
- change-check holds, approvals, audit binding, evidence and exit codes; only `advisories` content changes.
- No hook writes a file; no new hook event; `init` never replaces an existing entry.
- Existing `.devflow.json` files work as before; `branch` stays accepted.
- Token caps hold; SKILL.md is unchanged; issues.md and AGENTS.md do not grow; every spec stays under 5,000 tokens.

## Plan

### Files and order

1. **Task 1, code and tests.** `hooks/local-state.js` (`devflowRoot`, local change-ID check); `bin/devflow-state`
   (`layoutAdvisories`, `changeAdvisories` item 5, the local card, `init`, usage); `hooks/devflow-hook.js` (shared
   `devflowRoot`, source to the card, the hint). Tests 2a to 2c and 4a to 4d; the change-check `fixture()` gains a
   conforming AGENTS.md and profile so existing expectations hold.
2. **Task 2, templates and skill.** `skills/devflow/assets/*`, `references/design.md`; skills.test.js (1a, 1b, 3),
   plugin-package.test.js (1c); then the token budget.
3. **Task 3, documents and renames.** The files under Contracts changed; `git mv docs/local-development.md
   docs/development.md` and its links in AGENTS.md, README, current-decisions, host-facts, ledger, release and
   repository; `docs/policies.md` stays, since both manifests pin its URL.

### Commands

- `node --test --test-timeout=120000 tests/*.test.js`: exit 0.
- `npm ci --prefix tests --include=dev --ignore-scripts`, then `node tests/devflow-token-budget.cjs`: exit 0.
- `git grep -n -i -E "status file|15-line status|short status" -- docs/specs docs/design skills README.md AGENTS.md`:
  no match.
- `git grep -n local-development -- . ":!docs/changes"`: no match.
- `node bin/devflow-state init` at the root: `unchanged: .devflow.json exists`, exit 0.
- `node bin/devflow-state doctor`: no fail line.

### CI expectations

The required `test` jobs pass on the PR's merge result, and the push run on main passes.

### Risks

- **Codex re-trust.** Its trust hash covers every plugin file, so the release asks again; release notes say so.
- **Wrong detection.** init names each value's source, runs nothing and asks for review before commit.
- **Tool line in local cards.** Assigned sessions in a profiled repository now see the installed path; host
  permissions still govern, and the assignment cue stays.
- **Advisory noise.** Adopters see notes on their next ready check; nothing holds.
- **Budgets.** issues.md is at 4,994 tokens; the moved sentence pays for the new one, and the size test guards it.

### Dependencies and conditions

- #331 merged at base; #332 and #333 touch other text. Trigger evals are unaffected; the start-card fixture's card stays
  valid because its lines are unchanged. The owner reruns behavior cases whose cards change: configured Git-free and
  local-branch starts.

## Decided before planning (owner)

- A standard layout with templates and change-check advisories, never holds.
- Committed status is abolished.
- `.devflow.json` in every adopting repository, written by `init`; tracking decided at run time; hooks never write it.

## Rejected alternatives

- **A stored tracking switch.** It duplicates what the branch and origin say and goes stale.
- **The Setup hook or SessionStart writing the file.** Setup fires only with `--init` flags; a hook writing in every
  project surprises users and breaks the hooks' no-write boundary.
- **Templates in references/ or devflow's docs.** They would count toward the caps or be absent from the plugin.
- **Parsing CI YAML for verify.** There is no YAML parser, and a heuristic run step is not deterministic.
- **Renaming docs/policies.md.** Its pinned manifest URLs make that a release change.
- **Numbered or dated local IDs.** They collide across parallel branches.
- **Scanning every change folder for status files.** Unbounded; the current change is checked.
