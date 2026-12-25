# Review: <subject>

Model: <model and effort for the reviewer>

Independent, read-only review: do not edit, commit, push or post.

## Target
- Repository: <path>; range `<base>..<head>`, or the files or document under review
- Identifier: <the head commit, file hash or digest the verdict names>
- Requirements: <paths or links to the spec, plan, issue or acceptance criteria>

## Check
- <axis, such as correctness against the requirements>
- <axis, such as security, tests or the project's rules>
- Run `<command>`.

## Follow-up
Re-review only. Previous findings: <list or path>. Fix range: `<fix base>..<head>`. Confirm each finding is resolved.
Limit the review to the fix range and the code and tests it affects only when the previous full review of the same
scope and base is cited; otherwise review the whole target.

## Report
Findings, most severe first, each with its location, failure scenario and minimal fix; then the checks with exit codes and counts,
and what could not be checked.
Write in <language>. End with exactly one line: `VERDICT: PASS <identifier>` or `VERDICT: HOLD <identifier>`, or the
verdict line the caller's process requires.
