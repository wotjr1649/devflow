# Intent: Approve a change folder with one helper-written record

Status: approved 2026-12-11 by owner (chat); sha256 4c292da6341aaf4f4e2cbc204d14865f7e050cb9d66049e88655948f4ddcd545

Issue: #420

## Problem

Each change document carries its own Status line with a SHA-256 of its content. Three gaps remain:

- Re-approving an edited intent after the plan was approved leaves the plan `approved`, though it was written against
  the old intent (#420). Catching it would need each document to quote the hashes of the documents it depends on,
  which the agent then rewrites on every approval.
- A `PR #<n>` approval source is trusted only after a merge the model must look up, and nothing links a change folder
  to its PRs (#421).
- The model writes and checks the hash lines itself. A shell recipe in Design hashed other bytes than the helper (#417),
  and every session reads hash lines it cannot verify by eye.

The owner rejected adding upstream hashes to document bodies: maintaining them costs edits and tokens without fixing
the structure.

## Outcome

- A change folder has at most one approval record, written only by the helper when the user approves a gate. Document
  bodies hold no Status or hash line.
- Two gates: `intent` binds intent.md; `design` binds intent.md, spec.md when present and plan.md as one set. Any
  edit to a bound document voids its gate, so an intent re-approved after design leaves the design gate stale and
  Build holds until the user approves the design again.
- One read-only helper command reports each gate as approved, missing, stale or unverified, and whether Build may
  start; the stage table and Build read its verdict instead of checking hashes themselves.
- A `PR #<n>` source counts only when the helper confirms that PR merged; without that confirmation the gate is
  `unverified`, which holds like a draft.
- Git-free work keeps working: the record binds content, not commits.

## Affected users and systems

The helper `skills/devflow/scripts/devflow-check.cjs`, `docs/specs/checks.md`, `docs/specs/workflow.md` (Approval,
Stage), the entry and the Design, Build and Deploy stage files, the Design templates, README, `tests/`, the behavior
eval cases and fixtures that check approval, and projects that adopt devflow.

## Constraints

- The entry stays within its 700-token cap and each stage file within 600; the record format lives in `checks.md`.
- Only the user approves; the helper writes a record only on the agent's command after the user approved the named
  gate in the conversation, or for a merged PR. A record grants no authority beyond binding content.
- No network for local verdicts; the PR check uses the existing GitHub CLI path and degrades to `unverified`.
- Archived folders keep their Status lines as history and are not migrated.
- A trust or security change still needs a READY audit of the current design set before Build.

## Decisions

- 2026-12-11, owner: one approval record per change folder written by the helper, instead of upstream hashes in
  document bodies, because it needs no hand-maintained hashes and voids dependent approval structurally.
- 2026-12-11, owner: this change is consequential and starts from an intent.
- Proposed: the record is `docs/changes/<id>/approval.json`, holding per gate the digest of the sorted set of bound
  file names and LF-normalized contents, the date, approver and source.
- Proposed: `approve <folder> intent|design --by <name> --source chat|PR#<n>` writes it; `approval <folder>` reports
  it; the commit that writes it changes only that file.
- Proposed: `approval <file>...` keeps reading Status lines for archived documents only.
- Proposed: this change's own intent and design are approved with the current Status lines, since the new gate does
  not exist yet.

## Open questions

- Should a minor wording fix to a bound document be allowed without re-approval (for example, a whitespace-only
  change)? Proposed: no; any byte change voids the gate, as now.
- Should the READY audit of a trust or security change be recorded in the approval record, or stay in the PR body?
  Proposed: stay in the PR body, naming the design digest it audited.

## Acceptance criteria

- `approve` then `approval <folder>` reports the intent gate approved, and the design gate approved after the design
  set is approved; `tests/devflow-check.test.js` covers both.
- Editing intent.md after the design gate is approved makes `approval <folder>` report the design gate stale and exit
  non-zero, also when the intent gate is approved again; a test covers it.
- A `PR #<n>` source reports approved only when the helper sees that PR merged, and `unverified` when it is open or
  the check cannot run; tests with a fake `gh` cover all three.
- The Design templates hold no Status line, the stage files name only helper commands for approval, and
  `node tests/devflow-token-budget.cjs` passes.
- The behavior cases that check approval and the gate use the record, `node tests/eval-fixture.cjs smoke` passes, and
  a paid behavior rerun within a ceiling the owner approves passes.
- Archived documents still report `approved` with `approval <file>`.

## Scope, exclusions, dependencies and permissions

In scope: the helper, the specs above, the entry and stage files, templates, tests, eval cases and README. Out of
scope: archived folders, hooks, GitHub settings, linking PRs to folders beyond the approval source (the rest of #421).
The paid behavior rerun needs the owner's approval of its ceiling. The routing measurement the owner approved waits for
this change.
