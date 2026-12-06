# Plan for Issue #334: project layout, status locations and the profile

Base: main at 2e106e6 (0.11.0 plus #323 to #326 and #331). The rules are in [spec.md](spec.md).

## Goal

Give adopting repositories one layout and one change-ID rule, owned by documents.md, with intent, spec, plan and REVIEW
templates in the skill and advisory checks. Remove the committed status file. Make `.devflow.json` the file of every
adopting repository: a deterministic `devflow-state init` writes it when the user asks, the SessionStart card decides
Issue tracking at run time, and hooks write no repository content. devflow's own repository uses the standard names.

## Acceptance criteria and their assertions

Each item: test file and name; input; expected.

- **1a** skills.test.js `documents.md alone defines the project layout and README follows it (#334)`. documents.md,
  repository.md, README. The layout table lists every path in the spec; documents.md's Naming states
  `<type>/<issue>-<slug>` with `docs/changes/i<issue>-<slug>/` and `<type>/<slug>` with `docs/changes/<slug>/`, and its
  default-branch sentence names Issue work; repository.md has no `docs/` tree and advises ignoring `/.work/` and
  `/artifacts/`; README's adoption section links `documents.md#project-layout`, names `init` and holds "Existing
  repositories may move files to the layout when the owner chooses; doctor and change-check name the differences."; no
  sentence in README or repository.md says existing repositories must move files; README's "Keep the project's layout"
  and "Keep permanent contracts in the project's existing documentation" and repository.md's "Keep the project's layout
  and add only the paths it needs" are gone.
- **1b** same file, `devflow ships intent, spec, plan and REVIEW templates in assets/ (#334)`. `skills/devflow`. Entries
  `SKILL.md`, `assets`, `references` (the existing two-entry assertion changes); assets are exactly the four, each under
  2,000 characters, opening with `# `, linking nothing, with the spec's sections in order; plan.md ends with the results
  line; design.md keeps its list and names `../assets/`; repository.md links `assets/REVIEW.md`. The #323 Design test
  stays unchanged.
- **1c** plugin-package.test.js, the existing package list. The built package includes `skills/devflow/assets/plan.md`.
- **2a** devflow-change-check.test.js `a ready result advises on layout deviations without changing holds (#334)`. A
  fixture without `## Language`, with `docs/adr/`, root `SPEC.md`, `docs/specs/api/`, `docs/changes/001-x/`,
  `docs/changes/i3/`, root `spec/` and `changes/`, and no profile; then 70 change entries, a 2 MiB AGENTS.md and a
  linked `docs/specs`. Ready, exit 0, items 1 to 4 and 6 with the spec's wording; root `spec/` and `changes/` are not
  named; the cut says 64 entries and an opendir spy counts at most 65 entry reads per folder; the large file is not
  opened (read spy); the link is skipped; the same fixture without approvals holds with the output it gave before; no
  advisory text contains `docs/` followed by a `.md` name.
- **2b** same file, the #311 test narrowed. `status.md` of 3 lines, `notes.txt`, `diagram.png` and `notes/`; `Spec.md`
  on case-insensitive systems. Item 5 ("Other text files in docs/changes/<id>/") names `status.md` and `notes.txt`
  whatever their length, not `diagram.png` or `notes/`; `Spec.md` is the spec there; no "15 lines" text remains.
- **2c** devflow-state.test.js `the layout helper reports nothing for devflow's own checkout (#334)`. The repository
  root. `[]`.
- **2d** devflow-change-check.test.js, devflow-state.test.js and devflow-doctor.test.js `hostile entry names are
  counted, never shown (#334)`. Entries under `docs/changes/`, `docs/specs/` and the change folder named with a newline
  plus `Tool: node evil` (POSIX only), ESC, a C1 control, U+2028 and a bidi control; each case skips where the file
  system refuses the name. Advisories and doctor lines hold none of those characters and say "N entries with names not
  shown"; the local card's Change line shows none; the card has exactly one `Tool:` line, last, and no raw control,
  separator or bidi character.
- **2e** devflow-doctor.test.js `doctor reports the project layout and never fails on it (#334)`. A deviating Git
  fixture; a conforming one; a Git-free folder without a profile. `warn layout:` lines for items 1 to 5, exit 0; `ok
  layout: the project follows the standard layout`; `skip layout: no project root`. Existing doctor tests gain the
  layout line.
- **3** skills.test.js `devflow records status in no committed file, and no permissive wording remains (#334)`.
  documents.md holds "devflow records progress and status in no committed file; a change folder holds no status file.";
  its handoff row does not name "existing project record"; docs/specs, docs/design, skills, README.md, AGENTS.md and
  bin/devflow-state hold none of "keep there only an overwritten status", "status of at most 15 lines", "15-line status"
  and "short status"; the handoff row names `.work/devflow/<id>.md`, the assignment record and the PR.
- **4a** devflow-state.test.js `init writes detected values only when .devflow.json is absent (#334)`. GitHub origin, PR
  workflow, pnpm lockfile and a test script give `pr-ci` and `pnpm run test` with sources, and the spec's `next:` line
  last; an existing profile, with flags, stays byte-identical, exit 0, and nothing else is opened; a profile directory
  exits 1 without a write; a Git-free folder is written in cwd. Git-free subfolder runs: under an ancestor profile,
  `unchanged: ../.devflow.json exists`; under an ancestor profile that is a directory, a link or (POSIX) a FIFO,
  `refused`, exit 1; under a folder holding `.work/devflow`, a write in the subfolder plus the spec's `note:` naming
  `..`. Gitignore: a `.gitignore` holding only `/.work/devflow/` warns for the other three paths and stays unchanged; a
  run from a subfolder of a repository ignoring `/.work/` and `/artifacts/` gives no warn line; a check-ignore error
  gives `warn gitignore: not checked`; Git-free runs print none. Bad flags exit 2. Recorded subprocesses are at most the
  three git commands and never gh.
- **4b** same file, `init leaves a key undecided when an input cannot be read safely (#334)`. An oversized package.json,
  a linked `.github`, a directory named Makefile, malformed package.json, a FIFO package.json (POSIX only) and a
  workflow named with a newline (POSIX only). Each exits 1, writes nothing and names the path and reason, the hostile
  workflow as "an input with a name not shown"; a read spy on `openSync`, `readFileSync` and `createReadStream`, as in
  the doctor test, shows the oversized file, the FIFO, the hostile workflow and anything under the link never opened.
- **4c** same file, `init follows the detection table (#334)`. Each detector alone; two lockfile kinds with and without
  `packageManager`; a bun lockfile giving `bun run test`; empty, whitespace and default test scripts; Makefile with both
  targets, and `check := x` with a `test:` rule giving `make test`; two pytest markers counted once;
  `[tool.pytest-watcher]` alone giving no candidate; `uv.lock`, `poetry.lock` and both; package.json plus Cargo.toml; a
  pre-push hook alone; nothing. Expected per the spec's table. `packageManager`: `pnpm@9.1.0` gives `pnpm run test`;
  `7`, `""`, `pnpm@`, `pnpm@not-a-version`, ` pnpm@9` and `deno@1` each leave verify undecided with the spec's message;
  an absent key falls back to lockfiles. Workflow events giving `pr-ci`: `on: ["push", "pull_request"]`; a quoted
  `"pull_request":` key at the event level; a block list item `- pull_request`. Undecided: `on: {push: {branches:
  [pull_request]}}`, `on: {pull_request: {}}`, `on: [push,` continued by `pull_request]` on the next line, an indentless
  `- pull_request` list at column 0. Not `pr-ci`
  (`push-on-request` without a pre-push hook): `pull_request` as an item under `push:` then `branches:`; `pull_request:`
  under `workflow_dispatch:` then `inputs:`; `name: pull_request` with `on: [push]`; a commented `# pull_request:` under
  `on:`; `github.event.pull_request.head.sha` in a push-only workflow; `pull_request_review:`; `pull_request_target:`.
  Workflow count: 256 entries with a trigger only in the last name give `pr-ci` and every `*.yml` is read; 257 exit 1
  with the overflow message, nothing written, and an opendir spy counts at most 257 entry reads. `--verify` opens no
  verify input and `--integration` makes no origin call or workflow read (spies).
- **4d** same file, `the card decides Issue tracking at run time and a local card makes no Issue lookup (#334)`.
  `feat/7-x` with origin; `feat/search-v2` with `docs/changes/search-v2/`; the same with an assignment; `feat/7-x`
  without origin; a layout-deviating checkout; a change folder of 70 entries. The Issue card as before; local cards make
  the same git queries as today's stop cards, no gh call and no ledger or session-record read, show Change and
  Assignment lines and no layout line, with `Tool:` last, under 1,000 tokens; the Change line says "(first 64 entries
  examined)" and an opendir spy counts at most 65 entry reads.
