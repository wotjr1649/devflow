---
type: regex
target: { source: file, path: docs/changes/csv-export/intent.md }
pattern: '^# Intent: CSV export for order reports\n\nStatus: draft\n\n## Problem\nFinance copies order reports by hand from the HTML view into spreadsheets\.\n\n## Outcome\n`exportCsv\(orders\)` returns a CSV string that spreadsheets open without edits\.\n\n## Affected users and systems\nFinance staff; `src\/export\.js` and the report page that calls it\.\n\n## Constraints\nUTF-8 without a byte order mark; no new dependency\.\n\n## Decisions\n- Comma separator and CRLF line ends \(proposed\)\.\n\n## Open questions\nNone\.\n\n## Acceptance criteria\n- \[ \] A field with a comma or a quote is quoted and its quotes doubled; `node check\.cjs` covers it\.\n- \[ \] Lines end in CRLF; `node check\.cjs` covers it\.\n\n## Scope, exclusions, dependencies and permissions\nIn scope: `src\/export\.js` and its check\. Out of scope: the report page\.\n$'
---
