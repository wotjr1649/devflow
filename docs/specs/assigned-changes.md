# Assigned changes

This spec owns operator-assigned change directories, their lifetime and where their evidence is recorded. The
operator is the user who assigns the change; the devflow skill calls them the user.
[Documents](documents.md) owns general document rules, and the [evidence contract](change-evidence.md) owns the record.

Contents: [Assigned change directories](#assigned-change-directories)

## Assigned change directories

An assigned change keeps `intent.md`, `spec.md` and `plan.md` in its [change folder](documents.md#change-folders)
`docs/changes/<id>/`, because `change-check` binds each by hash. When it is also Issue-tracked, the Issue body still
owns the intent and `intent.md` is the approval snapshot `change-check` binds, since the check reads no Issue; after
the Issue's intent changes, reconcile the snapshot with it and record its new approval before build. Declared current product contracts remain in `docs/specs/`; completed change directories
remain in place. An assigned workspace uses its own operator-supplied, untracked `.work/devflow/change.json`. The record contains
the change `id`, canonical absolute `root`, `git` identity (`common` directory and `branch`, or `null` for Git-free work),
`approvals` keyed by artifact kind with `by` and either `commit` (a full ID; CRLF endings match LF) or `sha256`,
and `contracts` with relative `path` (a file under `docs/specs/`, or `REVIEW.md`) and `sha256`. A Git-free assignment
in a project with a `REVIEW.md` declares it there, so review holds when the rules that judge the change drift.

For a single-file revision, the operator sets `revision` to `intent`, `spec` or `plan`. The `design` stage check permits
it, and build holds until the operator clears the revision. Use the host's native edit
tool to revise that file in place. The operator reviews the diff, records its approval and clears the revision.
Approvals and audit verdicts live in the assignment record, where an edited document invalidates matching evidence.

For trust or security boundary work, the operator sets `auditRequired: true` and records an independent pre-build
document audit as `audit: { "by": "...", "verdict": "READY", "binding": "..." }` (or `HOLD`). Declared contracts alone
require no audit. The reviewer runs `change-check design` once all three documents exist and reports the returned
`auditBinding` and verdict to the operator. A document's approved identity is its content hash (CRLF read as LF,
up to 1 MiB, from the bytes the approval verified); evidence and finding bindings use it too. The audit binding covers
the three identities, the declared contracts and the explicit audit requirement. A recorded `HOLD` blocks build even
with matching approvals. Missing, invalid or stale required or recorded audit data also holds build.
Only an operator attaches a new verdict to the reviewed binding. Reaudit changed inputs before building.

Give each host the exact trusted invocation in its handoff or project instructions. Import shared `AGENTS.md` as
`@AGENTS.md` in `CLAUDE.md` if needed. Run individually authorized commands separately. For status, use `build`;
report its result or hold reason without opening records or rerunning verification. Finish status before dependent
review and stop only dependent steps on hold. Follow document stage `next` to read Design first. For pre-build audit, use
`design`. Report a stage hold directly; when ready, read its returned records and reuse unchanged reads.

Projects that want the skill to load for these requests can add this scoped rule to their shared `AGENTS.md`:

> Use the development workflow skill for the status or planning of assigned work.
> Give routine answers directly.
> When a plan-only request hits an approval hold, report its reason without checking other stages or opening work
> documents.

The trusted `devflow-state change-check <stage> [id]` returns root-relative ready paths or a hold, and includes
`assignmentRoot` relative to a subdirectory launch. `design` lists paths without requiring approval, `build` and
`test` verify all three approvals, and all stages check declared contracts. Until #333, `plan` and `review` are read as
`design` and `test`: the result is the same, with the canonical `stage` and a `stageAlias` naming the given spelling, and
an assigned revision's hook allows either spelling of the one check it permits (#331). Ready build points to Resume before work
records or edits; a status request reports that result and stops. A ready result adds `advisories`, never a hold,
when an intent, spec or plan exceeds about 5,000 estimated tokens, and with the [layout advisories](#layout-advisories);
each lists the files and where their content belongs ([size limits](documents.md#size-budgets),
[change lifetime](#change-lifetime)). An explicit change ID must match the assignment.
For Git-free assignments with Git unavailable, the tool checks the root and its ancestors for repository markers and refuses explicit Git directory overrides. Git checks the checkout
and branch without using its moving HEAD as the approval version. The operator establishes approval authority;
the command only checks consistency against that supplied record. For a repeated operational event, reuse its
assigned change ID and draft intent. A different event gets a separate assignment when follow-up is warranted.

### Change lifetime

Keep the change ID while refining the same unfinished outcome. Revise the plan for an execution change, the spec
for a behavior change, or the intent for a goal or acceptance change. Update dependent artifacts only when affected.
Reapprove changed artifacts and renew any audit whose bound inputs changed before resuming build.

Give a distinct outcome that can ship independently, or new behavior after delivery, its own ID. An outcome is distinct
when it can merge or ship on its own against its own acceptance criteria, as a milestone or separately reviewed
delivery does. The operator assigns a new ID with its own assignment record and approvals; the session drafts its documents in
the new directory. Its intent links any relevant predecessor with its approved delivery revision or artifact hashes and names
the outcomes it takes over, and the earlier decisions stay as history. A delivered directory changes only by the
meaning-preserving typo and link fixes below; a correction to a delivered decision is a separate linked record.
Plan from the current owning contract in `docs/specs/` and update it with the implementation in the same delivery
when behavior changes. Record approved requirements in their owning artifact and link the reviewed request as evidence.

For a defect that restores the current contract, identify the violated rule and regression check. Use a new change
when the repair needs a new decision, cross-component coordination, or separate approval. Handle a bounded repair
without those needs as routine work. Fix meaning-preserving typos and broken links in the owning document. If a
correction changes a delivered decision, link a separate correction to that record.

#### Re-baselining an outgrown change

A change directory has outgrown its ID when it holds several shippable outcomes, a document past the
[size budget](documents.md#size-budgets), or files beyond its three documents, such as logs, evidence or review history;
`change-check` advisories flag documents past the budget and [other text files](#layout-advisories). Merges made under an
outgrown ID do not deliver its directory: it counts as delivered only at the ID's closing delivery, where the operator
re-baselines it, so no delivered directory changes.

1. Finish the outcome in build, or the operator approves handing it to a successor with its partial implementation and
   next action. Evidence bound to this ID is reference only; the successor reruns its checks. An approved document is
   not split mid-build.
2. In the closing delivery, move implemented, lasting contracts to `docs/specs/<topic>.md`, one fact in one place.
   Contracts not yet proven stay in this ID's spec as history, and each successor's spec restates those it will prove.
3. Also in that delivery, remove logs, raw evidence, review history and any status file from the directory; the closing PR body names the
   delivered outcomes and those handed on ([status](documents.md#change-folders)). History goes to Git, checkpoints or private
   `artifacts/`; a public repository keeps only publishable summaries. Removing a file does not remove it from public
   Git history; rewriting history is a separate, explicitly authorized step.
4. Approvals bind content hashes. In Git, commit each rewritten document before its review; Git-free work approves its
   sha256. Approve it again, update the `contracts` entries of every assignment that declares a moved contract, and
   rerun the affected checks and independent review before the closing delivery.
5. The operator retires the assignment record; retirement is not completion. For Issue-tracked work, before the Issue
   closes, the user confirms the narrowed intent and criteria, written with the Issue's `intent` command, and decides
   on follow-up Issues for the outcomes handed on.
6. The operator opens one ID per remaining outcome, as for any new ID, with its own audit when required. Its spec links
   the owning contracts in `docs/specs/` instead of copying them.
7. Point project instructions and the README at `docs/specs/` and the trusted `change-check` invocation, which reports
   the current ID, not at a change directory or ID. Code comments that cite the old directory move to `docs/specs/`
   when their files next change under an approved plan.

### Layout advisories

Reads directory entries of the root, `docs/`, `docs/specs/`, `docs/changes/` and the current change folder with opendir,
at most 64 entries each plus one read to learn whether more exist, judged by lstat without following links; a linked or
non-local folder is skipped. Reads `AGENTS.md` with `boundedRead` (at most 1 MiB). No Git, network or write. Names
compare case-insensitively. change-check uses it on ready results, adding the items to `advisories` (holds, exit codes
and other fields unchanged), and doctor uses it for its `layout` check. The SessionStart card does not.

**Shown names.** A path is shown only when every component passes `SHOWN_NAME`, as on the Issue card's Change and
Private lines; other entries are counted as "N entries with names not shown". Names are filtered before any list is cut
or clipped. Each item shows at most 8 paths, then "and N more", and "(first 64 entries examined)" when cut.

**Shipped text.** Advisory, doctor and hint text names only adopter folders (`docs/design/`, `docs/specs/`,
`docs/changes/`, `docs/incidents/`, `.work/devflow/`, `artifacts/`) and change-document file names, never a path to a
document under `docs/`. Text a model reads states facts and leaves the decision to the user.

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
   top of the change folder, whatever its length; images, other files and subfolders are not named. The 5,000-token document advisory
   is separate.
6. change-check only: `No .devflow.json; the user can create it with devflow-state init, which writes it only when
   absent.`

**Doctor.** The read-only `layout` check ([setup check](repository.md#setup-check)) runs on the project root doctor is started in: the Git top level, else the
nearest ancestor with `.devflow.json`, else `skip layout: no project root`. The current change is the assignment's, else
the folder the branch names (`i<n>-<slug>` or `<slug>`). It prints `warn layout: <item>` per item 1 to 5, or `ok layout:
the project follows the standard layout`, and never fails.

### Evidence for an assigned change

Record actual checks and independent review when handing off an assigned change. The [evidence contract](change-evidence.md)
defines the record format, scope, and reuse rules.
