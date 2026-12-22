# Checks contract

This spec owns the helper `skills/devflow/scripts/devflow-check.cjs`: its commands, record, digest, outputs and path rules.
Its tests are in `tests/devflow-check.test.js`.

Contents: [Running it](#running-it) · [Commands](#commands) · [Record](#record) · [Digest](#digest) · [approval](#approval) ·
[approve](#approve) · [Paths](#paths)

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

SHA-256 in lowercase hex over `intent.md`, `plan.md` and `spec.md` when it exists, in that order, each as the name, LF,
the byte length in decimal, LF and the content, with CRLF read as LF. Bytes are hashed as they are; no decoding takes
place, and a BOM stays content. File names, that of the record included, are matched exactly as the folder lists them, on
every system. An entry whose name differs from one of these four only in case makes the folder
`invalid (<name>: name differs in case)` before any other state, and `approve` refuses it, because on some systems it
opens as that file. The names are part of the input, so adding or removing `spec.md` changes the digest and the record needs no
file list. Reference vectors in the tests pin it.

## approval

`approval <folder>` prints two lines, `approval: <state>` and `build: ready` or `build: hold`:

| State | When |
|---|---|
| `approved <digest>` | the record's digest equals the current one |
| `missing <digest>` | no approval; without the digest and with `(<file>: not found)` while `intent.md` or `plan.md` does not exist |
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
