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
   guarantee. Known misses include local paths under uncommon roots (for example `/workspace/...`, `/run/secrets/...`)
   and confidential prose; publication review before the first commit stays the rule.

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

### Contracts changed (before -> after)

Exact wording for every changed skill, spec, AGENTS.md and research sentence as `-U0` hunks (`-` before, `+` after).
current-decisions.md hunks are in this change's diff.

```diff
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -11 +11 @@ GitHub Issues track work.
-| resuming an Issue | its body, latest checkpoint, `.work/devflow/i<issue>/`, and matching files in `docs/plans/` and `artifacts/handoff/` |
+| resuming an Issue | its body, latest checkpoint, `.work/devflow/i<issue>/`, `docs/changes/i<issue>-*/`, and matching files in `docs/plans/` and `artifacts/handoff/` |
--- a/docs/research/sources.md
+++ b/docs/research/sources.md
@@ -49 +49 @@ host behavior looks doubtful, check the original here again. Host documentation
-  - Each stage produces a committed artifact that the next stage reads.
+  - Each stage produces a committed artifact that the next stage reads; Issue work keeps its intent in the Issue body.
@@ -51 +51,2 @@ host behavior looks doubtful, check the original here again. Host documentation
-  - Plan mode, a short CLAUDE.md, skills as advice and hooks as enforcement.
+  - A short CLAUDE.md, skills as advice and hooks as enforcement. Plan mode is not adopted
+    ([why](../design/current-decisions.md#playbook-practices-not-adopted)).
--- a/docs/specs/assigned-changes.md
+++ b/docs/specs/assigned-changes.md
@@ -8,2 +8,4 @@ This spec owns operator-assigned change directories, their lifetime and where th
-Projects may use `docs/changes/<id>/` for local or Git-shared artifacts. Keep the existing Issue-led policy for
-tracked private records. Declared current product contracts remain in `docs/specs/`; completed change directories
+An assigned change keeps `intent.md`, `spec.md` and `plan.md` in its [change folder](documents.md#change-folders)
+`docs/changes/<id>/`, because `change-check` binds each by hash. When it is also Issue-tracked, the Issue body still
+owns the intent and `intent.md` is the approval snapshot `change-check` binds, since the check reads no Issue; after
+the Issue's intent changes, reconcile the snapshot with it and record its new approval before build. Declared current product contracts remain in `docs/specs/`; completed change directories
@@ -13 +15,2 @@ the change `id`, canonical absolute `root`, `git` identity (`common` directory a
-and `contracts` with relative `path` and `sha256`.
+and `contracts` with relative `path` (a file under `docs/specs/`, or `REVIEW.md`) and `sha256`. A Git-free assignment
+in a project with a `REVIEW.md` declares it there, so review holds when the rules that judge the change drift.
@@ -62,2 +65,2 @@ when it can merge or ship on its own against its own acceptance criteria, as a m
-delivery does. A session does not create a new ID's directory; the operator opens it with its own assignment record and
-approvals. Its intent links any relevant predecessor with its approved delivery revision or artifact hashes and names
+delivery does. The operator assigns a new ID with its own assignment record and approvals; the session drafts its documents in
+the new directory. Its intent links any relevant predecessor with its approved delivery revision or artifact hashes and names
--- a/docs/specs/documents.md
+++ b/docs/specs/documents.md
@@ -5 +5 @@ checkpoints and resume cards. [Ledger](ledger.md) owns the ledger. [Assigned cha
-`docs/changes/<id>/`. Link to the owner for each rule.
+the assignment record and the lifetime of `docs/changes/<id>/`. Link to the owner for each rule.
@@ -15 +15 @@ their spec. Specs may link to the skill. Plugin sessions cannot rely on reposito
-| intent | problem, outcome, affected users and systems, constraints, open questions, acceptance criteria | top of the Issue body for tracked work, task-folder `intent.md` otherwise | public when tracked, local otherwise | replaced only when the scope changes, after the user confirms |
+| intent | problem, outcome, affected users and systems, constraints, open questions, acceptance criteria | top of the Issue body for Issue work, `intent.md` in the [change folder](#change-folders) otherwise | public for Issue work, follows the change folder otherwise | replaced only when the scope changes, after the user confirms |
@@ -21,3 +21,3 @@ their spec. Specs may link to the skill. Plugin sessions cannot rely on reposito
-| change specification | agreed scope and contracts for a cross-component change | `spec.md` beside the plan | follows the change's visibility | same as the plan |
-| plan | files, order, risks, proof, per-task interfaces | `docs/plans/` for tracked work, task folder otherwise | private for Issue-tracked work, follows the change's visibility for shared records | until the Issue closes for tracked work, through delivery otherwise |
-| plan summary | four lines: files, order, risks, proof | PR body or checkpoint | public | permanent |
+| change specification | agreed scope and contracts for a cross-component change | `spec.md` in the change folder | follows the change folder | same as the plan |
+| plan | files, order, risks, proof, per-task interfaces | `plan.md` in the change folder | follows the change folder | kept after delivery as history ([change lifetime](assigned-changes.md#change-lifetime)) |
+| plan summary | four lines: files, order, risks, proof, and the plan's path | PR body or checkpoint | public | permanent |
@@ -67,0 +68,20 @@ on its machine, so another machine continues only from the Issue's state block.
+## Change folders
+
+A change folder, `docs/changes/<id>/`, holds the documents of one change that needs a plan: `plan.md` whenever the change has a
+plan, `spec.md` where a spec is required (shared contracts or architecture), and `intent.md` for work without an Issue.
+Issue work uses the ID `i<issue>-<slug>` with the slug of its branch (`feat/12-resume-card` gives `i12-resume-card`),
+and the Issue body owns its intent. An assigned change that is also Issue-tracked keeps `intent.md` only as the
+approval snapshot `change-check` binds ([assigned changes](assigned-changes.md#assigned-change-directories)); after
+the Issue's intent changes, reconcile the snapshot with it and approve it again before build. IDs use lowercase
+letters, digits and hyphens. In Git, commit the folder's documents before their first review, so a pull request shows
+them and another machine resumes from them; Git-free work uses the same folder and approves by sha256. Bounded work and
+spikes need no folder.
+
+Committed change documents hold only publishable text: no local absolute paths, secrets, raw logs, private file
+contents or private evidence. Review the text for publication before its first commit, because removing it later does
+not remove it from Git history. Private material stays in `artifacts/` or the ledger, and a plan links it by
+repository-relative path. A plan keeps commands, expected assertions and evidence links, never executed results or
+measurements; those go to the checkpoint or the evidence record, so recording a result never edits an approved
+document. Plans written before change folders stay in the ignored `docs/plans/` under their old names, and the resume
+card still lists them.
+
@@ -97 +117,3 @@ always loaded costs every turn.
-- Private files: `YYYY-MM-DD-i<issue>-<slug>-<kind>.md`, where `kind` is `prompt`, `plan` or `handoff`
+- Change folders: `docs/changes/<id>/`, with `i<issue>-<slug>` for Issue work ([change folders](#change-folders)).
+- Private files: `YYYY-MM-DD-i<issue>-<slug>-<kind>.md`, where `kind` is `prompt` or `handoff`; plans written before
+  change folders also use `plan`
@@ -102,2 +124,2 @@ always loaded costs every turn.
-- Resume a tracked change from the Issue body, the latest checkpoint from a writer, and the relevant ledger, plan and
-  evidence. Read older or unrelated records only when the current evidence points to them.
+- Resume a tracked change from the Issue body, the latest checkpoint from a writer, its change folder, and the relevant
+  ledger and evidence. Read older or unrelated records only when the current evidence points to them.
--- a/docs/specs/issues.md
+++ b/docs/specs/issues.md
@@ -172 +172,2 @@ Latest checkpoint: <link> (<date>)
-Private: <docs/plans/… path>
+Change: <docs/changes/i<n>-…/ files>   (only when such a folder holds files)
+Private: <docs/plans/… and artifacts/handoff/… paths>
@@ -176,0 +178,7 @@ Tool: node "<plugin root>/bin/devflow-state"
+`Change:` lists the regular files directly inside each local `docs/changes/i<n>-<slug>/`
+[change folder](documents.md#change-folders); the card does not check whether they are tracked, committed or
+public. `Private:` lists files named `-i<n>-` in `docs/plans/` (plans written before change folders) and
+`artifacts/handoff/`. They are separate lines because change folders are meant to be committed and those paths are
+meant to stay ignored. The card skips a `docs/changes` folder or change folder that is not local or is reached through
+a link. Both lines show only plain names and count the rest.
+
@@ -203,2 +211,2 @@ is shortened. The card does not change the Issue, the ledger or the session file
-  information, and the `Tool:` line. Over budget, it shortens the other state lines from the end, then the commit list and
-  the Private list to counts, the checkpoint link to its short form, and finally the protected values and the title to
+  information, and the `Tool:` line. Over budget, it shortens the other state lines from the end, then the commit list,
+  the Private list and the Change list to counts, the checkpoint link to its short form, and finally the protected values and the title to
--- a/docs/specs/orchestration.md
+++ b/docs/specs/orchestration.md
@@ -19,3 +19,3 @@ Write the plan so an engineer who has not seen the conversation can build and ve
-examples using the [document contract](documents.md#one-source-of-truth-per-artifact). Issue-tracked plans are private;
-the stage-boundary checkpoint carries their public summary. Projects can share approved change artifacts under their
-own publication policy. The procedure is the [Design reference](../../skills/devflow/references/design.md#design-and-plan).
+examples using the [document contract](documents.md#one-source-of-truth-per-artifact). The plan and any spec live in
+the [change folder](documents.md#change-folders), committed before review; the stage-boundary checkpoint carries the
+plan summary. The procedure is the [Design reference](../../skills/devflow/references/design.md#design-and-plan).
--- a/docs/specs/repository.md
+++ b/docs/specs/repository.md
@@ -17 +17 @@ Keep the project's layout and add only the paths it needs:
-│   ├── changes/<id>/           approved intent, spec and plan for that change
+│   ├── changes/<id>/           spec and plan of that change, and intent without an Issue
@@ -25,3 +25,4 @@ Keep the project's layout and add only the paths it needs:
-- Git-free work uses local checks and [change records](assigned-changes.md#assigned-change-directories).
-- Issue-tracked work adds the [profile](#devflowjson) and can use the Issue template and private `docs/plans/` and
-  `docs/prompts/`. Local-merge can use a pre-push gate. `REVIEW.md` and private `_ref/` are optional.
+- Git-free work uses local checks and the same [change folders](documents.md#change-folders), approved by sha256.
+- Issue-tracked work adds the [profile](#devflowjson), keeps its plan and spec in the change folder
+  `docs/changes/i<issue>-<slug>/`, and can use the Issue template and private `docs/prompts/`. Plans written before
+  change folders stay in the ignored `docs/plans/`. Local-merge can use a pre-push gate. `REVIEW.md` and private `_ref/` are optional.
@@ -143 +144,3 @@ it; edits the change proposes to `REVIEW.md` are reviewed separately
-([rationale](../design/current-decisions.md#stage-practices)). Its passes and nits work within the
+([rationale](../design/current-decisions.md#stage-practices)). A Git-free assignment in a project that has one declares
+`REVIEW.md` among its `contracts`, so `change-check` holds when it drifts from the recorded copy
+([assigned changes](assigned-changes.md#assigned-change-directories)). Its passes and nits work within the
@@ -153 +156 @@ Run these passes and tag each finding with its pass:
-- Compliance: the change matches the Issue's acceptance criteria, the plan summary and docs/specs
+- Compliance: the change matches the Issue's acceptance criteria, the spec and plan in docs/changes/ and docs/specs
--- a/skills/devflow/references/design.md
+++ b/skills/devflow/references/design.md
@@ -6 +6 @@ Issue: intent/stage/decisions; ledger: tasks/proof; blockers in both. Update own
-Edit `docs/changes/<id>/` in place, no copies; one shippable outcome per ID; at delivery move settled contracts to `docs/specs/`; commit before review; approve all by one commit (or sha256; no Git: sha256): intent/Issue=goal/impact/limits/decisions; spec=criteria/contracts/preservation; plan=files/Git/order/risks/deps/cmd/CI/inputs/conditions/private proof.
+Tracked plan/spec go in `docs/changes/<id>/` (Issue: `i<n>-<branch slug>`, Issue owns intent; else `intent.md`; assigned Issue: `intent.md` is the approval snapshot, reconcile+reapprove after Issue intent edits). Committed docs: publishable text only, reviewed before first commit; private material in artifacts/ledger. Edit in place, no copies; one shippable outcome per ID; at delivery move settled contracts to `docs/specs/`; commit before review; approve all by one commit (or sha256; no Git: sha256): intent/Issue=goal/impact/limits/decisions; spec=criteria/contracts/preservation; plan=files/Git/order/risks/deps/cmd/CI/inputs (no Git: REVIEW.md sha256 if present)/conditions/expected assertions/evidence links, no results.
```

Design rationale (current-decisions.md; exact text in this change's diff):

- Entry points and stages: why review maps to Test.
- Change documents: why one committed folder per change; Issue body owns intent; the assigned snapshot; publishable
  text only; alternatives (`docs/plans/`, `intent.md` copy) with costs; when to move Issue intent into the folder.
- Verification and integration: zero required approvals for a one-operator repository, with independent review
  evidence and a separate merge request; revisit with a second maintainer.
- Playbook practices not adopted: states it covers the practices compared so far. Items: CI evals, test-edit hook,
  plan mode as Build start (Issue-path plan gate is instruction-only), plan.md kept in step with the diff, metrics,
  automatic stage transitions (must keep approval gates and unattended authority; merge-fired jobs belong to the
  project), incident -> eval, prompt/skill version logging, `ask`-type gate hooks, UI screenshot loop
  (project-owned), monthly reviewer tuning (project-owned), recurring scans and on-call chat agents.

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
