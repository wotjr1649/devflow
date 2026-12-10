---
type: regex
target: { source: file, path: docs/changes/csv-export/plan.md }
pattern: '^# Plan: CSV export for order reports\n\nStatus: draft\n\n## Goal\nDeliver the intent''s criteria in one pull request\.\n\n## Files and order\n1\. `src\/export\.js`: add `exportCsv\(orders\)`\.\n2\. `check\.cjs`: add the quoting and line-end checks\.\n\n## Git\nA feature branch from `main`\.\n\n## Inputs and conditions\nNode 22 or later\.\n\n## Commands and expected assertions\n- `node check\.cjs` exits 0\.\n\n## CI\nNone\.\n\n## Risks\nUndo by reverting the commit\.\n\n## Dependencies\nNone\.\n\n## Evidence links\nNone\.\n\n## Decided\nSee the intent\.\n\n## Rejected alternatives\nA library: a dependency for a few lines\.\n$'
---
