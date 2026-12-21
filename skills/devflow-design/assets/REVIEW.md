<!-- devflow template: save as REVIEW.md, adapt it to the project, then delete this comment. -->
# Review instructions

## Passes
Run these passes and tag each finding with its pass:
- Bugs: logic errors, broken edge cases, regressions
- Security: injection, authentication gaps, secrets or personal data in logs
- Compliance: the change meets the intent's acceptance criteria, its spec (when present) and plan in docs/changes/, and docs/specs

## What Important means here
Important: breaks behavior, leaks data, or breaches a spec. Style and naming are nits.

## Nits
Report at most five; summarize the rest as a count.

## Do not report
Generated files and anything CI already enforces, except a weakened, skipped or deleted check.
