# Checks contract

This spec owns the helper `skills/devflow/scripts/devflow-check.cjs` (tests in `tests/devflow-check.test.js`) and the pull
request gate `skills/devflow/scripts/devflow-gate.cjs` (tests in `tests/devflow-gate.test.js`).

Contents: [Running it](#running-it) · [Record](#record) · [Digest](#digest) · [approval](#approval) · [approve](#approve) ·
[Paths](#paths) · [Gate](#gate)

## Running it

- Run `node "<devflow skill directory>/scripts/devflow-check.cjs" <command> ...` from the project root with a relative
  folder. An unknown path holds that check only; the helper is never searched for, because a found path grants no authority.
- It is one file without dependencies (Node.js 24 or later) that loads `fs`, `path` and `crypto` alone, in at most 200
  lines. It runs no Git, uses no network and reads no other record.
- Its commands are `approval <folder>` and `approve <folder> <digest> --by <name>`. Anything else prints the usage and exits 2.
  Exit 0 writes to stdout, any other exit to stderr. An unexpected exception prints `failed: <message>` and exits 1.

## Record

`approval.json` in the change folder, written only by `approve`:

```json
{"version": 2, "digest": "<64 hex>", "date": "YYYY-MM-DD", "by": "<name>"}
```

`date` is the local date; `by` is non-empty text without control characters. A missing, extra or malformed field, another
version and text that is not JSON make it unusable. A version 1 record is read through the `digest` of its `design` gate
only; without that gate it is no approval. The record binds content and grants no authority.

## Digest

A change folder binds `contract.md`. A folder without it that holds `intent.md` or `plan.md` is an older one and binds
`intent.md`, `plan.md` and `spec.md` when it exists; any other folder is read as a contract folder. `contract.md` beside
one of the three is `invalid (contract.md: next to <name>)`.

The digest is SHA-256 in lowercase hex over the bound documents, in that order, each as the name, LF, the byte length in
decimal, LF and the content, with CRLF read as LF and no decoding. Names are matched exactly as the folder lists them. An entry
whose name differs from a bound name or the record's only in case makes the folder `invalid (<name>: name differs in case)`
before any other state, because on some systems it opens as that file. Reference vectors in the tests pin the digest.

## approval

`approval <folder>` prints two lines, `approval: <state>` and `build: ready` or `build: hold`:

| State | When |
|---|---|
| `approved <digest>` | the record's digest equals the current one |
| `missing <digest>` | no approval; `missing (<file>: not found)` while a required document does not exist |
| `stale <digest>` | the digests differ; `stale (<file>: not found)` when a required document is gone |
| `invalid (<file>: <reason>)` | the record or a document cannot be used; followed by ` <digest>`, the current one, when only the record's content is at fault, so `approve` can replace it |

It exits 0 for the first three, because each is an answer, and 1 for `invalid`. Callers read the `build:` line, never the exit
code. A `refused:` line and exit 1 replace both lines when the folder itself is refused.

## approve

It writes the record when `<digest>` equals the current digest, then prints what `approval` prints. It replaces an earlier
plain-file record, also an invalid one, by an exclusively created temporary file in the folder and a rename. Otherwise it prints
`refused: <reason>`, exits 1 and writes nothing.

## Paths

The folder is resolved against the working folder. A result that starts with two slashes or backslashes is refused before any
file call. Each component, below the working folder or from the root for a folder outside it, must be a plain directory by
`lstat`; the record and the documents must be plain files of at most 1 MiB. A link or junction is never followed: it gives
`refused: <component> is a link`, or for the record or a document `invalid (<file>: link)`. A folder that does not exist gives
`refused: not found`. One limit: `lstat` does not report a junction to a volume GUID path as a link, so it is followed. Only a local
user can make one, and Git does not carry it.

## Gate

`devflow-gate.cjs <base> <head>` says whether a pull request needs an approval and, if it does, whether its change folder
holds one. It runs on the merge commit the pull request checks out (`HEAD^1 HEAD`), with the pull request body in
`PR_BODY`. A project needs only the two scripts, side by side, Node and Git. It reads the two commits, never the working
folder, and runs the helper on a temporary copy of the named folder's bound files. Exit 0 passes, 1
fails with the reason, and 2 is a wrong call, a Git error or an unexpected failure.

Changed paths are those that differ between the two commits; a rename counts as both paths.
A *change folder* is a folder directly under `docs/changes/` or `docs/archive/`, and a *touched* one holds a changed path
and was not already archived on the base. It always fails on:

- a link or submodule added or changed directly under one of the two, or in place of one or of `docs`, in any case spelling;
- a touched folder that is not `docs/changes/<slug>/` or `docs/archive/YYYY-MM-DD-<slug>/` in that spelling;
- a list of the base or of the head that is not a plain file or holds a line that is not a plain path.

**The list.** Compare the name `docs/risk-paths.txt` and its entries by applying NFC, uppercase, then lowercase.
Read the unique matching list in each commit. Multiple matches in either commit fail. Each root-relative path covers
itself and its descendants. Use one path per line. `#` starts a comment. JavaScript `trim()` strips edge whitespace, including
U+FEFF. Empty entries are ignored. Lines including comments must be UTF-8 without U+FFFD, U+2028, U+2029 or controls
except tabs and the CR of CRLF. A plain path has no `*`, `?`, `[`, `]`, backslash or tab, and no empty, `.` or `..` part. The list
itself is always listed, and a base without a list lists nothing else. The base's list decides; the head's is only checked.

**Without a `Change:` line** it passes when no folder is touched and no changed path is listed, and otherwise fails,
naming them.

**With `Change: <id>`** at the start of a line, more than one such line, an id that is not a lowercase kebab slug or a
touched folder with another id fails. A change is *finished* when the base's `docs/changes/<id>/` holds `contract.md` and
no file `open`, and the head's `contract.md` is the same, with CRLF read as LF. Then, in order:

1. `open` added to a finished change fails.
2. When every changed path lies in the change's folders, it passes without reading an approval.
3. The head must hold exactly one folder of the id, in `docs/changes/` or `docs/archive/`.
4. An id the base holds only archived fails, as does a removed `contract.md` and a finished change.
5. The folder's bound files and record must be plain files under their exact names, and the helper must print
   `build: ready`.

The gate cannot tell a copied or restored old approval from a new one; review and the owner's look at the merge do.