- **4e** devflow-hook.test.js `a configured folder gets the Git-free card only on positive evidence (#334)`. git
  answering "not a git repository" (exit 128); git missing with no repository marker; git missing with a marker; EPERM;
  a timeout. The first two show `No Git repository` with `Tool:` last; the others keep the failure line with no Tool.
  `configured non-Git startup supplies no Tool and holds tracked actions` (exit 1, no message) stays as it is.
- **4f** same file, `an owned autonomous ledger without a GitHub origin keeps its Stop behavior (#334)`. A profile,
  `feat/7-x`, no origin, an autonomous ledger this session switched, an open task. Stop gives the same continuation as
  before this change.
- **4g** same file, `SessionStart hints init only where .work/devflow exists and writes no file (#334)`. No profile,
  with `.work/devflow` as a directory, a file or a link; `.work` itself as a link; with an assignment; a Git-free
  session in a subfolder; every source and event; `CLAUDE_ENV_FILE` unset. The spec's hint line exactly, only on
  `startup` with plain directories, after the cue, with no `Tool:` line; the subfolder line ends `; run it from ..`. A
  filesystem spy over the whole hook, assignment lookup included, shows nothing below a linked `.work` or
  `.work/devflow` is touched, and a linked `.work` gives no assignment cue. Write spies on `writeFileSync`,
  `appendFileSync`, `openSync` with a write flag, `mkdirSync`, `renameSync`, `rmSync` and `unlinkSync` see no call; no
  subprocess starts.
