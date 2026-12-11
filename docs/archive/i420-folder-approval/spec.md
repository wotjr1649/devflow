# Spec: Approve a change folder with one helper-written record

Status: approved 2026-12-11 by owner (chat); sha256 3496bb135c7ec040bfd7b4ec4b58d1488c606f2ee8f08987281bebc7ce683e00

## Goal

Approval of a consequential change binds the reviewed set of change documents through one record the helper writes,
so no document body carries a Status or hash line and an edit voids every gate that bound it
([intent](intent.md)).

## Rules

1. **Record.** A change folder holds at most one `approval.json`, written only by `approve`:
   `{"version": 1, "gates": {"<gate>": {"id": "<16 hex>", "files": [...], "digest": "<hex>", "date": "YYYY-MM-DD",
   "by": "<name>", "source": "chat" | "PR #<n>"}}}`; `id` is random and new for every `approve`. The helper reads it like a bound document (rule 2) with a 64 KiB limit. Any other
   shape, an unknown gate or version, or a `files` list that is not an allowed set (`["intent.md"]` for `intent`;
   `["intent.md", "plan.md"]` or `["intent.md", "plan.md", "spec.md"]` for `design`) makes every gate `invalid`. The helper reads no path named inside the record.
2. **Gates.** `intent` binds `intent.md`. `design` binds `intent.md`, `plan.md` and `spec.md` when it exists. A
   bound file is a plain local file under 1 MiB of valid UTF-8, refused as `approval <file>` refuses one now.
3. **Digest.** SHA-256 in lowercase hex over, for each bound file in byte order of its name: the name, an LF byte, the
   byte length of its LF-normalized content in decimal, an LF byte, that content. A BOM stays content. A reference
   vector in the tests pins it.
4. **approval <folder>.** Prints one line per gate and a last line, exit 0 only for `build: ready`:
   - `<gate>: missing <current-digest>`: no record or no such gate;
   - `<gate>: stale <current-digest>`: the current bound set or digest differs from the record;
   - `<gate>: approved <digest>`: content matches and the source is proven (rule 6);
   - `<gate>: unverified <digest> (<reason>)`: content matches, the source is not proven;
   - `<gate>: invalid (<reason>)`.
   The last line is `build: ready` when both gates are `approved`, else `build: hold`.
5. **approve.** `approve <folder> intent|design <digest> --by <name> [--pr <n>]` writes the gate only when the current
   digest equals `<digest>`, the one `approval <folder>` showed the user; else it writes nothing and exits 1. It also
   refuses a missing or unreadable bound file, a `design` while the `intent` gate is not `approved` or `unverified`
   for the current intent, and a record that changed between its read and its write. It keeps the other gate as
   stored, writes through an exclusively created temporary file in the folder and a rename, prints the gate line, and
   exits 0. Date is today's local date; source is `chat`, or `PR #<n>` with `--pr`. Usage errors exit 2.
6. **Source proof**, per gate:
   - `chat` in a Git work tree: the record has no uncommitted change, and the newest commit whose `approval.json`
     holds the gate's current entry while its first parent's does not (entries compared as parsed JSON, among the last
     100 commits that changed the file) changed no other file. Otherwise `unverified (record not committed alone)` or
     `(record not committed)`.
   - `PR #<n>`: the GitHub CLI reports pull request `<n>` of the `origin` repository merged, its merge commit is
     present locally and an ancestor of `HEAD`, and at that commit the gate's bound files give the recorded digest. An open, closed or
     unreachable PR, another digest, or a missing commit gives `unverified (<reason>)`.
   - Outside Git: `unverified (no git)`.
   The record proves content and that it was committed alone; who approved is proven only by the conversation or the
   merged PR.
7. **Files.** `approval <file>...` keeps its behavior for documents with a Status line, used for archived folders.
   `approval --hash` is removed.
8. **Documents.** Intent, spec and plan templates and new change documents hold no Status line; `Issue: #<n>` may
   follow the title. A folder without a record is a draft.
9. **Use.** After the user approves the named gate's current content, the agent runs `approve` with the digest it
   showed and commits `approval.json` alone. Build starts on `build: ready`. In Git, an `unverified` gate is approved again with
   `approve` and a record-only commit once the user confirms the current content. Git-free, Build may start when both
   gates are `approved` or `unverified (no git)` and the user confirms once in the session that they approved them.
   A trust or security change also needs a READY audit naming the current design digest, in the PR body or, without a
   PR, the report to the user.
10. **Transition.** Active folders with Status lines are re-approved once with `approve` and their Status lines
    removed in the same change; archived folders are not touched. This change's own documents use Status lines.

## Acceptance criteria and assertions

All rows are in `tests/devflow-check.test.js` unless named.

| Criterion | Input | Expected | Must not |
|---|---|---|---|
| Gates approve in order | intent then design approved with shown digests, each record committed alone | both `approved`, `build: ready`, exit 0 | write any file but `approval.json` |
| Reviewed digest binds the write | file edited after `approval` showed the digest; spec added; spec removed | `approve` exit 1 | write the record |
| Design needs the intent gate | `approve design` with no intent gate; with a stale intent gate | exit 1 | write the record |
| A concurrent change keeps the record | record replaced between read and write | exit 1, the replacement kept | overwrite it |
| Edits void gates | intent edited and re-approved after design; spec added or removed after design | `design: stale`, `build: hold` | report ready |
| Digest vector | fixed files with CRLF, BOM, no final LF | the pinned hex | differ by platform |
| Chat proof per gate | design committed with another file, then an intent-only commit whose other fields repeat the design digest; uncommitted record | design `unverified` | launder by a later commit |
| Re-approval restores proof | that unverified design approved again the same day by the same approver, record committed alone | design `approved` | stay `unverified` |
| PR proof | fake `gh`: merged with same content; merged with other content; merge commit not an ancestor of `HEAD`; open; other repository; failing | `approved` only for the first | use the network |
| Git-free | folder outside Git | `unverified (no git)` both, `build: hold`; `approve design` allowed | — |
| Record boundaries | bad JSON, unknown gate, a disallowed file set, symlinked record, 64 KiB + 1 | `invalid` | follow a link or throw |
| Spec set change is stale, not invalid | design approved without spec, then spec added | `design: stale`, `intent: approved` | mark intent invalid |
| Archived files | an archived intent | `approved` | — |
| Templates and stages | `tests/skills.test.js` | no Status line in templates; entry, Design and Build name `approve` and `approval <folder>`; Build holds Git-free until the user confirms once, and re-approves an unverified gate in Git | name `--hash` |
| Budgets | `node tests/devflow-token-budget.cjs` | exit 0 | — |
| Fixtures | `tests/evals.test.js`, `tests/eval-fixture.test.js`, `node tests/eval-fixture.cjs smoke` | folder verdicts; approval-given grades `approval.json` with the unchanged intent's digest; approval-not-given forbids creating it | grade a Status line |
| Behavior run | paid, owner's ceiling | every run case passes | — |

## Contracts changed

- `docs/specs/checks.md`: Approval section for rules 1-7.
- `docs/specs/workflow.md`: Approval and Stage sections for gates, rule 9 and 10.
- `docs/specs/eval.md`, `docs/specs/skills.md`, `docs/specs/safety.md` where they name Status lines.
- Entry, Plan, Design, Build and Test stage files, the Delegation reference if it names approval; README.

## Preservation

- Only the user approves; a record grants no authority beyond content.
- Archived folders are not edited and `approval <file>` results for them stay the same.
- `delegation-check` and `merge-impact` tests pass unchanged.
- The entry stays at or under 700 tokens by replacing its Status text, and each stage file under 600.
