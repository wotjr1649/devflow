# Spec: One approval record and a minimal helper

## Goal
Reduce the helper to the approval record and align the contracts with it, for the [intent](intent.md).

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| 1 | `tests/devflow-check.test.js` | a folder without a record; approved; then one byte changed, `spec.md` added, `spec.md` removed, `plan.md` removed | `missing`, `approved`, then `stale` each time; `build: ready` only for `approved` | report `approved` for any changed set; treat CRLF as a change |
| 1 | same | a record that is not JSON, has another version, a wrong digest shape, or is a link; a bound file that is a directory or over 1 MiB | `invalid (<file>: <reason>)`, `build: hold`, exit 1 | read through the link |
| 2 | same | `approve` with the current digest; with another digest; without `--by`; with a missing `plan.md` | a version 2 record; exit 1; exit 2; exit 1 | create or change `approval.json` in the last three |
| 3 | same | every `docs/archive/*/approval.json` in the repository | `approved` | rewrite a record |
| 3 | same | a version 1 record holding only the `intent` gate | `missing <digest>` | `build: ready` |
| 4 | same | the helper's source | at most 200 lines; no `child_process`, `http`, `net`, `eval` | |
| 4 | same | a UNC argument; a folder, a parent below the working folder, or a bound file that is a link or junction | `refused: ...`, exit 1 | open the target (spied file system calls) |
| 5 | same, `tests/skills.test.js` | `stage`, `archive`, `merge-impact`, `delegation-check`, `approval a b`, `approve <folder> intent <digest>` | usage, exit 2; no file under `skills/`, `docs/specs/`, `docs/development.md` or `README.md` names them; the design record and research notes may, as history | |
| 6 | `tests/change-approval.test.js` | the workflow file; an unapproved, an approved, a stale and an archived folder on a merge commit | types `opened, synchronize, reopened, edited`; `contents: read` alone; fail, pass, fail, pass | need a token |
| 7 | `tests/skills.test.js` | the skill files | the rows and sentences below | keep the replaced sentences |
| 8 | `node --test tests/*.test.js`, `node tests/devflow-token-budget.cjs` | the head | 0 failures; every limit kept | |

## Contracts changed

### docs/specs/checks.md
Rewritten; [delegation-check.md](../../specs/delegation-check.md) is deleted.

**Commands.** `approval <folder>` and `approve <folder> <digest> --by <name>`. Anything else prints the usage and exits 2.

**Record.** `approval.json` in the change folder: `{"version": 2, "digest": "<64 hex>", "date": "YYYY-MM-DD", "by": "<name>"}`.
`date` is the local date; `by` is non-empty text without control characters. A record of version 1 is read through the
`digest` of its `design` gate and nothing else; without that gate it counts as no approval. `approve` always writes version 2.

**Digest.** Unchanged from the former `design` gate: SHA-256 over `intent.md`, `plan.md` and `spec.md` when it exists, each as name, LF,
byte length, LF, content, with CRLF read as LF. The names are part of the input, so adding or removing `spec.md` changes the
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
earlier plain-file record, also an invalid one. Otherwise it prints `refused: <reason>`, exits 1 and writes nothing.

**Paths.** The folder is resolved against the working folder. A result that starts with two slashes or backslashes is
refused before any file call. Below the working folder, or from the drive or file system root for a folder outside
it, each component is checked with `lstat` in order and must be a plain directory; the record and the documents must be plain files of at most 1 MiB. A link
or junction is refused without being followed.

**Removed.** The gates `intent` and `design`, the source, chat and pull request proof, `unverified`, `deferred`, the lock, `--pr`,
`--commit`, `stage`, `archive`, `approval <file>` for Status lines, `delegation-check`, `merge-impact`. The helper runs no Git and no `gh`.

