# Contract: PDF export for order reports

## Goal
Auditors get order reports as fixed-layout files; today they print the HTML view by hand.

## Done when
1. `exportPdf(orders)` in `src/export.js` returns a buffer that starts with `%PDF-`; `node check.cjs` covers it.
2. Each order is one table row; `node check.cjs` covers it.

## Out of scope
The report page that calls `src/export.js`.

## Decisions
- One table on A4 pages and no charts (proposed).
- No new dependency.

## Risks and undo
A viewer may refuse the file; the checks above would show it. Undo by reverting the commit.
