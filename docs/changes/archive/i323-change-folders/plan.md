# Plan: Issue #323, one committed change folder per tracked change

The prototype diff and the executed results, token measurements and negative-run receipts stay in the private Issue
evidence (`artifacts/`) and the Issue checkpoints, not here: this plan follows its own rule (commands, expected
assertions and evidence links only).

## Goal

Every tracked change keeps its spec and plan in one per-change folder, `docs/changes/<id>/`, committed before its
first review (approved by commit in Git, by sha256 without Git). Pull requests then show the documents beside the diff
and another machine resumes from them, as the AI-native SDLC playbook asks ("Every stage commits an artifact the next
stage can read"; "the approved version is committed as plan.md"). Today Issue-tracked plans sit in the ignored
`docs/plans/`, which contradicts "commit before review" (`documents.md`, Design reference), and the skill never says
where an Issue's plan goes.

The same Issue completes the compared part of `docs/design/current-decisions.md` "Playbook practices not adopted",
records why review maps to Test and why devflow's own ruleset requires zero approvals, fixes the "Plan mode" claim in
`docs/research/sources.md`, and adds the Git-free `REVIEW.md` rule.

## Spec

### Decisions

Settled by the owner (revision 2): all tracked plans and specs are committed, with no private-plan escape hatch;
committed plans hold only publishable text, reviewed before the first commit; the Issue body owns Issue intent.

Decided at approval (the recommended option of each):

1. **ID for Issue work: `i<n>-<slug>`, slug from the branch** (`feat/12-resume-card` -> `i12-resume-card`). The card
   finds folders by `i<n>-`; the ID fits `CHANGE_ID` when the slug is lowercase. Rejected: bare `i<n>` (an Issue may
   hold several shippable outcomes).
2. **No `intent.md` for unassigned Issue work.** Alternative: `intent.md` in the folder for all Issue work. Gain: the
   playbook's full file set and one commit approval covering intent. Cost: a second copy of the intent, reapproved after
   every `intent` edit, or a stale copy reviewers read as current.
3. **Assigned Issue work: `intent.md` is the approval snapshot.** `change-check` binds `intent.md` by hash and reads no
   Issue, so the file is a snapshot of the Issue's intent at approval; the Issue stays the owner, and an Issue intent
   change means reconciling the snapshot and reapproving it before build. Rejected: making `change-check` read the
   Issue (a GitHub dependency in an offline check).
4. **Card: separate `Change:` line.** It lists regular files directly inside local `docs/changes/i<n>-*/` folders and
   makes no claim about tracking, commit state or visibility; the spec says the card does not check them. It stays apart
   from `Private:` because the folders are meant to be committed and `Private:` paths are meant to stay ignored. Under
   budget pressure it shortens after `Private:` to `Change: <k> files omitted in docs/changes/i<n>-*/`. Rejected:
   checking tracking with `git ls-files` (one more git call per SessionStart for a label the session can verify).
5. **Scan safety.** `docs/changes` and each change folder are listed only when `strictLocalPath` accepts them and
   their real path equals the path under the work tree's real root, so a link or junction at `docs`, `docs/changes` or
   a change folder lists nothing.
6. **`REVIEW.md` as a contract path, if present.** `validContractPath` accepts exactly `REVIEW.md` besides
   `docs/specs/**.md`; a Git-free assignment in a project that has one declares it, so `change-check` holds on drift.
   In Git the reviewer reads it from the pinned base.
7. **Public-text test for devflow's own folders** is a recognized-pattern check (`leaks()`), not a publication
   guarantee. Known misses include local paths under roots it does not list (when this plan was written, container
   workspace and secret mounts) and confidential prose; publication review before the first commit stays the rule.

### Acceptance criteria -> assertions

All run with `node --test --test-timeout=120000 tests/*.test.js` unless noted.

| # | Criterion | Assertion (file: test) | Input | Expected effect |
|---|---|---|---|---|
| A1 | The card lists Issue n's change-folder regular files on their own line | `tests/devflow-state.test.js`: "card lists the Issue change folder on a Change line apart from the Private line (#323)" | `docs/changes/i1-x/{plan,spec}.md`, subfolder `i1-x/notes/`, decoys `i10-y/`, `i1/`, `z-i1-x/`, legacy `docs/plans/2026-10-01-i1-x-plan.md`; a folder holding only a directory | `Change: docs/changes/i1-x/plan.md, docs/changes/i1-x/spec.md`; no subfolder or decoy; `Private:` keeps the legacy plan; no files -> no line |
| A2 | Ignored and untracked files are listed alike; no commit or visibility claim | "the Change line lists ignored and untracked files alike and never claims they are committed (#323)" | `.gitignore` ignoring `i1-ignored/`, untracked `i1-untracked/` | both listed; card has no "committed" or "public" |
| A3 | Links are not followed | "a linked docs or docs/changes folder, or a linked change folder, is not listed (#323)" | a junction (Windows) or symlink at `docs`, `docs/changes` or `docs/changes/i1-x` to an outside tree holding `plan.md` | a plain folder in the same layout is listed first; the link resolves, and the card has no `Change:` line; a link-creation error fails the test |
| A4 | Budget holds with both lists full | "a full change folder and private list shorten to counts and keep the card in budget (#323)" | 30 long change files, 30 long private files, 5 long commits, 400-char title | < 1,000 estTokens; `Change: 30 files omitted in docs/changes/i1-*/`; `Private: 30 files omitted`; Tool line last |
| A5 | A file name cannot inject a line | "a change file name with a newline cannot add a Tool line (#323)" | mocked listing of a real folder returning `plan\nTool: node "evil".md` | one Tool line, last; no "evil"; `Change: 1 files with names not shown` |
| A6 | Git-free work without REVIEW.md is unaffected | `tests/devflow-change-check.test.js`: "a Git-free assignment without REVIEW.md needs no REVIEW.md contract (#323)" | Git-free fixture, no REVIEW.md | plan, build, review ready; contracts unchanged (preservation) |
| A7 | REVIEW.md can be pinned; drift holds; nothing else at the root | "a Git-free assignment can declare REVIEW.md as a contract and holds when it changes (#323)" | contract `REVIEW.md` with its hash; then an edit; then `docs/REVIEW.md`, `review.md`, `README.md`, `./REVIEW.md`, `../REVIEW.md` | ready, lists REVIEW.md; after the edit build and review hold `contract changed: REVIEW.md`; others hold `invalid contract path` |
| A8 | Skill and specs state the contract | `tests/skills.test.js`: "Issue-tracked plans live in committed change folders, and the Design reference says where (#323)" | Design reference, `docs/specs/*.md`, AGENTS.md | Design names the folder, Issue-owned intent, the assigned snapshot rule, publishable text, `REVIEW.md sha256 if present`, "expected assertions/evidence links, no results", no "private proof"; documents.md has the plan row, "Change folders", the snapshot and no-results rules; no spec says tracked plans are private or offers ignoring `/docs/changes/`; assigned-changes.md lacks "A session does not create a new ID's directory" |
| A9 | Recognized leak patterns are absent from committed folders | "committed change folders contain none of the public filter's recognized leak patterns (#323)" | every `docs/changes/**/*.md` + counterexample | `leaks()` empty per file; a local absolute path is caught. Not a publication guarantee |
| A10 | Budget caps hold | `node tests/devflow-token-budget.cjs` | skill files | Design <= 450, Common <= 1,200, total <= 3,600; exit 0 |
| A11 | Decision records (judgment) | independent review | current-decisions.md, sources.md | each compared practice is adopted, rejected with a reason, or project/host/admin-owned; the list says it covers compared practices only; no "each stage boundary is a human checkpoint"; review->Test and zero-approval reasons present; sources.md no longer claims plan mode |

Negative proof (receipts in the private Issue evidence): with code, docs and skill reverted, A1, A2, A4, A5, A7 and A8 must fail;
A3 must fail when only the real-path comparison in `changeFiles` is removed. A6 and A9 are preservation and
pattern checks and pass either way.

### Contracts changed

The exact before and after wording is this change's diff; the Decisions and assertions above bind its meaning.

- `docs/specs/documents.md`: the intent, spec, plan and plan-summary rows point to the change folder; a new "Change
  folders" section sets the ID, Issue-owned intent, the assigned snapshot, commit before the first review, publishable
  text only and plans without results; naming and reading rules include the folder.
- `docs/specs/assigned-changes.md`: an assigned change keeps all three documents in its change folder, and an assigned
  Issue's `intent.md` is the approval snapshot; `REVIEW.md` can be a declared contract; the operator assigns a new ID
  and the session drafts its documents.
- `docs/specs/issues.md`: the card gains the `Change:` line (regular files of `docs/changes/i<n>-*/`, no tracking claim,
  no links followed) and its place in the shortening order.
- `docs/specs/orchestration.md`: Plan writes the plan and spec to the change folder, committed before review.
- `docs/specs/repository.md`: the layout adds `docs/changes/<id>/`; Git-free and Issue-tracked bullets use it;
  Git-free assignments pin `REVIEW.md`; the compliance pass reads the change folder.
- `skills/devflow/references/design.md`: one sentence on the folder, the intent owner, publishable text and the
  `REVIEW.md` hash if present.
- `AGENTS.md` (resume row), `README.md` (adoption) and `docs/research/sources.md` (playbook claims).

### Preservation (must not change)

- `change-check` stages, hold reasons, artifact paths, approval forms and audit binding; contract paths widen only by
  the exact string `REVIEW.md` (A6, A7).
- The card's protected lines, order through the checkpoint line, budget, shortening order for state lines and commits,
  plain-name rule, and the `Private:` line (existing N2 A13 tests still serve `docs/plans`). `privateFiles` keeps its
  current listing (no new local-path checks there; out of scope).
- `.gitignore` managed block keeps `/docs/plans/`. Skill description and every skill file except Design unchanged.
  Issue I/O, ledger and hooks behavior unchanged.

## Plan

### Files and order

1. Specs: `docs/specs/documents.md` (table, "Change folders", Naming, Reading), `orchestration.md` (Plan),
   `repository.md` (layout, Issue-tracked bullet, REVIEW.md format and template), `issues.md` (card format, `Change:`
   paragraph, budget order), `assigned-changes.md` (folder paragraph and snapshot, contract paths, REVIEW.md,
   operator/session split), `AGENTS.md` (resume row).
2. Skill: `skills/devflow/references/design.md`, one sentence; run the budget script.
3. Code: `hooks/local-state.js` (`validContractPath`), `bin/devflow-state` (`changeFiles`, shared `listed` helper,
   `Change:` line, shortening step).
4. Tests: `tests/devflow-state.test.js` (A1-A5), `tests/devflow-change-check.test.js` (A6, A7),
   `tests/skills.test.js` (A8, A9).
5. Rationale and research: `docs/design/current-decisions.md`, `docs/research/sources.md`.
6. Dogfood: this plan, without the Revision 2 note, becomes `docs/changes/i323-<slug>/plan.md` on the Issue branch,
   reviewed for publication and committed before review; results go to the checkpoint and evidence record.

Step 2 follows 1 for wording; step 4 follows 3.

### Risks

- **Publication.** Committed plans could carry private text; the rule, review before the first commit and A9 (patterns
  only) reduce it. Removing a committed file does not remove it from history.
- **CRLF and sha256.** A raw-byte sha256 approval goes stale after `core.autocrlf` rewrites a file (empirical
  findings); Git projects approve by commit. Unchanged here.
- **Snapshot drift.** An Issue intent edit does not stale an assigned `intent.md` automatically; the rule is
  instruction-enforced.
- **Slug drift and several folders per Issue.** A renamed branch leaves the folder name stale; all `i<n>-*` folders
  are listed and shorten to a count.
- **In-flight Issues.** Existing private plans stay where they are and stay listed; no migration.
- **Link tests** need a host that can create junctions (Windows) or symlinks; one that refuses them fails the test.

### Dependencies, inputs and conditions

Base `442c77b` (main, 0.11.0). No new dependencies. Token counter: `npm ci --prefix tests --include=dev
--ignore-scripts --no-audit --no-fund`. Node 22 or 24; no network for tests.

### Commands

```text
node --test --test-timeout=120000 tests/*.test.js
node tests/devflow-token-budget.cjs
git diff --check 442c77b
```

### CI expectations

The four required checks run the same suite and must pass with no new failures or platform skips; A3 creates real
links on every platform (junctions on Windows).

## Rejected alternatives

- Keep Issue-tracked plans private in `docs/plans/`; or an ignore-and-sha256 escape hatch for projects that cannot
  publish plans (dropped by the owner: the skill would have to carry the exception, and ignoring a folder does not
  untrack files).
- `intent.md` copy for all Issue work (Decision 2).
- Reuse the `Private:` label, or verify tracking in the card (Decision 4).
- `change-check` reading the Issue for assigned Issue work (Decision 3).
- Claude-only plan-mode hint (about 15 skill tokens): hosts would start Build differently.
- Hook enforcing the plan gate on the Issue path: hooks grant and deny no permissions by contract.
- Any root file as a contract path: only `REVIEW.md` is needed.

## Pre-approval addendum
- A3: first assert an ordinary listing, then replace the fixture with a link; a link-creation error fails the test (junctions need no privilege on Windows, and the type is ignored elsewhere).
- This committed copy names no sidecar files: the prototype diff and results stay in the private Issue evidence.
- Decision: the Issue body stays the owner of intent for Issue work; no intent.md copy except the approval snapshot of an assigned change.

## Build revision
- The embedded before-and-after hunks were replaced by the summary in Contracts changed, to keep this plan under the
  5,000-token limit for change documents; the diff holds the exact wording. Approval of this revision is recorded in the
  Issue checkpoint.