### docs/specs/workflow.md
- **Approval.** One approval binds all documents of the folder. An edit makes it `stale`, which holds Build and the merge
  until the owner approves again. Re-approval shows the diff since the commit that last changed `approval.json`, or says that no approved copy
  is available and shows the documents. The record is committed with the documents. It proves content, not who approved: the owner's approval is in
  the conversation or the pull request. Removed: single-gate requests, record-only commits, source proof, Git-free `unverified`.
- A record in a folder that was copied, downloaded or received from elsewhere counts only after the user confirms it once.
- The audit of a trust or security change names the current digest and is recorded in the pull request body or, without one, the report.
- **Stage determination.** `approval <folder>` replaces `stage`: a missing document or `missing` means Plan or Design,
  `stale` means Design, `approved` means Build or later, which the branch diff and the pull request decide.
- **Delegation.** No before-and-after check. A read-only delegate that changed a file, or a change outside the brief,
  voids the result until explained. The brief names the branch and says whether the implementer may commit.
- A session that did not write the change is an independent reviewer and needs no further delegate.

### docs/specs/repository.md
- `change-approval` is its own workflow file, run on `pull_request` into `main` with the types `opened`, `synchronize`, `reopened` and
  `edited`, with `contents: read` and a checkout depth of 2. It decides by the `build: ready` line. The token paragraph is removed. The rules for the `Change:` line stay.
- Protecting other open pull requests: for each protected head, after fetching the exact commits into a complete clone,
  `git rev-list --count <candidate> ^<base>` and the same command with `^<protected>` added must print the same number.
  A difference means the candidate carries that pull request's commits, and holds the merge.

### docs/specs/skills.md
The entry has three references; `references/approval.md` is deleted. The budget table drops its row. The delegation reference holds
the brief and the model tier. The core's review trigger is a consequential change or a pull request.

### Skills
| File | Change |
|---|---|
| `core.md` | "review a consequential change or a pull request"; Safety adds "A folder confirmed to have no Git has no branch to verify." `hooks/core.json` is regenerated. |
| entry | For an existing change, run `approval <folder>` before choosing. The stage table, first match wins: incident or regression → Maintain; a question about status → report the approval, the branch diff and the pull request, change nothing; new change, or an intent with open questions → Plan; approving documents, or continuing a change that is `missing` or `stale` → Design; continuing an approved change, or approved criteria not yet met → Build, then Test; review → Test; pull request, merge readiness, archive, deployment or rollback → Deploy. Gate: a consequential build or merge needs `build: ready`. Handoff sentence per the intent. The draft rule and the `deferred` sentence are removed. |
| Plan | "The draft documents are saved, and committed when the task's commits are authorized." Intent-only approval is removed. |
| Design | One digest, one `approve`, record committed with the documents; where the audit is recorded. The `--commit` and `commit:` text is removed. |
| Build | Inputs: run `approval <folder>` and continue on `build: ready`, else go to Design. The Branch section stays byte for byte. |
| Test | "When this session did not write the change, review it here; otherwise brief a fresh read-only agent." |
| Deploy | `git mv docs/changes/<id> docs/archive/<YYYY-MM-DD>-<id>` when the folder has no uncommitted change and the target does not exist, creating `docs/archive` first when absent (without Git, move the folder); the `rev-list` rule in place of `merge-impact`. |
| Maintain | A lesson is written only when edits are authorized; global instructions are only proposed. |
| `references/delegation.md` | No check section; branch and commit permission in the brief; the core is named as `../core.md`. |

### Other documents
`docs/design/current-decisions.md` and `overview.md` state the new decisions with their reasons and what they replace. `docs/development.md`
drops the delegation and `stage` smoke steps and checks `approval` and `approve` once each. `README.md`, `packaging.md`, `eval-behavior.md` follow.

## Preservation
- The digest and the reading of existing records: criterion 3 over the real archive.
- The branch and push rules, the audit rule for trust and security, and the independent review rule: the existing assertions in `tests/skills.test.js` stay.
- The `Change:` line rules of `change-approval`: their existing tests stay.
- The Working rules of the core: their pinned list stays.
- `AGENTS.md` and the routing line of the project format: not edited.
