<!-- devflow template: save as REVIEW.md, adapt it to the project, then delete this comment. -->
# Review instructions

## Passes
Run these passes and tag each finding with its pass:
- Bugs: logic errors, broken edge cases, regressions
- Security: injection, authentication gaps, secrets or personal data in logs
- Compliance: the change meets its request or its contract in docs/changes/, and docs/specs

When a bug is part of a pattern, say so, name the other places and propose a test, a lint rule or a line here that would catch it.

## What Important means here
Important: breaks behavior, leaks data, or breaches a spec. Style and naming are nits.

## Nits
Report none; a linter or formatter owns them.

## Do not report
Generated files and anything CI already enforces, except a weakened, skipped or deleted check.
