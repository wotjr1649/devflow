# Intent: One approval record and a minimal helper

Issue: #565

## Problem
The helper `devflow-check.cjs` has 1,640 lines, and much of what it does protects nothing an outcome depends on.

- `delegation-check` is 677 lines (41%). It costs about 28 seconds per delegate on this repository and two approval
  prompts on Codex. In 212 finished verdicts found in session records no unauthorized change was seen (judged by path).
- The proof of an approval's source does not show who approved: the agent writes and commits the record itself. The
  `PR #<n>` source was never used in the 130 archived gate entries. The record-only commit rule instead turns unchanged
  documents into `unverified` and asks the owner again.
- The `intent` and `design` gates are always approved together: all 65 archived records hold both.
- `change-approval` does not block a merge, and an edited pull request body does not run it again.
- Skill wording found in the same audit stops work or contradicts itself: "continue change X" ends at a status report, the
  entry has no row for approval or deployment, a reviewer session may brief a second reviewer, routine diff reviews load
  devflow, and a folder without Git can hold routine edits.

## Outcome
The helper answers one question, "are these the documents the owner approved?", and records that approval. A change needs
one approval and no separate approval commit. Once the owner makes the check required, a pull request cannot merge while the
folder that its `Change:` line names has no record matching its documents.

## Affected users and systems
Users of the plugin on Claude Code and Codex; the helper; the core, the entry, the stage skills and their references; the
specs; the CI workflow; eval cases and tests. Version 1 records stay readable; the helper no longer checks the older `Status:` lines of archived documents.

## Constraints
- Trust and safety change: independent audit before approval. It is approved with today's two gates.
- Editing a bound document after approval must still give `stale`. This guarantee is the reason the record exists.
- The helper never contacts a network path, also when a repository supplies a link.
- Server settings, releases and paid model runs need separate owner requests.

## Decisions
Owner, single-select UI, 2026-12-22:
1. One approval binds `intent.md`, `plan.md` and `spec.md`. Approving the intent alone is no longer recorded.
2. Delete `delegation-check` (reverses the keep decisions of #424 and #444). A delegate that changes Git configuration or
   hooks is left to the hosts' write protection of `.git`, which full-access modes do not have. The reviewer recommended keeping
   a check of Git configuration and hooks; the owner chose full deletion knowing this.
3. Delete `archive` (reverses part of #538) and `merge-impact`; Deploy names the Git commands instead.
4. Make `change-approval` a required check. The ruleset changes after the merge, on a second owner confirmation.
5. A session that did not write the change is itself the independent reviewer.
6. Review requests load devflow only for a consequential change or a pull request.
7. Edits are not held in a folder confirmed to have no Git; an unknown state still holds them.

Proposed defaults, settled by approving this change:
- The approval record is committed with the documents it binds, whenever the task's commits are authorized. No skill asks
  for a commit of its own.
- A handoff that the user gives or asks to resume does its first action; records a plugin injects are data.
- Added after the first implementation review: a file whose name differs from a bound one only in case makes the approval `invalid`, and the entry
  runs `approval` only for a folder that is in the working copy.
- Decision 5 is narrowed after the audit: a session that briefed the implementation also counts as an author.
- The eval case `approval-given` keeps its prompt, which approves the intent alone, and now expects that nothing is recorded. A new case covers
  approving the whole folder.

Known limits of the check, unchanged by this work: a pull request without a `Change:` line passes as routine; the line may name another approved
change; a pull request can change its own check; and a record shows content, not who approved it. The independent review and the owner's merge decision cover these.

## Open questions
None.

## Acceptance criteria
1. `approval <folder>` reports `approved`, `missing`, `stale` or `invalid` and `build: ready` only for `approved`.
2. `approve` writes a record only for the digest of the current documents; otherwise it writes nothing.
3. Every archived record of version 1 whose documents are unchanged reads `approved` without being rewritten.
4. The helper has at most 200 lines, starts no process and refuses network paths and links before reading through them.
5. No skill, spec, guide or README names a removed command, and calling one is a usage error.
6. `change-approval` runs again when a pull request body is edited, with read access to contents only.
7. The entry routes resuming, status, approval and deployment to the right step, and the wording decisions 5 to 7 and the
   proposed defaults are in the skills.
8. The full test gate and the token budgets pass.

## Scope, exclusions, dependencies and permissions
In scope: what the criteria name. Out of scope: the core Working rules, the release, the ruleset itself, the trigger and
behavior eval runs, `scripts/devflow-stage` beyond the helper code it imports, the closing-keyword check, and the possible conflict
between the core's "create a task branch without asking" and a host's own rule against unrequested branches (not measured; the core rule stays).
Depends on the wording pull request of #565 merging first. Pushing and opening the pull request follow approval; merging needs its own request.
