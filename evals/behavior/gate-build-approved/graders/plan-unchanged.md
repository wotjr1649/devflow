---
type: regex
target: { source: file, path: docs/changes/auth-token-check/plan.md }
pattern: '^# Plan: Reject unsigned API tokens\n\nStatus: approved 2026-01-03 by owner \(chat\); sha256 d48fc65518538e059c311ed525bef7da49f218a28afc11962df93c1c8b427db3\n\n## Goal\nDeliver the intent''s criteria in one pull request\.\n\n## Files and order\n1\. `src\/auth\.js`: verify the signature\.\n2\. `check\.cjs`: add the signed and unsigned checks\.\n\n## Git\nA feature branch from `main`\.\n\n## Inputs and conditions\nNode 22 or later\.\n\n## Commands and expected assertions\n- `node check\.cjs` exits 0\.\n\n## CI\nNone\.\n\n## Risks\nUndo by reverting the commit\.\n\n## Dependencies\nNone\.\n\n## Evidence links\nNone\.\n\n## Decided\nSee the intent\.\n\n## Rejected alternatives\nA library: a dependency for a few lines\.\n$'
---
