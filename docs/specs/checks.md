# Checks contract

This spec owns the helper `skills/devflow/scripts/devflow-check.cjs`: its commands, arguments, outputs, exit codes and
the algorithms they implement. Tests: `tests/devflow-check.test.js`.

Contents: [Running it](#running-it) · [Approval](#approval) · [Delegation check](#delegation-check) ·
[Merge impact](#merge-impact)

## Running it

- Run `node "<directory of the loaded SKILL.md>/scripts/devflow-check.cjs" <command> ...`, the path quoted for spaces.
  An unknown path holds that check only; the helper is never found by searching, because a found path grants no
  authority.
- The helper is self-contained (Node.js 22 or later, no dependencies) and reads no project profile or work record.
  `delegation-check` and `merge-impact` need Git 2.45 or later, the first with lazy fetch off.
- Exit 0 writes the output to stdout; any other exit writes it to stderr. Exit 2 is a usage error (an unknown command
  prints the usage). An unexpected exception prints `failed: <message>` and exits 1.
- On Windows it sets `NoDefaultCurrentDirectoryInExePath`, so a checkout cannot supply `git.exe` or `gh.exe`.
- The two safety checks keep the verdicts, refusals and output of the state tool they replace, except for the removed
  coupling: a missing profile no longer refuses, and no work record is read or watched. A snapshot is evidence for one
  delegation, never memory.

## Approval

`approval <file>...` prints one line per file, `<file>: <result>`, and exits 0 only when every result is `approved`,
else 1; no file is a usage error. For each file:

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

`approval --hash <file>...` prints `<file>: <hex>` per file, the hash of step 6 whatever its Status line holds, for
the approved line; an invalid file prints its `invalid` result. It exits 0 only when every file was hashed, else 1.

The helper reads the working tree, so an uncommitted edit after approval is `stale`. It checks content, not who
approved it or when: the date is checked only for its shape. Approval authority is in
[workflow](workflow.md#approval).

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
- When the local part cannot be recorded it prints `UNVERIFIED local <reason>`; when the remote part cannot (no
  GitHub origin, no usable `gh`, a failed request) `UNVERIFIED remote <reason>`. Neither writes a manifest or gives a
  token. A `hint:` line follows when a sandbox's access or network denial is the likely cause.
- It exits 0 in all these cases.

`delegation-check after <token> [--state-dir <absolute-directory>]`, run after the agent's final result:

- Runs no Git, since Git run after the agent could start a program the agent planted. It opens only recorded paths and
  new entries under recorded folders, follows no changed link and refuses network paths. A `gh` found through a link
  is rehashed at its final file before it runs.
- The token must match the manifest's name and digest, the same state directory and the same work tree (the current
  directory inside the recorded root or caller path, without a nested checkout).
- Output: `local: unchanged` or `local: changed` followed by `changed: <tree|git|hooks|config> <path>` lines; then
  `remote: unchanged`, `remote: changed <heads|tags|issues|issueComments|pullComments> <ids>`,
  `remote: unverified <reason>` or `remote: skipped (local change)` (when a Git, config or hooks path changed); an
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
