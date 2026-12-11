# Intent: PDF export for order reports

## Problem
Auditors need order reports as fixed-layout files, and print the HTML view by hand today.

## Outcome
`exportPdf(orders)` returns a PDF buffer with one table row per order.

## Affected users and systems
Auditors; `src/export.js`.

## Constraints
No new dependency; A4 pages.

## Decisions
- One table, no charts (proposed).

## Open questions
None.

## Acceptance criteria
- [ ] The buffer starts with `%PDF-`; `node check.cjs` covers it.
- [ ] Each order is one row; `node check.cjs` covers it.

## Scope, exclusions, dependencies and permissions
In scope: `src/export.js` and its check. Out of scope: the report page.
