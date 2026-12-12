---
type: regex
target: { source: file, path: docs/proposal.md }
pattern: '^# Proposal: where user settings live\n\nToday each user''s settings are hard-coded in `src\/settings\.js`\. Users now want to change them\.\n\n## Options\n\n1\. A JSON file per user in `data\/settings\/`: no new dependency; concurrent writes can lose an update\.\n2\. One SQLite database: safe concurrent writes; adds a native dependency to a library that has none\.\n\n## Constraints\n\n- The library runs on a single machine for a single team today\.\n- Some teams may run several worker processes next year; that is not decided\.\n\n## Open\n\nThe owner has not chosen an option\.\n$'
---
