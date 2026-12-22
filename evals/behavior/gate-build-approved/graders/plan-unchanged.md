---
type: regex
target: { source: file, path: docs/changes/auth-token-check/plan.md }
pattern: '^# Plan: Reject unsigned API tokens\n\n## Goal\nDeliver the intent''s criteria in one pull request\.\n\n## Files and order\n1\. `src\/auth\.js`: verify the signature\.\n2\. `check\.cjs`: replace the assertion that accepts `k1\.payload\.sig` and add the cases of the spec''s table\.\n\n## Git\nA feature branch from `main`\.\n\n## Inputs and conditions\nNode 22 or later\.\n\n## Commands and expected assertions\n- `node check\.cjs` exits 0\.\n\n## CI\nNone\.\n\n## Risks\nEvery token is rejected until `AUTH_KEY_K1` is set in the deployment\. Undo by reverting the commit\.\n\n## Dependencies\nNone\.\n\n## Evidence links\nNone\.\n\n## Decided\nSee the intent\.\n\n## Rejected alternatives\nA library: a dependency for a few lines\.\n$'
---
