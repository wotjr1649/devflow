# Plan: Supersede the 0.20.0 deferred evidence

## Goal
Implement the [spec](spec.md) as one documentation change, archived in its own PR before merge.

## Files and order
1. AC1, AC2, AC3. Apply spec rules 1 to 3 to docs/specs/packaging.md: the section intro, the Assertions sentence and the
   new section. Copy the quoted blocks byte for byte. No other line changes.
2. AC4. Apply spec rule 4 to docs/development.md (Release smoke checklist). Leave docs/specs/eval.md untouched.
3. AC1 to AC5. Run the checks below and fix wording, never a check.
4. Archive: after the independent review has no blocking finding and before merge, move
   docs/changes/deferred-evidence-supersede/ to docs/archive/YYYY-MM-DD-deferred-evidence-supersede/ with `git mv`,
   dated by the moving commit, in the same PR. Move the folder unchanged, `approval.json` included, then check
   `approval docs/archive/YYYY-MM-DD-deferred-evidence-supersede` (the folder form) and prove a pure move with
   `git diff -M100% --name-status`: four R100 entries (intent, spec, plan, approval.json) and nothing else, as in #486. The
   active-folder checks stop applying once it is archived; the AC5 diff then shows the archive instead of
   docs/changes.

## Git
Created from 26cf32a80d2b579bd0fc474e19aa3f6cb9ab2a0b (main), with origin/main (b053988c, the 0.21.0 manifests) merged by a
merge commit, no rebase or force; every diff below uses the merge-base form `origin/main...HEAD`. Branch change/deferred-evidence-supersede, worktree
.work/worktrees/deferred-evidence-supersede. Draft documents are committed first. The change folder is archived inside this same PR, before merge (files step 4). Approval is its own commit
(`approval.json` alone) after the owner approves intent and design together. The PR carries `Change:
deferred-evidence-supersede` and `Refs #<n>` with no closing keyword; the Issue, PR body and owner reports are Korean.
No push, Issue or PR before approval.

## Inputs and conditions
Token counts need tiktoken from the main checkout's tests/node_modules (read-only; none is installed in this
worktree), so run the budget script with `NODE_PATH` set to it. The exact-wording check is a throwaway script that is
not committed: it reads the fenced `text` blocks of spec.md rules 1 to 4, in order, and checks that each "replace"
block is absent from and each "with" or "insert" block is present in the named file. No host, profile or model is
touched.

## Commands and expected assertions
- `node skills/devflow/scripts/devflow-check.cjs approval docs/changes/deferred-evidence-supersede`: both gates verified
  before Build.
- Exact-wording script: rules 1 to 4 verbatim, old blocks gone (AC1, AC2, AC4).
- `git diff -U0 origin/main...HEAD -- docs/specs/packaging.md`: three hunks; every removed line belongs to an old block of
  spec rules 1 and 2 (AC1, AC3).
- `git diff --quiet origin/main...HEAD -- docs/specs/eval.md`: exit 0 (AC4).
- `node --test tests/links.test.js`: pass; the new anchor `#0200-deferrals-closed-by-0210` resolves from
  docs/development.md and packaging.md (AC4).
- `node tests/devflow-token-budget.cjs`: exit 0, packaging.md about 3,326, eval.md 4,999, change documents under
  5,000 (AC4).
- `git diff --name-status origin/main...HEAD` and `git diff --check`: only the allowed paths (AC5), no whitespace error.
- `node --test tests/*.test.js`: no failure or cancellation; report skips (all).
- Run the long commands under `tether --timeout`.

## CI
The required checks and independent review of the repository merge gate run on the PR; no workflow change.

## Risks
Wording could read as a 0.21.0 exception or as 0.20.0 verification: spec rule 3 forbids both and review traces every
bullet. The closure applies only while 0.21.0 differs from 0.20.0 only by the version values and lean.md, so a later
runtime change to the 0.21.0 candidate reopens the deferrals; the release review must compare the `package-v0.20.0` package with the 0.21.0 release package. The
archive move must not alter approved bytes. Undo by reverting the change commit before the 0.21.0 release decision;
nothing is published and no effect is irreversible.

## Dependencies
Owner approval of intent and design (proposed decisions 6 to 8 first), an independent non-author review of
the full diff, and a merge before the 0.21.0 release decision. The 0.21.0 version PR and its release evidence are
separate work and are not touched here. Docs are outside the package allowlist, so the package stays the same.

## Evidence links
None private. Token counts reproduce with the budget script; the intent cites the 0.20.0 exception only through the
packaging section.

## Decided
Owner: the closure, the record wording, proven items staying proven, and no other relaxation (intent decisions 1 to
5), and the same-PR archive before merge. Proposed from the parent's answers, pending owner approval: intent decisions 6 to 8.

## Rejected alternatives
- A separate 0.21.0 exception: a new relaxation, which the owner rejected.
- Collecting the 0.20.0 results on 0.20.0 first: runs the same model checks twice for an advisory-only difference.
- Deleting or rewriting the 0.20.0 section: breaks history and the anchors that other documents link to.
- A committed test pinning the new wording: the contract is prose, review traces it, and the repository tests docs
  only for links and budgets.
- Trimming eval.md to carry a pointer: touches an unrelated spec at its cap; the proposed answer keeps eval.md unchanged.

Results go to the PR body or the report, never here.
