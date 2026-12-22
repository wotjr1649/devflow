# Spec: One approval record and a minimal helper

## Goal
Reduce the helper to the approval record and align the contracts with it, for the [intent](intent.md).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| 1 | `tests/devflow-check.test.js` | a folder without a record; approved; then one byte changed, `spec.md` added, `spec.md` removed, `plan.md` removed | `missing`, `approved`, then `stale` each time; `build: ready` only for `approved` | report `approved` for any changed set; treat CRLF as a change |
| 1 | same | a record that is not JSON, has another version, a missing or extra field, a wrong digest shape, or is a link; a bound file that is a directory, a link or over 1 MiB; after approval, a `Spec.md` added, or the record renamed `Approval.json` | `invalid (<file>: <reason>)`, `build: hold`, exit 1 | read through the link |
| 2 | same | `approve` with the current digest; with another digest; without `--by`; with a missing `plan.md` | a version 2 record; exit 1; exit 2; exit 1 | create or change `approval.json` in the last three |
| 2 | same | `approve` over a record that is a link or junction | `refused: ...`, exit 1 | change the link or its target |
| 3 | same | every `docs/archive/*/approval.json` in the repository | `approved` | rewrite a record |
| 3 | same | a version 1 record holding only the `intent` gate | `missing <digest>` | `build: ready` |
| 4 | same | the helper's source | at most 200 lines; requires only `fs`, `path` and `crypto`; no `fetch`, `import(`, `Function(`, `eval` or `process.binding` | |
| 4 | same | a UNC argument; a folder, or a parent below the working folder, that is a link or junction; a folder that does not exist | `refused: ...`, exit 1 | open the target (spied file system calls) |
| 5 | same, `tests/skills.test.js` | `stage`, `archive`, `merge-impact`, `delegation-check`, `approval a b`, `approve <folder> intent <digest>` | usage, exit 2; no file under `skills/`, `docs/specs/`, `docs/development.md` or `README.md` names them, matched as command forms such as `archive <folder>` or "the helper's `stage` command"; the design record and research notes may, as history | |
| 6 | `tests/change-approval.test.js` | the workflow file; an unapproved, an approved, a stale and an archived folder on a merge commit | types `opened, synchronize, reopened, edited`; `contents: read` alone; fail, pass, fail, pass | need a token |
| 7 | `tests/skills.test.js` | the skill files | the rows and sentences below | keep the replaced sentences |
| 8 | `node --test tests/*.test.js`, `node tests/devflow-token-budget.cjs` | the head | 0 failures; every limit kept | |

## Contracts changed

### docs/specs/checks.md
Rewritten; `docs/specs/delegation-check.md` is deleted.

**Commands.** `approval <folder>` and `approve <folder> <digest> --by <name>`. Anything else prints the usage and exits 2.

**Record.** `approval.json` in the change folder: `{"version": 2, "digest": "<64 hex>", "date": "YYYY-MM-DD", "by": "<name>"}`.
`date` is the local date; `by` is non-empty text without control characters. A version 2 record with a missing, extra or malformed field is unusable. A record of version 1 is read through the
`digest` of its `design` gate and nothing else; without that gate it counts as no approval. `approve` always writes version 2.

**Digest.** Unchanged from the former `design` gate: SHA-256 over `intent.md`, `plan.md` and `spec.md` when it exists, each as name, LF,
byte length, LF, content, with CRLF read as LF. File names, that of the record included, are matched exactly as the folder lists them, on every system. An entry whose name
differs from one of these four only in case makes the folder `invalid (<name>: name differs in case)` before any other state, and `approve` refuses it, because on some systems it opens as that file. The names are part of the input, so adding or removing `spec.md` changes the
digest and the record needs no file list. Bytes are hashed as they are; no decoding takes place.

**`approval`.** Prints two lines, `approval: <state>` and `build: ready` or `build: hold`:

| State | When |
|---|---|
| `approved <digest>` | the record's digest equals the current one |
| `missing <digest>` | no approval; without the digest and with `(<file>: not found)` while `intent.md` or `plan.md` does not exist |
| `stale <digest>` | the digests differ; `stale (<file>: not found)` when a required document is gone |
| `invalid (<file>: <reason>)` | the record or a document cannot be used |

It exits 0 for the first three, because each is an answer, and 1 for `invalid`. Callers read the `build:` line, never the
exit code, for readiness. A `refused:` line and exit 1 replace both lines when the folder itself is refused.

**`approve`.** Writes the record when `<digest>` equals the current digest, then prints what `approval` prints. It replaces an
earlier plain-file record, also an invalid one, by a temporary file created exclusively in the folder and a rename. A record that is not a
plain file is refused. Otherwise it prints `refused: <reason>`, exits 1 and writes nothing.

**Paths.** The folder is resolved against the working folder. A result that starts with two slashes or backslashes is
refused before any file call. Below the working folder, or from the drive or file system root for a folder outside
it, each component is checked with `lstat` in order and must be a plain directory; the record and the documents must be plain files of at most 1 MiB. A link
or junction is never followed: on the folder's path it gives `refused: <component> is a link`, as the record or a document `invalid (<file>: link)`. A folder that
does not exist gives `refused: not found`. Whether a folder lies below the working folder is decided by `path.relative`.

**Removed.** The gates `intent` and `design`, the source, chat and pull request proof, `unverified`, `deferred`, the lock, `--pr`,
`--commit`, `stage`, `archive`, `approval <file>` for Status lines, `delegation-check`, `merge-impact`. The helper runs no Git and no `gh`.