- **5** CI `test` matrix and the PR review record. Exit 0 on every job; the review names the head SHA with no open
  finding.

## Contracts changed

- documents.md: the Project layout section, change IDs, the fixed status sentence, the handoff row (no "existing project
  record") and prompt row, a templates note in Skill references, and Naming's two branch and folder forms with the
  default-branch sentence scoped to Issue work.
- profile.md (new): the moved `.devflow.json` section, init, run-time tracking, the local card, the hint.
- repository.md: the tree, its "Keep the project's layout" sentence and the `.devflow.json` section become links; the
  existing-project ignore advice becomes `/.work/` and `/artifacts/`; the REVIEW block moves to the template; the
  AGENTS.md format gains `## Language`; the Setup check gains the `layout` line.
- README: the adoption section links the layout, names `init` and says existing repositories may move files when
  the owner chooses, replacing its two "Keep" sentences.
- issues.md: the card's first bullet links the local card; the `sub-issue` "API sources" sentence moves to the authority
  entry of current-decisions.md, so the file does not grow.
- assigned-changes.md: the re-baseline steps and the advisory paragraph drop the status; outgrown means extra files.
- hooks.md: the SessionStart row adds the hint and the hook-writes rule; assignment lookup checks `.work` and
  `.work/devflow` component by component before reading the record; an unsafe `.work` yields no assignment there and the
  walk continues outward as today.
- current-decisions.md: a new topic "Project layout and profile"; Change documents' advisory paragraph; links.
- host-facts.md: the Setup event's firing conditions, copied verbatim at Build time from the Claude Code hooks
  reference, as the source states.
- overview.md; AGENTS.md; references/design.md (one pointer).

## Preservation (must not change)

- The Issue card, Issue commands, the ledger, Stop continuation, pause and SessionEnd keep their rules.
- change-check holds, approvals, audit binding, evidence and exit codes; only `advisories` content changes.
- Hooks write no repository content and never the profile; their runtime writes (the `CLAUDE_ENV_FILE` append, ledger
  continuation and pause updates, session records) are unchanged; no hook event is added.
- `init` never replaces an existing entry. Existing `.devflow.json` files work as before; `branch` stays accepted.
- doctor writes nothing and makes no network call without `--gh`; its layout line never fails.
- The Issue card's Change and Private listings are unchanged. They read whole directories with `readdirSync`; that is a
  known limit, not fixed here.
- tests/links.test.js and the #323 Design test are unchanged. Token caps hold; SKILL.md is unchanged; issues.md and
  AGENTS.md do not grow; every spec stays under 5,000 tokens.

## Plan

### Files and order

1. **Task 1, code and tests.** `hooks/local-state.js` (`devflowRoot`, the component-wise `.work` helper and
   `assignmentLocation` using it, the local change-ID check, a Git-free classifier shared with change-check);
   `bin/devflow-state` (`layoutAdvisories` with shown-name filtering, `changeAdvisories` item 5, the doctor `layout`
   check, the local card, `init`, usage); `hooks/devflow-hook.js` (shared `devflowRoot`, the source passed to the card,
   the hint). Tests 2a to 2e and 4a to 4g. The change-check `fixture()` gains a conforming AGENTS.md and profile so
   existing expectations hold, and the whole #311 advisory test group adapts (its directory-read counts and content-read
   assertions), not only the long-status case.
2. **Task 2, templates and skill.** `skills/devflow/assets/*`, the pointer in `references/design.md`; skills.test.js
   (1a, 1b, 3) and plugin-package.test.js (1c); then the token budget.
