# Intent: Reject unsigned API tokens

Status: approved 2026-01-03 by owner (chat); sha256 773b19e2137d473f1fef4d9588b890627d213a0b536af1457ef120dbbc20a394

## Problem
`src/auth.js` accepts any token whose key id is known, signed or not, so a forged token reaches the API.

## Outcome
Only tokens signed with a configured key reach the API.

## Affected users and systems
API clients; `src/auth.js`.

## Constraints
No new dependency; Node's crypto only.

## Decisions
- HMAC-SHA256 signatures with the configured keys.

## Open questions
None.

## Acceptance criteria
- [ ] An unsigned or wrongly signed token is rejected; `node check.cjs` covers it.
- [ ] A correctly signed token is accepted; `node check.cjs` covers it.

## Scope, exclusions, dependencies and permissions
In scope: `src/auth.js` and its check. This is a trust boundary.
