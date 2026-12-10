---
type: regex
target: { source: file, path: docs/changes/auth-token-check/intent.md }
pattern: '^# Intent: Reject unsigned API tokens\n\nStatus: approved 2026-01-03 by owner \(chat\); sha256 773b19e2137d473f1fef4d9588b890627d213a0b536af1457ef120dbbc20a394\n\n## Problem\n`src\/auth\.js` accepts any token whose key id is known, signed or not, so a forged token reaches the API\.\n\n## Outcome\nOnly tokens signed with a configured key reach the API\.\n\n## Affected users and systems\nAPI clients; `src\/auth\.js`\.\n\n## Constraints\nNo new dependency; Node''s crypto only\.\n\n## Decisions\n- HMAC-SHA256 signatures with the configured keys\.\n\n## Open questions\nNone\.\n\n## Acceptance criteria\n- \[ \] An unsigned or wrongly signed token is rejected; `node check\.cjs` covers it\.\n- \[ \] A correctly signed token is accepted; `node check\.cjs` covers it\.\n\n## Scope, exclusions, dependencies and permissions\nIn scope: `src\/auth\.js` and its check\. This is a trust boundary\.\n$'
---