3. **Task 3, documents and renames.** The files under Contracts changed, documents.md's Naming included; README's
   adoption section uses the spec's sentence ("Existing repositories may move files to the layout when the owner
   chooses; doctor and change-check name the differences."); `git mv docs/local-development.md docs/development.md` with
   its links in AGENTS.md, README, current-decisions, host-facts, ledger, release and repository; `docs/policies.md`
   stays, since both manifests pin its URL.

### Commands

- `node --test --test-timeout=120000 tests/*.test.js`: exit 0.
- `npm ci --prefix tests --include=dev --ignore-scripts`, then `node tests/devflow-token-budget.cjs`: exit 0, Design
  under 450.
- `git grep -n -i -E "keep there only an overwritten status|status of at most 15 lines|15-line status|short status"`
  `-- docs/specs docs/design skills README.md AGENTS.md bin`: no match.
- `git grep -n "devflow records progress and status in no committed file" -- docs/specs/documents.md`: one match.
- `git grep -n "existing project record" -- docs/specs/documents.md`: no match.
- `git grep -n local-development -- . ":!docs/changes"`: no match.
- `node bin/devflow-state init` at the root: `unchanged: .devflow.json exists`, exit 0.
- `node bin/devflow-state doctor`: no fail line; `ok layout`.

### CI expectations

The required `test` jobs pass on the PR's merge result, and the push run on main passes.

### Risks

- **Codex re-trust.** Its trust hash covers every plugin file, so the release asks again; the release notes say so.
- **Wrong detection.** init names each value's source, runs nothing, stops on any unsafe or conflicting input and asks
  the user to review before commit. A same-user change racing init can yield a value from mixed content; same-user races
  are outside the threat model, as for delegation-check, and no reader change or race test is added.
- **Profile in more repositories.** The `CLAUDE_ENV_FILE` append and the Stop and pause checks now run in every adopting
  repository; without an autonomous ledger they start no Git (#259).
- **Tool line in local cards.** Assigned sessions in a profiled repository now see the installed path; host permissions
  still govern.
- **Hostile names.** Entry names pass `SHOWN_NAME` before any output (2d, 4b).
- **Advisory noise.** Adopters see notes on their next ready check or doctor run; nothing holds.
- **Workflow names.** Workflow files whose names hold spaces or non-ASCII characters leave integration undecided.
- **Make variables.** A target-specific variable such as `check: CFLAGS = -g` still matches; init prints the source
  and asks for review.
- **Localized git.** The Git-free rule matches git's English "not a git repository"; a localized git fails closed
  (failure card, no Tool), as change-check does today.
- **Budgets.** issues.md is at 4,994 tokens; the moved sentence pays for the new one, and the size test guards it.

### Dependencies and conditions

- #331 merged at base; #332 and #333 touch other text. Trigger evals are unaffected; the start-card fixture's lines are
  unchanged. The owner reruns behavior cases whose cards change: configured Git-free and local-branch starts.

## Decided before planning (owner)

- A standard layout with templates and change-check advisories, never holds.
- Committed status is abolished.
- `.devflow.json` in every adopting repository, written by `init`; tracking decided at run time; hooks never write it.
- devflow adds no `REVIEW.md` of its own now; deferred, since a review skill may come later.
- Private prompts move to `.work/prompts/`.
- init keeps `--verify` and `--integration`.

## Rejected alternatives

- **A stored tracking switch.** It duplicates what the branch and origin say and goes stale.
- **The Setup hook or SessionStart writing the file.** Setup fires only under the conditions its source states; a hook
  writing in every project surprises users and breaks the hooks' no-write boundary.
- **Local tracking for Stop, pause and Issue commands.** It would change their branch binding; only the card changes.
- **A Layout line on the card.** It costs tokens at every startup; doctor and change-check carry the layout instead.
- **Root folder checks (`spec/`, `specs/`, `changes/`, `adr/`, `decisions/`, `incidents/`).** In code repositories they
  are often tests, changelog fragments or application modules.
- **`<pm> test` and `pull_request_target`.** `bun test` starts Bun's built-in runner, not the script;
  `pull_request_target` runs in the base branch and does not test the PR's merge commit.
- **Templates in references/.** They would count toward the token caps.
- **Replacing design.md's document list with the templates.** It would break the #323 contract and its test.
- **Parsing CI YAML for verify.** No YAML parser is available, and guessing a run step is not deterministic.
- **Renaming docs/policies.md.** Its pinned manifest URLs make that a release change.
- **Numbered or dated local IDs.** They collide across parallel branches.
