# Checks contract

This spec owns the helper `skills/devflow/scripts/devflow-check.cjs`. It covers the commands, arguments, outputs, exit
codes and algorithms of the helper. Its tests are in `tests/devflow-check.test.js`, `tests/devflow-local.test.js` and
`tests/devflow-remote.test.js`. Folder approval tests are in `tests/folder-approval.test.js`,
`tests/approval-history.test.js` and `tests/approval-pr.test.js`; `approve --commit` and `archive` tests are in
`tests/cycle-lite.test.js`.

Contents: [Running it](#running-it) · [Approval](#approval) · [archive](#archive-folder) · [Delegation check](#delegation-check) ·
[Merge impact](#merge-impact)

## Running it

- Run `node "<devflow skill directory>/scripts/devflow-check.cjs" <command> ...`, the path quoted for spaces: the
  directory of the loaded devflow `SKILL.md`, which a stage `SKILL.md` names as `../devflow`.
  Commands: `stage <folder>`, `approval <folder>`, `approve <folder> intent|design <digest> --by <name> [--pr <n>] [--commit]`,
  `archive <folder>`, `approval <file>...`, `delegation-check before|after <token>`, `merge-impact`.
  An unknown path holds that check only; the helper is never found by searching, because a found path grants no
  authority.
- The helper is self-contained (Node.js 24 or later, no dependencies) and reads no project profile or work record.
  `delegation-check` and `merge-impact` need Git 2.45 or later, the first with lazy fetch off. `approval <folder>` and
  `approve` run Git only to prove a source (and `gh` for a `PR #<n>` source), never the network otherwise; `approve --commit`
  and `archive` also run Git to commit the record and to move the folder.
- Exit 0 writes the output to stdout; any other exit writes it to stderr. Exit 2 is a usage error (an unknown command
  prints the usage). An unexpected exception prints `failed: <message>` and exits 1.
- On Windows it sets `NoDefaultCurrentDirectoryInExePath`, so a checkout cannot supply `git.exe` or `gh.exe`.
- The two safety checks read no project profile and no work record. A snapshot is evidence for one delegation, never
  memory.

## Approval

Two forms: `approval <folder>` and `approve` for a change folder, and `approval <file>...` for archived documents.
Approval authority is in [workflow](workflow.md#approval); the helper checks content and the proof of its source, and
a record grants no authority beyond binding content.

### Record

A change folder holds at most one `approval.json`, written only by `approve`:

```json
{"version": 1, "gates": {"<gate>": {"id": "<16 hex>", "files": ["..."], "digest": "<hex>", "date": "YYYY-MM-DD",
  "by": "<name>", "source": "chat" | "PR #<n>"}}}
```

- `id` is random (`crypto.randomBytes(8)`) and new for every `approve`. `by` is non-empty text without control
  characters. `date` is the local date of the `approve`.
- The helper reads the record like a bound document (rule 2 below: local path, one descriptor, plain file, valid
  UTF-8) with a 64 KiB limit. A link in place of the record, a missing or unreadable file other than
  an absent one, text that is not that JSON shape, a version other than 1, a gate other than `intent` or `design`,
  an entry with other or missing fields, or a `files` list that is not an allowed set (`["intent.md"]` for `intent`;
  `["intent.md", "plan.md"]` or `["intent.md", "plan.md", "spec.md"]` for `design`) makes every gate
  `invalid`. The helper reads no path named inside the record. An absent record is a draft: every gate is
  `missing`.

### Gates and digest

1. `intent` binds `intent.md`. `design` binds `intent.md`, `plan.md` and `spec.md` when it exists.
2. A bound file is a plain local file under 1 MiB of valid UTF-8, refused as the archived-file check below refuses one
   (network-shaped paths, links, a directory, a file larger than 1 MiB, bytes that are not UTF-8). A refused or
   unreadable bound file gives that gate `invalid (<file>: <reason>)`. Absence follows the missing or stale rules below.
3. The digest is the SHA-256 in lowercase hex over, for each bound file in byte order of its name: the name, an LF
   byte, the byte length of its LF-normalized content in decimal, an LF byte, and that content. CRLF becomes LF and
   nothing else changes; a BOM stays content. A reference vector in the tests pins it.

### approval <folder>

A single argument that is a directory selects folder mode (several arguments, or a path that is not a directory, are
files). It prints one line per gate, `intent` then `design`, and a last line, and exits 0 only for `build: ready`:

- `<gate>: missing <current-digest>`: no record or no such gate; plain `missing` while a bound file does not exist yet.
- `<gate>: stale <current-digest>`: the current bound set or digest differs from the record; `stale (<file>: not
  found)` when a bound file was removed after approval.
- `<gate>: approved <digest>`: content matches and the source is proven (below).
- `<gate>: unverified <digest> (<reason>)`: content matches, the source is not proven.
- `<gate>: invalid (<reason>)`.

The last line is `build: ready` when both gates are `approved`, else `build: hold`. A spec added or removed after
`design` was approved makes `design` `stale` (the bound set differs), not the record invalid.

### stage <folder>

For [status or continuation](workflow.md#stage-determination) supply one nonempty local directory,
absolute or relative to the working directory. Before normalization reject network spellings,
drive-relative paths and `..` components. Apply the strict local walk before directory access.
Refusal prints `refused: not a local path` and exits 1. Wrong arity, empty input, a missing path
or a non-directory prints `usage: devflow-check stage <folder>` and exits 2. No file mode.

Compute both gate verdicts once and print the same three lines as folder approval using local proof.
Keep the Git-free and Git error checks. Where a matching PR record would require remote proof, print
`<gate>: deferred <digest> (PR proof)` and hold Build. Never discover a branch, look up a remote,
invoke `gh`, write files or lock the record. Only local source proof runs Git, without the Windows
temporary file retry on any call. A folder without a record needs no Git.

Append `current document stage: ` and the first applicable result for the earliest gate without approval.

| Evidence | Result |
|---|---|
| Git-free unverified gate | `context required (Git-free approval)` |
| Deferred PR proof | `context required (PR proof)` |
| Intent | `Plan (intent <state>)` |
| Design | `Design (design <state>)` |
| Both gates approved | `context required (gates approved)` |

When both gates are `missing` and intent has a digest, the fourth line is
`current document stage: Plan (intent missing). No intent approval is required to draft Design. One user decision covers both approvals after drafting. This query grants no write access.`
Use the computed verdicts regardless of the design digest. A missing intent file or any other state keeps the table
result. Readers matching the old draft line exactly must update. Only `approve` records an approval.

Replace `<state>` with the state word alone. Exit 1 if either gate is invalid, unverified or deferred.
Otherwise exit 0, including for missing or stale documents. Only `approval <folder>` checks readiness
for Build or integration. A successful status read grants nothing.

### approve

`approve <folder> intent|design <digest> --by <name> [--pr <n>] [--commit]` writes the gate only when the current digest equals
`<digest>`, the one `approval <folder>` showed the user; otherwise it writes nothing and exits 1. It also refuses
(exit 1) a missing or unreadable bound file, an invalid record, a `design` while the `intent` gate is not
`approved` or `unverified` for the current intent, a record that changed between its read and its write, a record
that would exceed 64 KiB (UTF-8 bytes), and a folder whose lock file exists. It holds the lock `approval.json.lock`
(created exclusively, removed when it ends; `record locked` when it exists, so a crashed run's file is removed by hand),
keeps the other gate as stored, writes the record through a temporary file created exclusively in the folder
(`approval.json.<16 hex>.tmp`) and a rename, compares the record with the one it read just before the rename, prints
the gate line as `approval` would, and exits 0. The date is today's local date; the source is `chat`, or `PR #<n>`
with `--pr`. A usage error (an unknown gate, a digest that is not 64 lowercase hex digits, a missing `--by`, an
unknown option, `--pr` that is not a positive number, a first argument that is not a folder) exits 2. The lock
serializes the helper's own writers only: a writer other than the helper that changes the record between the final
comparison and the rename is not detected.

With `--commit`, after the record is written and while the lock is held, the helper commits it when every condition
holds, checked in this order, the first failure printing `commit: skipped (<reason>)`: a Git work tree holds the folder
(`no git`); `HEAD` is a branch (`detached HEAD`); `refs/remotes/origin/HEAD` names a branch (`default branch unknown`);
the current branch is not that branch (`default branch`); the index matches `HEAD` for every path other than the record
(`other staged changes`); no commit hook can run: no file named `pre-commit`, `prepare-commit-msg`, `commit-msg`,
`post-commit`, `post-index-change` or `reference-transaction` in the directory `git rev-parse --git-path hooks` names,
and no `hook.*` configuration (`commit hooks`). A Git call that cannot run or read the repository prints
`skipped (git failed)`. Unstaged or untracked files elsewhere do not block, because only the record is staged and
committed.

It then records `HEAD`, stages the record alone (`git add -- <record>`, which also covers a new, untracked record) and
runs `git commit --only -m "Record devflow approval for <id>" -- <record>` with the helper's Git environment; signing
follows the repository's configuration. Three outcomes are kept apart:

- `commit: failed (<reason>)`: the Git call completed with a nonzero status and `HEAD` reads unchanged. The record stays
  written and staged, and the manual record-only commit is due.
- `commit: unexpected <12 hex>`: `HEAD` moved, but the new commit's only parent is not the recorded `HEAD` or it changed
  more than the record. Nothing is undone.
- `commit: unknown (<reason>)`: the Git call timed out (the helper's runner ends its own child), ended without a status,
  or `HEAD` could not be read afterwards.

After `unexpected` or `unknown` the agent retries nothing, a manual commit included, until it has confirmed under
[safety](safety.md#uncertain-effects) that no Git process it started still runs and has inspected `HEAD`, the index and the
record; it reports the state to the user. Success prints `commit: <12 hex>` after checking the parent and the
record-only change. The helper prints the gate line computed after this step, then the commit line. A written record
exits 0 whatever the commit result; the refusals before writing are unchanged. A second `--commit` is a usage error.

### archive <folder>

`archive <folder>` takes one argument, a local directory (the strict local walk; refusal prints `refused: not a local
path`, exit 1) whose parent is `changes` inside `docs`, named as an active change id without a `YYYY-MM-DD-` prefix;
otherwise `usage: devflow-check archive <folder>`, exit 2. The target is `docs/archive/<local date>-<id>/`, the date of the
run. Before creating or moving anything it checks, refusing with exit 1 and one `refused: <reason>` line: the folder,
`docs/changes`, `docs` and an existing `docs/archive` are plain directories reached without a link or junction, and the
target's parent resolves inside the same `docs` (`not a local path`); the target does not exist, not even as a dangling
link (`target exists`); no `approval.json.lock` is in the folder (`record locked`); in Git, both
`git diff --cached --quiet HEAD -- <folder>` (staged) and `git diff --quiet -- <folder>` (unstaged) pass, edits and
deletions alike, `git ls-files --others -- <folder>` lists nothing (untracked files, ignored ones too) and no index entry
under the folder carries the assume-unchanged or skip-worktree flag (`uncommitted changes`). A Git call that fails
refuses with `git failed`. In Git it moves with `git mv`, so the next commit records an exact rename; outside Git it uses
a plain rename. It creates `docs/archive` when missing, and removes it again if the move fails. It prints
`archived: <target relative to the working directory>`, exit 0, and never commits. Source proof after the move is
unchanged (exact renames).

### Source proof

Per gate, for a gate whose content matches the record:

- `chat` in a Git work tree: the record has no uncommitted change, and the newest commit among the last 100 that
  `git log --first-parent -- approval.json` lists whose `approval.json` holds the gate's current entry while its first
  parent's does not, changed no other file than `approval.json` against its first parent (a merge is listed when it
  brought the record; one that brought only the record is record-only). Entries are compared as parsed JSON.
  A commit without a visible parent proves only when its commit object names none: a shallow boundary does not.
  When that commit moved the record unchanged from another path (an exact rename, as archiving the folder does), the
  search continues from its first parent at the old path. Otherwise, when it is a merge with exactly two parents whose
  second parent's record at the same path holds the same entry, the search continues from that second parent at the
  same path, so a side branch's record-only commit proves a merge that also brought its work. An octopus merge, or a
  merge whose entry differs from its second parent's, proves nothing. At most 10 such hops. Paths are compared from the
  repository root whatever `diff.relative` says, and a submodule change counts whatever `diff.ignoreSubmodules` says.
  No uncommitted change means the work-tree record, parsed with its whole content (both gates), equals the record in
  `HEAD`, and the index entry's blob equals `HEAD`'s blob; the helper runs no `git status`, which can run programs a
  repository configures, and sees an edit that Git's assume-unchanged or skip-worktree flag hides. Otherwise
  `unverified (record not committed alone)`, or `(record not committed)` when the record has an uncommitted change or
  no such commit is among the 100.
- `PR #<n>`: the GitHub CLI (the delegation check's `gh` lookup and configuration, `api --hostname github.com
  repos/<slug>/pulls/<n>` with the slug of `origin`) reports pull request `<n>` of that repository merged, its merge
  commit is present locally and an ancestor of `HEAD`, and at that commit the bound files (`intent.md`,
  read in the folder that `intent.md` was renamed from exactly when the folder moved since,
  `plan.md`, and `spec.md` when present, as the gate binds them) are exactly the recorded set, each a blob of mode
  100644 or 100755 of at most 1 MiB, and give the recorded digest. An open or closed pull request, another repository,
  an unreachable `gh`, a missing or non-ancestor merge commit, another set or another digest gives
  `unverified (<reason>)`. A merge commit whose bound file contains U+FFFD is refused.
- Outside Git: `unverified (no git)`, only when no repository is on disk from the folder up. A Git that cannot run or
  read the repository gives `unverified (git failed)`, which the Git-free exception does not cover.

Git runs in the folder without inherited `GIT_*` variables, with replacement objects, grafts, lazy fetch and optional
locks off, no pager, the commit graph off and `core.fsmonitor` off. The record proves content and that it was
committed alone; who approved is proven only by the conversation or the merged pull request.

### Archived files

`approval <file>...` (the form for documents that carry a Status line, used for archived folders) prints one line per
file, `<file>: <result>`, and exits 0 only when every result is `approved`, else 1; no file is a usage error. For each
file:

1. The path must be local: network-shaped paths and links whose text is network-shaped are refused, and a missing
   component gives `invalid (not found)`; others give `invalid (not a local path)`.
2. It is read through one descriptor as a plain file of at most 1 MiB (`invalid (larger than 1 MiB)`,
   `invalid (not a plain file)`, else the error code), and must decode as UTF-8 (`invalid (not UTF-8)`). A BOM stays part of the content.
3. CRLF becomes LF and the text is split into lines. Line 1 must start with `# ` (after an optional BOM), else
   `invalid (line 1 is not a "# " title)`.
4. The first non-blank line after line 1 is the Status line. It must be exactly `Status: draft` or match
   `^Status: approved (\d{4}-\d{2}-\d{2}) by (.+) \((chat|PR #[1-9]\d*)\); sha256 ([0-9a-f]{64})$`, else
   `invalid (no valid Status line after the title)`. Another line of either form anywhere gives
   `invalid (duplicate Status line)`, also inside a code block: lines are compared whole, so a document that quotes
   a Status line indents it or puts other text on its line.
5. `Status: draft` gives `draft`.
6. Otherwise the hash input is the LF text without the Status line and its newline; when the Status line is the last
   line, the text before it plus one `\n`. Its SHA-256 in lowercase hex equal to the recorded hash gives `approved`,
   else `stale`.

`approval --hash` does not exist. The helper reads the working tree, so an uncommitted edit after approval is
`stale`. It checks content, not who approved it or when: the date is checked only for its shape.

## Delegation check

A tripwire around one delegated agent, not isolation: it sees changes in recorded local paths and listed GitHub
records, within the limits it prints.

`delegation-check before [--state-dir <absolute-directory>]`, run in the work tree before the agent starts:

- Uses Git (with `GIT_CONFIG` removed, no pager, no lazy fetch) to find the work tree, Git directory, common directory,
  hooks path and every config file (system, global, includes); refuses network paths, link-containing hooks paths and
  unsupported includes. It snapshots those paths and, through `gh` with the origin's GitHub slug, the branch and tag
  refs and the Issues, Issue comments and PR review comments updated since the server's time minus 10 minutes.
- Success prints `token <16 hex>.<sha256 of the manifest>` and a `limits:` line (host code, same-user races, mapped
  drives, inherited Windows ACL, changes outside recorded paths), and writes the manifest, mode 0600, to the state
  directory: `--state-dir` when given, else `%LOCALAPPDATA%\devflow-delegation-check` on Windows or
  `<os.tmpdir()>/devflow-delegation-check` elsewhere.
- A supplied state directory must be an absolute local path without links that overlaps neither the work tree nor Git
  state, including the primary checkout of a linked worktree. On POSIX any state directory must be the user's, with no
  group or other permissions.
- Before writing, it removes manifests older than 7 days in that directory that carry its writer mark and shape for
  that directory; any other file stays.
- Without a GitHub origin the check is local-only: Git reports no `origin` remote; or the URL, not in Git's
  `<transport>::<address>` helper form, is a local path as Git decides it (no colon, a slash before the first colon, a
  drive letter) or `file://`; or it is a plain `scheme://[user@]host[:port][/path]` (HTTP(S), SSH, Git) or
  `[user@]host:path` (a user of letters, digits and `._~-`, plus `:` in a scheme URL; a host name, or a scheme URL's
  bracketed IPv6 address; a path without `%`, `@`, `[`, `]` or a backslash) whose host is not `github.com` or a
  subdomain. A plain URL with a GitHub host but no readable
  slug, such as one with a port, gives `UNVERIFIED remote unsupported GitHub origin`; any other form, which Git, curl
  and URL parsers could read as different hosts, `UNVERIFIED remote unsupported origin URL`. An SSH host alias for
  GitHub is not recognized. Local-only: the manifest marks the remote part not applicable, no `gh`
  runs, and the token and `limits:` line print as usual.
- When the local part cannot be recorded it prints `UNVERIFIED local <reason>`; when the remote part of a GitHub
  origin cannot (no usable `gh`, a failed request), or `origin` cannot be read for another reason,
  `UNVERIFIED remote <reason>`. Neither writes a manifest or gives a token. A `hint:` line follows when a sandbox's
  access or network denial is the likely cause.
- It exits 0 in all these cases.

`delegation-check after <token> [--state-dir <absolute-directory>]`, run after the agent's final result:

- Runs no Git, since Git run after the agent could start a program the agent planted. It opens only recorded paths and
  new entries under recorded folders, follows no changed link and refuses network paths. A `gh` found through a link
  is rehashed at its final file before it runs.
- The token must match the manifest's name and digest, the same state directory and the same work tree (the current
  directory inside the recorded root or caller path, without a nested checkout).
- Output: `local: unchanged` or `local: changed` followed by `changed: <tree|git|hooks|config> <path>` lines; then
  `remote: unchanged`, `remote: changed <heads|tags|issues|issueComments|pullComments> <ids>`,
  `remote: unverified <reason>`, `remote: skipped (local change)` (when a Git, config or hooks path changed) or, for a
  local-only manifest, `remote: not applicable (no GitHub origin)`; an
  optional `hint:` line; and a final verdict line: `UNCHANGED`, `LOCAL_CHANGE` (any local change), `REMOTE_CHANGE` or
  `UNVERIFIED remote`.
- A completed run deletes the manifest. When the local comparison cannot finish it prints
  `local: unverified <reason>`, `remote: skipped (local unverified)` and `UNVERIFIED local` and keeps the manifest,
  so `after` can run again with the same token; a missing manifest gives
  `verification manifest unavailable in this execution environment`.
- It exits 0 in all these cases; a malformed argument list is a usage error.

The caller reads the verdict as [Delegation](../../skills/devflow/references/delegation.md) says.

## Merge impact

`merge-impact <base-sha> <candidate-sha> <protected-sha> [...]` tells whether merging the candidate would also merge
commits of other protected PRs. Every argument is a full 40- or 64-digit lowercase commit ID, with at least one
protected head; otherwise it is a usage error.

- Git runs without inherited `GIT_*` variables, with replacement objects, grafts, lazy fetch, optional locks and the
  commit graph off.
- A shallow repository, an input that is not a locally available commit, or a failed graph or ancestry query gives
  `{"status":"hold","base","candidate","reason"}` and exit 1.
- Each protected head is classed: `already-present` (an ancestor of the base), `included` (an ancestor of the candidate
  only), `overlap` (shares a commit with the candidate that the base lacks) or `separate`.
- Any `included` or `overlap` gives `status: "hold"` with
  `reason: "candidate includes protected commits absent from base"` and `protectedCommits`, exit 1; otherwise
  `status: "ready"` with `protectedCommits`, exit 0. Output is one JSON line.

The command compares ancestry, not diffs: compare diffs when cherry-picks or squashes matter. When and how Deploy runs it
is in [repository](repository.md#protect-open-prs-from-indirect-merges).
