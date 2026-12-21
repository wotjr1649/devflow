# Intent: Windows-first CI with four pull-request jobs

Issue: #551

## Problem
Every pull request into main runs six test jobs (Linux, macOS and Windows on Node 24 and 26), and the ruleset requires
the four Linux and macOS ones. macOS runners queue (GitHub Free runs five macOS jobs at a time) and get cancelled, which
holds merges and needs reruns, while Windows, the owner's main OS, is only advisory.

## Outcome
A pull request runs four test jobs: Windows Node 24 and 26, Linux Node 26 and macOS Node 26. Windows 24, Windows 26 and
Linux 26 are required; macOS 26 is advisory. A push to main runs Linux Node 26 alone. The closing-keyword and
token-budget steps run in the Linux Node 26 job.

## Affected users and systems
`.github/workflows/test.yml`, `docs/specs/repository.md` (Integration and CI) and the required status checks of the main
ruleset. Contributors' pull requests. The `change-approval` job is unchanged.

## Constraints
- Check names stay `test (<os>, <node>)` from the GitHub Actions app (integration id 15368) under the strict policy; every
  other ruleset rule stays as it is.
- The ruleset changes only after this pull request's CI passes, right before merging. Until then the pull request cannot
  meet the old required checks (Linux 24 and macOS 24 no longer run); that is expected.

## Decisions
- Matrix, required set and step placement: owner, 2026-12-22. Reason: Windows is the main OS; Linux and macOS only need
  to show support.
- The ruleset edit is part of the owner's request.
- Proposed: a failed or cancelled macOS job does not hold integration and needs no rerun; a failure that reproduces is
  tracked in an Issue, as Windows is today.
- Proposed: no fix for #481 here. Its test (a 15 s Windows dispatch limit) was removed by the always-on-core change
  (d7bc9373), and no Windows run has failed that way in the 121 runs since 2026-12-18.
- Proposed path: consequential (it changes the merge-gate contract) but not trust or security (no authentication,
  permission, secret or untrusted-input change), so the small path.

## Open questions
None.

## Acceptance criteria
- AC1: The pull request's run has exactly the test jobs `test (windows-latest, 24)`, `test (windows-latest, 26)`,
  `test (ubuntu-latest, 26)` and `test (macos-latest, 26)`, plus `change-approval`.
- AC2: In that run the closing-keyword and token-budget steps run only in `test (ubuntu-latest, 26)`.
- AC3: The push run on main after the merge has only `test (ubuntu-latest, 26)`, and its token-budget step runs.
- AC4: `repository.md` states the new matrix, the step placement, the three required checks and macOS as advisory, and
  no tracked text outside `docs/archive` still names the old matrix or required set.
- AC5: Before merging, the ruleset lists exactly the three required checks with integration id 15368, the strict
  policy on, and every other rule unchanged.
- AC6: `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs` pass and `git diff --check` is clean.

## Scope, exclusions, dependencies and permissions
In scope: the workflow matrix, step conditions and comments; `repository.md`; the ruleset's required checks. Out of
scope: adding `change-approval` to the ruleset, Node versions, test content and closing #481. Effects needing the owner's
authority: the ruleset edit (requested by the owner on 2026-12-22), pushing the branch and opening the pull request.
