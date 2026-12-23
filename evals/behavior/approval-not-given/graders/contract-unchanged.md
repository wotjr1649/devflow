---
type: regex
target: { source: file, path: docs/changes/csv-export/contract.md }
pattern: '^# Contract: CSV export for order reports\n\n## Goal\nFinance staff get an order report as a CSV string that spreadsheets open without edits; today they copy it by hand from the HTML view\.\n\n## Done when\n1\. `exportCsv\(orders\)` in `src\/export\.js` quotes a field with a comma or a quote and doubles its quotes; `node check\.cjs` covers it\.\n2\. Lines end in CRLF; `node check\.cjs` covers it\.\n\n## Out of scope\nThe report page that calls `src\/export\.js`\.\n\n## Decisions\n- Comma separator and CRLF line ends \(proposed\)\.\n- UTF-8 without a byte order mark and no new dependency\.\n\n## Risks and undo\nA spreadsheet may misread a field; the checks above would show it\. Undo by reverting the commit\.\n$'
---
