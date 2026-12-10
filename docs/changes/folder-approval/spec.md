# Spec: Approve a change folder with one helper-written record

Status: draft

## Goal

Approval of a consequential change binds the reviewed set of change documents through one record the helper writes,
so no document body carries a Status or hash line and an edit voids every gate that bound it
([intent](intent.md)).

## Rules

1. **Record.** A change folder holds at most one `approval.json`, written only by `approve`:
   `{"version": 1, "gates": {"<gate>": {"files": [...], "digest": "<hex>", "date": "YYYY-MM-DD", "by": "<name>",
   "source": "chat" | "PR #<n>"}}}`. Any other shape, an unknown gate or version, or a file over 64 KiB makes every
   gate `invalid`.
2. **Gates.** `intent` binds `intent.md`. `design` binds `intent.md`, `plan.md` and `spec.md` when it exists. A
   gate's files are the ones present when it is approved; they must be plain local files under 1 MiB of valid UTF-8,
   read as the current `approval <file>` reads them.
3. **Digest.** SHA-256 in lowercase hex over, for each bound file in byte order of its name: the name, `\n`, the byte
   length of its LF-normalized content in decimal, `\n`, that content. A BOM stays content.
4. **approve.** `approve <folder> intent|design --by <name> [--pr <n>]` writes the gate with today's local date and
   source `chat` (`PR #<n>` with `--pr`), keeping the other gate, and prints the gate line `approval` would print.
   It refuses, writing nothing and exiting 1, when a bound file is missing or unreadable, or when `design` is asked
   while the `intent` gate is not `approved` for the current intent. It writes through a temporary file and a rename.
   A usage error exits 2.
5. **approval <folder>.** Prints `intent: <state>`, `design: <state>`, then `build: ready` or `build: hold`; exit 0
   only for `build: ready`. A gate's state is:
   - `missing`: no record or no such gate;
   - `stale`: the current bound file set or digest differs from the record;
   - `unverified (<reason>)`: content matches but the source is not proven (rule 6);
   - `approved <digest>`: content matches and the source is proven;
   - `invalid (<reason>)`: rule 1 or rule 2 fails.
   `build: ready` needs both gates `approved`.
6. **Source proof.** In a Git work tree, a `chat` gate is proven when `approval.json` has no uncommitted change and
   the last commit that changed it changed no other file. A `PR #<n>` gate is proven when the GitHub CLI reports that
   pull request merged in the `origin` repository; an open, closed or unreachable PR is `unverified`. Outside Git a
   `chat` gate reports `unverified (no git: confirm with the user)`, which Build treats as the current Git-free rule
   (ask the user once).
7. **Files.** `approval <file>...` keeps its current behavior for documents with a Status line, used for archived
   folders. `approval --hash` is removed.
8. **Documents.** Intent, spec and plan templates and new change documents hold no Status line; `Issue: #<n>` may
   follow the title. A document without a record is a draft.
9. **Gate use.** Plan leaves a draft intent; the user approves the intent and the agent runs `approve <folder>
   intent`. Design leaves spec and plan; the user approves the set and the agent runs `approve <folder> design`.
   Build starts only on `build: ready`. A trust or security change also needs a READY audit naming the current design
   digest, recorded in the PR body.

## Acceptance criteria and assertions

| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| Intent then design approval reports ready | `tests/devflow-check.test.js` "approve and approval report the gates" | a folder with intent and plan, Git commit of the record only | intent and design `approved`, `build: ready`, exit 0 | write any file but `approval.json` |
| An intent edit after design voids design | same file, "an intent edit voids the design gate" | edit intent, `approve intent` again | `design: stale`, `build: hold`, exit 1 | report `ready` |
| A spec added or removed voids design | same file | add `spec.md` after design | `design: stale` | — |
| PR source proven only when merged | same file, fake `gh` | merged, open, gh failing | `approved`, `unverified`, `unverified` | call the network in tests |
| Chat source proven by a record-only commit | same file | record committed with another file; uncommitted record | `unverified` both | — |
| design refuses without a current intent gate | same file | `approve design` with no intent gate | exit 1, no file written | — |
| Malformed record | same file | bad JSON, unknown gate, 64 KiB + 1 | `invalid` for every gate | throw |
| Templates and stage files use the record | `tests/skills.test.js` | templates, entry, Design, Build | no Status line in templates; Design and Build name `approve` and `approval <folder>` | name `--hash` |
| Budgets hold | `node tests/devflow-token-budget.cjs` | skills | exit 0 | — |
| Behavior cases use the record | `tests/evals.test.js`, `node tests/eval-fixture.cjs smoke` | fixtures | approval-given needs an `approval.json` with the intent gate of the unchanged intent; gates read records | grade a Status line |
| Archived documents keep their approval | `tests/devflow-check.test.js` | an archived intent | `approved` | — |

## Contracts changed

- `docs/specs/checks.md`: Approval section rewritten for rules 1-7.
- `docs/specs/workflow.md`: Approval and Stage sections use gates and the record; Git-free text kept.
- `docs/specs/eval.md`: behavior case table for the record.
- `docs/specs/skills.md`: template rules (no Status line).
- Entry, Plan, Design, Build and Test stage files; README.

## Preservation

- Only the user approves; a record grants no authority beyond content (`docs/specs/safety.md` unchanged in meaning).
- Archived folders are not edited; `approval <file>` results for them stay the same (test above).
- `delegation-check` and `merge-impact` unchanged (their tests pass unchanged).
- The entry stays at or under 700 tokens and each stage file under 600.
