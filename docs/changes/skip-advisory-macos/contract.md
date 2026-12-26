# Contract: Remove the advisory macOS CI job

## Goal
Contributors get a completed CI test workflow without waiting for capacity on a macOS hosted runner.

## Done when
1. The PR workflow schedules the required Windows Node 24, Windows Node 26 and Ubuntu Node 26 jobs. The GitHub job list and ruleset show those three jobs and the separate required `change-approval` check.
2. The event matrix shows the same three test jobs for manual dispatch and Ubuntu Node 26 alone for pushes to `main`. The repository spec describes the CI coverage.

## Out of scope
Branch protection settings, approval gate logic, product tests, runtime platform support and release publication.

## Decisions
- Remove the advisory macOS matrix entry. The macOS job for PR #618 was cancelled before its first step because GitHub did not assign a hosted runner.
- Update `.github/workflows/test.yml` and `docs/specs/repository.md` in this change.

## Risks and undo
macOS-specific regressions may surface later because CI coverage is narrower. A reviewed revert of the matrix and spec changes restores the macOS job for future runs.
