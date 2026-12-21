# Delegation check contract

This spec owns `delegation-check before|after` of the helper: its arguments, outputs, exit codes and algorithms. [Checks](checks.md) owns the rest of the helper.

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