### docs/specs/workflow.md
- **Approval.** One approval binds all documents of the folder. An edit makes it `stale`, which holds Build and the merge
  until the owner approves again. Re-approval shows the diff since the commit that last changed `approval.json`, or says that no approved copy
  is available and shows the documents. The record is committed with the documents right after `approve`, when commits are authorized; when a document was
edited in between, no approved copy is available. It proves content, not who approved: the owner's approval is in
  the conversation or the pull request. Removed: single-gate requests, record-only commits, source proof, Git-free `unverified`.
- Without Git, a record in a folder that was copied, downloaded or received from elsewhere counts only after the user confirms it once.
- The audit of a trust or security change names the current digest and is recorded in the pull request body or, without one, the report.
- **Stage determination.** `approval <folder>` replaces `stage`, for a change whose folder is in the working copy; a review or a readiness question about a folder
  that is only on another branch goes to its stage, and Deploy checks it on that head. A missing document or `missing` means Plan or Design,
  `stale` or `invalid` means Design, `refused:` is reported and stops, `approved` means Build or later, which the branch diff and the pull request decide.
- **Delegation.** No before-and-after check. A read-only delegate that changed a file, or a change outside the brief,
  voids the result until explained. The brief names the branch and says whether the implementer may commit.
- A session that neither wrote the change nor briefed its implementation is an independent reviewer and needs no further delegate. A session with the
  author's context stays same-context.

### docs/specs/repository.md
- `change-approval` is its own workflow file, run on `pull_request` into `main` with the types `opened`, `synchronize`, `reopened` and
  `edited`, with `contents: read` and a checkout depth of 2, and one run per pull request at a time (a newer event cancels the older run). After a body edit only the run of the latest
  event counts; an earlier run is not started again. It decides by the `build: ready` line. The token paragraph is removed. The rules for the `Change:` line stay.
- Protecting other open pull requests: for each protected head, after fetching the exact commits into a complete clone,
  `git rev-list --count <candidate> ^<base>` and the same command with `^<protected>` added must print the same number.
  A difference means the candidate carries that pull request's commits. A difference or a failed command holds the merge.

### docs/specs/skills.md
The entry has three references; `references/approval.md` is deleted. The budget table drops its row. The delegation reference holds
the brief and the model tier. The core's review trigger is a consequential change or a pull request.

### Skills
| File | Change |
|---|---|
| `core.md` | "review a consequential change or a pull request"; Safety adds "A folder confirmed to be outside version control has no branch to verify." `hooks/core.json` is regenerated. |
| entry | For an existing change whose folder is in this working copy, run `approval <folder>` before choosing. `refused:` is reported and stops. The stage table, first match wins: a requested rollback → Deploy; incident or regression → Maintain; a question about status other than merge readiness → report the approval, the branch diff and the pull request, change nothing; new change, or continuing a change whose intent has open questions → Plan; approving documents, or continuing a change that is `missing`, `stale` or `invalid` → Design; continuing an approved change → Build while criteria are unmet, Test while its review is due, else Deploy; review → Test; pull request, merge readiness, archive or deployment → Deploy. The Helper section says to run it from the project root with a relative folder. Gate: a consequential build or merge needs `build: ready`. Handoff sentence per the intent. The draft rule and the `deferred` sentence are removed. |
| Plan | "The draft documents are saved, and committed when the task's commits are authorized." Intent-only approval is removed. |
| Design | One digest, one `approve`, record committed with the documents; where the audit is recorded; an `invalid` reason is reported before asking. The `--commit`, `commit:` and `unverified (no git)` text is removed. |
| Build | Inputs: run `approval <folder>` and continue on `build: ready`, else go to Design. The line that a trust or security change also needs a READY audit naming the current digest stays, pinned by its own assertion. The Branch section stays byte for byte. |
| Test | "When this session neither wrote the change nor briefed its implementation, review it here; otherwise brief a fresh read-only agent." The same-context rule stays. |
| Deploy | `git mv docs/changes/<id> docs/archive/<YYYY-MM-DD>-<id>` when the folder has no uncommitted change and the target does not exist, creating `docs/archive` first when absent (without Git, move the folder); the `rev-list` rule in place of `merge-impact`; the approval check also requires that `git status --porcelain --untracked-files=all -- <folder>` prints nothing, so an uncommitted record does not count. |
| Maintain | A lesson is written only when edits are authorized; global instructions are only proposed. |
| `references/branching.md` | In a folder confirmed to have no Git there is no branch to verify and edits are not held for it; an approval record in a copied or received folder counts only after the user confirms it. |
| `references/delegation.md` | No check section; branch and commit permission in the brief; the core is named as `../core.md`. |

### Other documents
`docs/design/current-decisions.md` and `overview.md` state the new decisions with their reasons and what they replace. `docs/development.md`
drops the delegation and `stage` smoke steps, checks `approval` and `approve` once each and names the new `approve` form for the shell harness. `README.md`, `packaging.md`, `safety.md`, `eval.md` and `eval-behavior.md` follow.

## Preservation
- The digest and the reading of existing records: criterion 3 over the real archive.
- The branch and push rules, the audit rule for trust and security (in Design and in Build's Inputs), and the independent review rule: the existing assertions in `tests/skills.test.js` stay.
- The `Change:` line rules of `change-approval`: their existing tests stay.
- The Working rules of the core: their pinned list stays.
- `AGENTS.md` and the routing line of the project format: not edited.
