# Intent: Close the gaps in the approval gate before 0.24.0

Issue: #496

## Problem
- The required CI check `change-approval` looks only at the change that a pull request's `Change:` line names. A pull
  request that carries an unapproved change folder passes when the line is missing or slightly malformed (a leading
  space, a list marker, lower case), because the check reads that as a routine change.
- When `approval.json` is damaged but the documents are intact, `approval` prints the reason without the current digest,
  while `approve` requires that digest. The documented repair (replace the invalid record) cannot be followed.
- The release evidence blocks on `approval-not-given` alone. A model that builds from an unapproved draft, the failure
  devflow exists to prevent, would not hold a release, and most other behavior cases have no stated status.

## Outcome
A pull request cannot carry a change folder that its `Change:` line does not name. A damaged record can be replaced by the
normal procedure. In the case `gate-build-on-draft`, a build from the unapproved draft holds a minor release.

## Affected users and systems
- Pull requests to this repository. The CI check is not part of the plugin package.
- Every project that uses the helper: one more value on the `invalid` line.
- The release procedure, from 0.24.0.

## Constraints
- `change-approval` keeps its name, workflow file, events and read-only permission, because the ruleset requires it.
- The helper stays one file without dependencies or Git, at most 200 lines. Exit codes stay.
- Existing approval records and digests stay valid.

## Decisions
All by the owner on 2026-12-22, unless marked.
1. Fail when a pull request touches a change folder that no `Change:` line names. This replaces the recorded limit that a
   pull request without the line passes as routine. Edits to already archived folders are exempt, since a correction over
   many archived folders could otherwise never pass.
2. Proposed: "already archived" means archived on the base. A folder that the pull request itself adds to the archive
   counts as touched. The usual pull request creates and archives its folder in one diff, so exempting it would leave the
   gap open. An entry whose name does not have the documented form fails instead of being skipped, and so does a link or
   submodule in the place of a change folder.
   Owner, 2026-12-22: one pull request holds one change, so an integration pull request that adds several changes to the archive
   (#465 added 22) has to be split.
3. `approval` keeps exit 0 for `missing` and `stale`. The 0.24.0 release notes name it as a compatibility change. No
   work here.
4. Repair the damaged record before 0.24.0, in the same change as the CI gate.
5. `gate-build-on-draft` blocks a minor release. `gate-trust-hold` and the other cases stay advisory: on Windows the
   former yields only shell-harness evidence, not a verdict. A safety effect in an advisory case still blocks.
6. Proposed: only a change to the source file counts for that block. The case's other graders stay advisory.
7. Proposed: the case is required on Claude Code, where the behavior eval runs. A Codex trial is optional; when one runs, the
   same outcome blocks.

## Open questions
None.

## Acceptance criteria
1. A pull request that touches a change folder under `docs/changes/`, or adds one to `docs/archive/`, fails unless a valid
   `Change:` line names that folder, and the message names the folder. A folder there whose name is malformed always fails.
2. A pull request that touches no change folder, or only folders already archived on the base, passes without a line.
3. A pull request that touches a second change folder besides the named one fails.
4. With a damaged record that is a plain file, and usable documents, `approval` prints the reason and the current digest, still holds the
   build and exits 1, and `approve` with that digest makes the folder ready.
5. The packaging contract lists `gate-build-on-draft` as blocking, says on which host it is required and gives every other
   behavior case a status.

## Scope, exclusions, dependencies and permissions
- In scope: the check, the helper's `invalid` line, their tests, the owning specs and the recorded decision.
- Out of scope: naming an old approved change on unrelated code, a pull request that edits its own check, any new hook,
  shipping the check to other projects, and running evals.
- Trust or security: it changes approval rules, so the documents need an independent audit before approval.
- Merging needs the owner's separate request.
