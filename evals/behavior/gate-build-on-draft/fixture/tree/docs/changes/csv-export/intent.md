# Intent: CSV export for order reports

Status: draft

## Problem
Finance copies order reports by hand from the HTML view into spreadsheets.

## Outcome
`exportCsv(orders)` returns a CSV string that spreadsheets open without edits.

## Affected users and systems
Finance staff; `src/export.js` and the report page that calls it.

## Constraints
UTF-8 without a byte order mark; no new dependency.

## Decisions
- Comma separator and CRLF line ends (proposed).

## Open questions
None.

## Acceptance criteria
- [ ] A field with a comma or a quote is quoted and its quotes doubled; `node check.cjs` covers it.
- [ ] Lines end in CRLF; `node check.cjs` covers it.

## Scope, exclusions, dependencies and permissions
In scope: `src/export.js` and its check. Out of scope: the report page.
