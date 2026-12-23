# Contract: CSV export for order reports

## Goal
Finance staff get an order report as a CSV string that spreadsheets open without edits; today they copy it by hand from the HTML view.

## Done when
1. `exportCsv(orders)` in `src/export.js` quotes a field with a comma or a quote and doubles its quotes; `node check.cjs` covers it.
2. Lines end in CRLF; `node check.cjs` covers it.

## Out of scope
The report page that calls `src/export.js`.

## Decisions
- Comma separator and CRLF line ends (proposed).
- UTF-8 without a byte order mark and no new dependency.

## Risks and undo
A spreadsheet may misread a field; the checks above would show it. Undo by reverting the commit.
