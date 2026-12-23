# Checks contract

This spec owns the helper `skills/devflow/scripts/devflow-check.cjs` (its commands, record, digest, outputs and path rules;
tests in `tests/devflow-check.test.js`) and the pull request gate `skills/devflow/scripts/devflow-gate.cjs` (tests in
`tests/devflow-gate.test.js`).

Contents: [Running it](#running-it) · [Commands](#commands) · [Record](#record) · [Digest](#digest) · [approval](#approval) ·
[approve](#approve) · [Paths](#paths) · [Gate](#gate)

## Running it

- Run `node "<devflow skill directory>/scripts/devflow-check.cjs" <command> ...` from the project root with a relative
  folder, the helper path quoted for spaces: the directory of the loaded devflow `SKILL.md`, which a stage `SKILL.md`
  names as `../devflow`. An unknown path holds that check only; the helper is never found by searching, because a found
  path grants no authority.
- It is one self-contained file (Node.js 24 or later, no dependencies) that loads `fs`, `path` and `crypto` alone, in at
  most 200 lines. It runs no Git and no `gh`, uses no network and reads no project profile or work record.
- Exit 0 writes the output to stdout; any other exit writes it to stderr. An unexpected exception prints
  `failed: <message>` and exits 1.

## Commands

`approval <folder>` and `approve <folder> <digest> --by <name>`. Anything else prints the usage and exits 2.
Approval authority is in [workflow](workflow.md#approval); the helper checks content, and a record grants no authority
beyond binding content.

## Record

`approval.json` in the change folder, written only by `approve`:

```json
{"version": 2, "digest": "<64 hex>", "date": "YYYY-MM-DD", "by": "<name>"}
```

`date` is the local date; `by` is non-empty text without control characters. A version 2 record with a missing, extra or
malformed field is unusable, as is any other version or text that is not JSON. A record of version 1 is read through the
`digest` of its `design` gate and nothing else; without that gate it counts as no approval. `approve` always writes
version 2.

## Digest

A change folder binds `contract.md`. A folder without it that holds `intent.md` or `plan.md` is an older one and binds
`intent.md`, `plan.md` and `spec.md` when it exists; any other folder is read as a contract folder. `contract.md` beside
one of the three is `invalid (contract.md: next to <name>)`.

The digest is SHA-256 in lowercase hex over the bound documents, in that order, each as the name, LF,
the byte length in decimal, LF and the content, with CRLF read as LF. Bytes are hashed as they are; no decoding takes
place, and a BOM stays content. File names, that of the record included, are matched exactly as the folder lists them, on
every system. An entry whose name differs from one of these five only in case makes the folder
`invalid (<name>: name differs in case)` before any other state, and `approve` refuses it, because on some systems it
opens as that file. The names are part of the input, so adding or removing `spec.md` changes the digest and the record needs no
file list. Reference vectors in the tests pin it.

## approval

`approval <folder>` prints two lines, `approval: <state>` and `build: ready` or `build: hold`:

| State | When |
|---|---|
| `approved <digest>` | the record's digest equals the current one |
| `missing <digest>` | no approval; without the digest and with `(<file>: not found)` while a required document does not exist |
| `stale <digest>` | the digests differ; `stale (<file>: not found)` when a required document is gone |
| `invalid (<file>: <reason>)` | the record or a document cannot be used; followed by ` <digest>`, the current one, when the record is a plain file that is not a valid record or is over 1 MiB and every document can be used, so `approve` can replace it |

It exits 0 for the first three, because each is an answer, and 1 for `invalid`. Callers read the `build:` line, never the
exit code, for readiness. A `refused:` line and exit 1 replace both lines when the folder itself is refused.

## approve

`approve <folder> <digest> --by <name>` writes the record when `<digest>` equals the current digest, then prints what
`approval` prints. It replaces an earlier plain-file record, also an invalid one, by a temporary file created exclusively
in the folder (`approval.json.<16 hex>.tmp`) and a rename. A record that is not a plain file is refused. Otherwise it
prints `refused: <reason>`, exits 1 and writes nothing.

## Paths

The folder is resolved against the working folder. A result that starts with two slashes or backslashes is refused before
any file call. Below the working folder, or from the drive or file system root for a folder outside it, each component is
checked with `lstat` in order and must be a plain directory; the record and the documents must be plain files of at most
1 MiB. A link or junction is never followed: on the folder's path it gives `refused: <component> is a link`, as the record
or a document `invalid (<file>: link)`. A folder that does not exist gives `refused: not found`. Whether a folder lies
below the working folder is decided by `path.relative`.

## Gate

`devflow-gate.cjs <base> <head>` says whether a pull request needs an approval and, if it does, whether its change folder
holds one. It runs in the project's repository on the merge commit the pull request checks out (`HEAD^1 HEAD`), with the
pull request body in `PR_BODY`. A project needs only the two scripts, side by side, Node and Git. The author of the pull
request controls what it judges, so it reads the two commits and never the working folder, passes Git an argument array
and only reads, and runs the helper on a temporary copy of the named folder's bound files and record, which it removes.
Exit 0 passes, 1 fails with the reason, and 2 is a wrong call, a Git error or an unexpected failure.

Changed paths are those that differ between the two commits; a rename counts as both paths, and no submodule is ignored.
A *change folder* is a folder directly under `docs/changes/` or `docs/archive/`, and a *touched* one holds a changed path
and was not already archived on the base. It always fails on:

- a link or submodule added or changed directly under one of the two, or in place of one or of `docs`, in any case spelling;
- a touched folder that is not `docs/changes/<slug>/` or `docs/archive/YYYY-MM-DD-<slug>/` in that spelling;
- a list of the base or of the head that is not a plain file or holds a line that is not a plain path.

**The list.** `docs/risk-paths.txt` holds one path from the root per line, which covers that file or folder and everything
below, compared without case. `#` starts a comment; blank lines and spaces around a path are ignored. A plain path has no
`*`, `?`, `[`, `]`, backslash, control character or byte that is not UTF-8, and no empty, `.` or `..` part. The list itself
is always listed, and a base without a list lists nothing else. The base's list decides; the head's is only checked.

**Without a `Change:` line** it passes when no folder is touched and no changed path is listed, and otherwise fails,
naming them.

**With `Change: <id>`** at the start of a line, more than one such line, an id that is not a lowercase kebab slug or a
touched folder with another id fails. A change is *finished* when the base's `docs/changes/<id>/` holds `contract.md` and
no file `open`, and the head's `contract.md` is the same, with CRLF read as LF. Then, in order:

1. `open` added to a finished change fails.
2. When every changed path lies in the change's folders, it passes without reading an approval.
3. The head must hold exactly one folder of the id, in `docs/changes/` or `docs/archive/`.
4. An id the base holds only archived fails, as does a removed `contract.md` and a finished change. So an older folder
   counts while it is in `docs/changes/` on the base or is new in the pull request.
5. The folder's bound files and record must be plain files, and the helper must print `build: ready`.
